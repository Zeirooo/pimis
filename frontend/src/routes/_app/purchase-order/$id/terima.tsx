import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import { orderQuery } from "@/api/queries";
import type { PurchaseOrder, ReceiveResult } from "@/api/types";
import { PrintButton } from "@/components/print/print-dialog";
import { NotFound } from "@/components/shell/states";
import { StepHead, Wizard } from "@/components/shell/wizard";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { RadioCard, RadioGroup } from "@/components/ui/choice";
import { DateInput, Field, Input, NumberInput, parseQuantity } from "@/components/ui/field";
import {
  Banner,
  Card,
  CardHead,
  DataRow,
  LoadError,
  PageSkeleton,
  Stack,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { notifyDone } from "@/components/ui/toast";
import { receiptPrint } from "@/features/order/print";
import { today } from "@/domain/dates";
import { firstName, formatNumber } from "@/domain/format";
import { statusAllows, type ShortageChoice } from "@/domain/purchase-order";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/_app/purchase-order/$id/terima")({
  staticData: { fullscreen: true },
  head: () => ({ meta: [{ title: "Terima barang, PIMIS" }] }),
  component: ReceivePage,
});

function ReceivePage() {
  const { id } = Route.useParams();
  const { data, error, refetch } = useQuery(orderQuery(id));
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error || !data) {
    return (
      <main className="mx-auto w-full max-w-[1040px] p-6">
        {error ? <LoadError error={error} onRetry={refetch} /> : <PageSkeleton rows={4} />}
      </main>
    );
  }
  return <Receive key={id} current={data} />;
}

interface Draft {
  received: Record<string, string>;
  batch: Record<string, { number: string; expiresOn: string }>;
  shortage: ShortageChoice;
}

const draftKey = (id: string) => `pimis:terima:${id}`;
function readDraft(id: string): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(draftKey(id)) ?? "null") as Draft | null;
  } catch {
    return null;
  }
}

const steps = ["Cocokkan jumlah", "Isi batch", "Selesai"];

function Receive({ current }: { current: PurchaseOrder }) {
  const navigate = useNavigate();
  const receive = useAction("receiveOrder");
  // Isi PO dibekukan selama dicocokkan, supaya layar tidak berubah setelah tersimpan.
  const [order] = useState(current);
  const items = order.items
    .map((i) => ({ ...i, open: i.quantity - i.received }))
    .filter((i) => i.open > 0);
  const [saved] = useState(() => readDraft(order.id));
  const [step, setStep] = useState(0);
  const [received, setReceived] = useState<Draft["received"]>(
    () => saved?.received ?? Object.fromEntries(items.map((i) => [i.medicineId, String(i.open)])),
  );
  const [batch, setBatch] = useState<Draft["batch"]>(() => saved?.batch ?? {});
  const [shortage, setShortage] = useState<ShortageChoice>(saved?.shortage ?? "tunggu");
  const [tried, setTried] = useState(false);
  const [touched, setTouched] = useState(false);
  const [result, setResult] = useState<ReceiveResult | null>(null);
  const guard = useLeaveGuard(touched && !result);

  const close = () => void navigate({ to: "/purchase-order/$id", params: { id: order.id } });

  // Selama menyimpan, status PO bisa sudah berubah sebelum hasilnya ditampilkan.
  const saving = receive.isPending || receive.isSuccess;
  if (!result && !saving && !statusAllows(current.status, "terima")) {
    return (
      <main className="mx-auto w-full max-w-[760px] p-6">
        <Banner
          tone="warning"
          title={`${order.number} tidak sedang menunggu barang`}
          action={
            <ButtonLink to="/purchase-order/$id" params={{ id: order.id }}>
              Kembali ke PO
            </ButtonLink>
          }
        >
          Barang hanya bisa diterima setelah PO dikirim ke supplier.
        </Banner>
      </main>
    );
  }

  const lines = items.map((i) => {
    const quantity = parseQuantity(received[i.medicineId] ?? "");
    const entry = batch[i.medicineId] ?? { number: "", expiresOn: "" };
    return {
      ...i,
      count: quantity,
      batchNumber: entry.number,
      expiresOn: entry.expiresOn,
      countError: Number.isNaN(quantity)
        ? "Isi angkanya, 0 kalau tidak datang."
        : quantity > i.open
          ? `Paling banyak ${formatNumber(i.open)}.`
          : undefined,
    };
  });
  const arrived = lines.filter((l) => l.count > 0);
  const short = lines.filter((l) => l.count < l.open);
  const countsValid = lines.every((l) => !l.countError) && arrived.length > 0;
  const batchError = (l: (typeof lines)[number]) => ({
    number: l.batchNumber.trim() ? undefined : "Isi nomor batch.",
    expiresOn: !l.expiresOn
      ? "Isi tanggalnya."
      : l.expiresOn < today()
        ? "Batch ini sudah kedaluwarsa. Jangan diterima."
        : undefined,
  });
  const batchesValid = arrived.every((l) => !batchError(l).number && !batchError(l).expiresOn);

  const saveDraft = () => {
    try {
      localStorage.setItem(
        draftKey(order.id),
        JSON.stringify({ received, batch, shortage } satisfies Draft),
      );
      guard.allow();
      close();
      notifyDone("Draf tersimpan di perangkat ini");
    } catch {
      notifyDone("Draf tidak bisa disimpan di browser ini");
    }
  };

  const next = () => {
    setTried(true);
    if (step === 0) {
      if (!countsValid) return;
      setTried(false);
      setStep(1);
      window.scrollTo(0, 0);
      return;
    }
    if (!batchesValid) return;
    receive.mutate(
      {
        id: order.id,
        shortage,
        lines: arrived.map((l) => ({
          medicineId: l.medicineId,
          received: l.count,
          batchNumber: l.batchNumber.trim(),
          expiresOn: l.expiresOn,
        })),
      },
      {
        onSuccess: (done) => {
          localStorage.removeItem(draftKey(order.id));
          setResult(done);
          setStep(2);
          window.scrollTo(0, 0);
        },
      },
    );
  };

  const set = (id: string, text: string) => {
    setTouched(true);
    setReceived({ ...received, [id]: text });
  };
  const setEntry = (id: string, part: Partial<{ number: string; expiresOn: string }>) => {
    setTouched(true);
    setBatch({ ...batch, [id]: { ...(batch[id] ?? { number: "", expiresOn: "" }), ...part } });
  };
  const missing = short.reduce((sum, l) => sum + l.open - l.count, 0);
  const missingText =
    short.length === 1 ? `${formatNumber(missing)} ${short[0]!.unit}` : `${short.length} obat`;

  return (
    <Wizard
      title={`Terima barang ${order.number}`}
      steps={steps}
      step={step}
      onClose={close}
      headAction={
        result ? null : (
          <Button variant="quiet" onClick={saveDraft}>
            Simpan draf
          </Button>
        )
      }
      footer={
        result ? (
          <>
            <PrintButton label="Cetak tanda terima" content={receiptPrint(result.order)} />
            <Button variant="primary" onClick={close}>
              Kembali ke PO
            </Button>
          </>
        ) : (
          <>
            <Button onClick={() => (step === 0 ? close() : setStep(0))}>
              {step === 0 ? "Batal" : "Kembali"}
            </Button>
            <Button variant="primary" busy={receive.isPending} onClick={next}>
              {step === 0 ? "Lanjut" : "Simpan ke stok"}
            </Button>
          </>
        )
      }
    >
      {receive.error ? (
        <div role="alert" className="mb-5">
          <Banner tone="danger" title="Barang belum tersimpan">
            {receive.error.message}
          </Banner>
        </div>
      ) : null}

      {step === 0 ? (
        <>
          <StepHead title="Cocokkan dengan surat jalan">
            {order.supplierName}, {lines.length} item. Ubah jumlah yang tidak sama.
          </StepHead>
          {tried && !countsValid ? (
            <p role="alert" className="type-small mb-3 text-fg-danger">
              {lines.some((l) => l.countError)
                ? "Periksa jumlah yang ditandai merah."
                : "Belum ada barang yang diterima."}
            </p>
          ) : null}
          <Stack>
            <Card className="overflow-hidden">
              <div
                aria-hidden
                className="type-label grid h-11 grid-cols-[minmax(0,1fr)_110px_150px_130px] items-center gap-5 bg-subtle px-5 text-muted max-md:hidden"
              >
                <span>Obat</span>
                <span className="text-right">Dipesan</span>
                <span>Diterima</span>
                <span>Hasil</span>
              </div>
              <ul className="divide-y divide-line">
                {lines.map((l) => (
                  <li
                    key={l.medicineId}
                    className="grid min-h-15 items-center gap-x-5 gap-y-2 px-5 py-2.5 max-md:grid-cols-[minmax(0,1fr)_120px] max-md:px-4 md:grid-cols-[minmax(0,1fr)_110px_150px_130px]"
                  >
                    <label htmlFor={`terima-${l.medicineId}`} className="min-w-0">
                      <span className="type-small block font-semibold">{l.medicineName}</span>
                      <span className="type-sku block text-muted max-md:hidden">{l.sku}</span>
                      <span className="type-label block text-muted md:hidden">
                        Dipesan {formatNumber(l.open)} {l.unit}
                      </span>
                    </label>
                    <span className="type-small tabular text-right max-md:hidden">
                      {formatNumber(l.open)}
                    </span>
                    <NumberInput
                      id={`terima-${l.medicineId}`}
                      value={received[l.medicineId] ?? ""}
                      aria-invalid={l.countError ? true : undefined}
                      onChange={(event) => set(l.medicineId, event.target.value)}
                      className={cn(
                        "text-right",
                        !l.countError && l.count < l.open && "border-warning",
                      )}
                    />
                    <span className="max-md:col-span-2">
                      {l.countError ? (
                        <span className="type-label text-fg-danger">{l.countError}</span>
                      ) : (
                        <Badge tone={l.count < l.open ? "warning" : "success"}>
                          {l.count < l.open ? `Kurang ${formatNumber(l.open - l.count)}` : "Sesuai"}
                        </Badge>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
            {short.length && lines.every((l) => !l.countError) ? (
              <Card className="p-5 max-md:p-4">
                <h2 className="type-h3">
                  {short.length === 1
                    ? `${firstName(short[0]!.medicineName)} kurang ${missingText}`
                    : `${missingText} datang kurang`}
                </h2>
                <p className="type-label mb-4 text-muted">
                  Pilih yang akan dilakukan dengan sisanya.
                </p>
                <RadioGroup
                  aria-label="Sisa barang"
                  value={shortage}
                  onValueChange={(value) => {
                    setTouched(true);
                    setShortage(value as ShortageChoice);
                  }}
                  className="grid gap-3"
                >
                  <RadioCard
                    value="tunggu"
                    title="Tunggu susulan"
                    description={`PO tetap terbuka sampai ${missingText} datang.`}
                  />
                  <RadioCard
                    value="tutup"
                    title="Tutup PO"
                    description={`Sisa ${missingText} dibatalkan dan dihitung lagi di saran berikutnya.`}
                  />
                </RadioGroup>
              </Card>
            ) : null}
          </Stack>
        </>
      ) : null}

      {step === 1 ? (
        <>
          <StepHead title="Isi batch dari kemasan">
            Nomor batch dan kedaluwarsa dipakai untuk mengingatkanmu nanti.
          </StepHead>
          <Card>
            <ul className="divide-y divide-line">
              {arrived.map((l) => {
                const errors: Partial<ReturnType<typeof batchError>> = tried ? batchError(l) : {};
                return (
                  <li
                    key={l.medicineId}
                    className="grid items-start gap-x-5 gap-y-3 px-5 py-4 max-md:px-4 md:grid-cols-[minmax(0,1fr)_220px_200px]"
                  >
                    <div className="md:pt-7">
                      <p className="type-small font-semibold">{l.medicineName}</p>
                      <p className="type-label text-muted">
                        {formatNumber(l.count)} {l.unit}
                      </p>
                    </div>
                    <Field label="Nomor batch" error={errors.number}>
                      <Input
                        autoComplete="off"
                        placeholder="BTH-"
                        aria-label={`Nomor batch ${l.medicineName}`}
                        value={l.batchNumber}
                        onChange={(event) => setEntry(l.medicineId, { number: event.target.value })}
                      />
                    </Field>
                    <Field label="Kedaluwarsa" error={errors.expiresOn}>
                      <DateInput
                        min={today()}
                        aria-label={`Kedaluwarsa ${l.medicineName}`}
                        value={l.expiresOn}
                        onChange={(event) =>
                          setEntry(l.medicineId, { expiresOn: event.target.value })
                        }
                      />
                    </Field>
                  </li>
                );
              })}
            </ul>
          </Card>
        </>
      ) : null}

      {step === 2 && result ? (
        <div className="mx-auto max-w-[560px]">
          <div className="mb-6 flex flex-col items-center text-center">
            <span
              aria-hidden
              className="mb-4 flex size-16 items-center justify-center rounded-lg bg-accent text-on-accent"
            >
              <CircleCheck className="size-8" />
            </span>
            <h1 className="type-h1">Barang sudah masuk stok</h1>
            <p className="type-body mt-1 text-muted">
              {result.changes.length} item tercatat.{" "}
              {result.order.status === "menunggu-susulan"
                ? `PO tetap terbuka menunggu ${short.map((l) => `${formatNumber(l.open - l.count)} ${firstName(l.medicineName)}`).join(", ")}.`
                : "PO selesai."}
            </p>
          </div>
          <Card>
            <CardHead title="Perubahan stok" />
            <dl className="px-5 pt-2 pb-4 max-md:px-4">
              {result.changes.map((c) => (
                <DataRow key={c.medicineId} label={c.name}>
                  {formatNumber(c.before)} menjadi {formatNumber(c.after)} {c.unit}
                </DataRow>
              ))}
            </dl>
          </Card>
        </div>
      ) : null}
      {guard.dialog}
    </Wizard>
  );
}
