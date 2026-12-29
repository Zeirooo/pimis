import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import { stockCountQuery } from "@/api/queries";
import type { StockCountSheet } from "@/api/types";
import { NotFound } from "@/components/shell/states";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, NumberInput, parseQuantity, Select } from "@/components/ui/field";
import { Card, FormActions, LoadError, PageHead, PageSkeleton } from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { Confirm } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { formatNumber } from "@/domain/format";

export const Route = createFileRoute("/_app/hitung-stok/$shelf")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Hitung stok, PIMIS" }] }),
  component: CountPage,
});

function CountPage() {
  const { shelf } = Route.useParams();
  // Angka tercatat tidak boleh berubah di tengah penghitungan.
  const { data, error, refetch } = useQuery({
    ...stockCountQuery(shelf),
    refetchOnWindowFocus: false,
  });
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={8} />;
  return <CountForm sheet={data} shelf={shelf} />;
}

const reasons = [
  "Rusak saat dibuka",
  "Belum dicatat keluar",
  "Salah catat sebelumnya",
  "Hilang",
  "Alasan lain",
];

function CountForm({ sheet, shelf }: { sheet: StockCountSheet; shelf: string }) {
  const navigate = useNavigate();
  const save = useAction("saveStockCount");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [tried, setTried] = useState(false);
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState(reasons[0]!);
  const guard = useLeaveGuard(Object.values(counts).some(Boolean));

  const lines = sheet.lines.map((line) => {
    const counted = parseQuantity(counts[line.medicineId] ?? "");
    return { ...line, counted, difference: counted - line.recorded };
  });
  const missing = lines.filter((l) => Number.isNaN(l.counted));
  const different = lines.filter((l) => l.difference !== 0 && !Number.isNaN(l.counted));
  const same = lines.length - different.length;

  const store = (why: string) =>
    save.mutate(
      {
        shelf,
        reason: why,
        lines: lines.map((l) => ({ medicineId: l.medicineId, counted: l.counted })),
      },
      {
        onSuccess: () => {
          guard.allow();
          void navigate({ to: "/" });
          notifyDone(`Hitungan rak ${sheet.shelf} tersimpan`);
        },
      },
    );
  const submit = () => {
    setTried(true);
    if (missing.length) {
      document.getElementById(`hitung-${missing[0]!.medicineId}`)?.focus();
      return;
    }
    if (different.length) setAsking(true);
    else store("");
  };
  const first = different[0];
  const describe = (l: (typeof lines)[number]) =>
    `${l.difference < 0 ? "Kurang" : "Lebih"} ${formatNumber(Math.abs(l.difference))}`;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <PageHead
        title={`Hitung stok rak ${sheet.shelf}`}
        subtitle={`${sheet.lines.length} jenis obat. Isi jumlah yang kamu lihat di rak.`}
        back={{ to: "/" }}
        barTitle="Hitung stok"
      />
      <Card className="mb-5 overflow-hidden">
        <div
          aria-hidden
          className="type-label grid h-11 grid-cols-[minmax(0,1fr)_120px_200px_140px] items-center gap-4 bg-subtle px-5 text-muted max-md:hidden"
        >
          <span>Obat</span>
          <span className="text-right">Tercatat</span>
          <span>Hasil hitung</span>
          <span>Selisih</span>
        </div>
        <ul className="divide-y divide-line">
          {lines.map((l) => {
            const empty = Number.isNaN(l.counted);
            const id = `hitung-${l.medicineId}`;
            return (
              <li
                key={l.medicineId}
                className="grid min-h-16 items-center gap-x-4 gap-y-2 px-5 py-2.5 max-md:grid-cols-[minmax(0,1fr)_132px] max-md:px-4 md:grid-cols-[minmax(0,1fr)_120px_200px_140px]"
              >
                <label htmlFor={id} className="min-w-0">
                  <span className="type-small block font-semibold">{l.name}</span>
                  <span className="type-sku text-muted max-md:hidden">{l.sku}</span>
                  <span className="type-label text-muted md:hidden">
                    Tercatat {formatNumber(l.recorded)} {l.unit}
                  </span>
                </label>
                <span className="type-small tabular text-right max-md:hidden">
                  {formatNumber(l.recorded)}
                </span>
                <span className="flex items-center gap-2.5">
                  <NumberInput
                    id={id}
                    value={counts[l.medicineId] ?? ""}
                    aria-invalid={tried && empty ? true : undefined}
                    onChange={(event) =>
                      setCounts({ ...counts, [l.medicineId]: event.target.value })
                    }
                    className="text-right"
                  />
                  <span className="type-label w-12 text-muted max-md:hidden">{l.unit}</span>
                </span>
                <span className="max-md:col-span-2 max-md:empty:hidden">
                  {empty ? (
                    tried ? (
                      <span className="type-label text-fg-danger">Isi angkanya</span>
                    ) : null
                  ) : (
                    <Badge tone={l.difference === 0 ? "success" : "warning"}>
                      {l.difference === 0 ? "Sama" : describe(l)}
                    </Badge>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
      {save.error && !asking ? (
        <p role="alert" className="type-small mb-3 text-fg-danger">
          {save.error.message}
        </p>
      ) : null}
      <FormActions note={`${lines.length - missing.length} dari ${lines.length} terisi`}>
        <Button type="submit" variant="primary" busy={save.isPending && !asking}>
          Simpan hitungan
        </Button>
        <ButtonLink to="/">Batal</ButtonLink>
      </FormActions>
      {first ? (
        <Confirm
          open={asking}
          onOpenChange={setAsking}
          title={
            different.length === 1
              ? `${first.name} ${describe(first).toLowerCase()} ${first.unit}`
              : `${different.length} obat berbeda dari catatan`
          }
          description={
            different.length === 1
              ? `Tercatat ${formatNumber(first.recorded)}, kamu hitung ${formatNumber(first.counted)}.`
              : "Stok di PIMIS akan mengikuti hasil hitunganmu."
          }
          cancelLabel="Hitung ulang"
          confirmLabel="Simpan hitungan"
          busy={save.isPending}
          error={save.error?.message}
          onConfirm={() => store(reason)}
        >
          {different.length > 1 ? (
            <ul className="mb-4 divide-y divide-line border-y border-line">
              {different.map((l) => (
                <li key={l.medicineId} className="type-small flex justify-between gap-4 py-2.5">
                  <span>{l.name}</span>
                  <span className="tabular font-semibold">
                    {formatNumber(l.recorded)} menjadi {formatNumber(l.counted)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
          <Field
            label="Alasan selisih"
            hint={
              different.length === 1
                ? `Stok di PIMIS berubah jadi ${formatNumber(first.counted)}. ${same} obat lainnya sama.`
                : undefined
            }
          >
            <Select value={reason} onChange={(event) => setReason(event.target.value)}>
              {reasons.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
        </Confirm>
      ) : null}
      {guard.dialog}
    </form>
  );
}
