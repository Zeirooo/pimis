import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Building2, Plus, SearchX } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { medicinesQuery, ordersQuery, suggestionsQuery, suppliersQuery } from "@/api/queries";
import type { Medicine, PurchaseOrder, Suggestions, Supplier } from "@/api/types";
import { useUser } from "@/components/shell/use-user";
import { StepHead, Wizard } from "@/components/shell/wizard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RadioCard, RadioGroup } from "@/components/ui/choice";
import { Field, SearchInput, Textarea } from "@/components/ui/field";
import {
  Banner,
  Card,
  DataRow,
  EmptyState,
  LoadError,
  PageSkeleton,
  Stack,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { notifyDone } from "@/components/ui/toast";
import { AddLine, suggestionFor } from "@/features/order/add-line";
import { linesValid, toItems, viewLines, type DraftLine } from "@/features/order/lines";
import { LinesTable } from "@/features/order/lines-table";
import { ContactDrawer } from "@/features/supplier/contact-drawer";
import { formatDate, shiftDay, today } from "@/domain/dates";
import { canOpen } from "@/domain/roles";

export const Route = createFileRoute("/_app/purchase-order/buat")({
  staticData: { fullscreen: true },
  validateSearch: z.object({
    supplier: z.string().optional().catch(undefined),
    obat: z.string().optional().catch(undefined),
    /** PO lama yang isinya dipakai lagi. */
    dari: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Buat purchase order, PIMIS" }] }),
  component: CreateOrderPage,
});

interface Loaded {
  suppliers: Supplier[];
  medicines: Medicine[];
  suggestions: Suggestions;
  orders: PurchaseOrder[];
}

function CreateOrderPage() {
  const queries = [
    useQuery(suppliersQuery()),
    useQuery(medicinesQuery()),
    useQuery(suggestionsQuery()),
    useQuery(ordersQuery()),
  ] as const;
  const [suppliers, medicines, suggestions, orders] = queries;
  const error = queries.find((q) => q.error)?.error;
  if (error) {
    return (
      <main className="mx-auto w-full max-w-[760px] p-6">
        <LoadError error={error} onRetry={() => queries.forEach((q) => void q.refetch())} />
      </main>
    );
  }
  if (!suppliers.data || !medicines.data || !suggestions.data || !orders.data) {
    return (
      <main className="mx-auto w-full max-w-[1040px] p-6">
        <PageSkeleton rows={4} />
      </main>
    );
  }
  return (
    <CreateOrder
      suppliers={suppliers.data}
      medicines={medicines.data}
      suggestions={suggestions.data}
      orders={orders.data}
    />
  );
}

const steps = ["Pilih supplier", "Pilih obat", "Tinjau"];

function firstLines(supplierId: string, data: Loaded, medicineId?: string): DraftLine[] {
  const lines = data.suggestions.open
    .filter((s) => s.supplierId === supplierId)
    .map((s) => ({ medicineId: s.medicineId, text: String(s.suggested) }));
  const wanted = data.medicines.find((m) => m.id === medicineId && m.supplierId === supplierId);
  if (wanted && !lines.some((l) => l.medicineId === wanted.id)) {
    const suggested = suggestionFor(wanted);
    lines.unshift({ medicineId: wanted.id, text: suggested ? String(suggested) : "" });
  }
  return lines;
}

function CreateOrder(data: Loaded) {
  const { suppliers, medicines, suggestions, orders } = data;
  const search = Route.useSearch();
  const navigate = useNavigate();
  const user = useUser();
  const manager = user.role === "manajer";
  const create = useAction("createOrder");

  const [start] = useState(() => {
    const active = (id?: string | null) => suppliers.find((s) => s.id === id && s.active);
    const old = orders.find((o) => o.id === search.dari);
    const supplier =
      active(old?.supplierId) ??
      active(search.supplier) ??
      active(medicines.find((m) => m.id === search.obat)?.supplierId);
    const repeated = old?.items
      .filter((i) => medicines.some((m) => m.id === i.medicineId && m.supplierId === supplier?.id))
      .map((i) => ({ medicineId: i.medicineId, text: String(i.quantity) }));
    return {
      supplierId: supplier?.id ?? "",
      lines: supplier ? (repeated ?? firstLines(supplier.id, data, search.obat)) : [],
      step: supplier && (old || search.obat) ? 1 : 0,
    };
  });
  const [step, setStep] = useState(start.step);
  const [supplierId, setSupplierId] = useState(start.supplierId);
  const [lines, setLines] = useState<DraftLine[]>(start.lines);
  const [note, setNote] = useState("");
  const [find, setFind] = useState("");
  const [tried, setTried] = useState(false);
  const [adding, setAdding] = useState(false);
  const [contact, setContact] = useState(false);
  const guard = useLeaveGuard(step > 0 || Boolean(note));

  const supplier = suppliers.find((s) => s.id === supplierId);
  const supplied = medicines.filter((m) => m.supplierId === supplierId);
  const views = viewLines(lines, medicines);

  const go = (next: number) => {
    setTried(false);
    setStep(next);
    window.scrollTo(0, 0);
  };
  const close = () => void navigate({ to: "/purchase-order" });
  const pick = (id: string) => {
    if (id === supplierId) return;
    setSupplierId(id);
    setLines(firstLines(id, data, search.obat));
  };

  const save = (approve: boolean) => {
    setTried(true);
    if (!linesValid(lines)) return;
    create.mutate(
      { supplierId, items: toItems(lines), note, approve },
      {
        onSuccess: (order) => {
          guard.allow();
          void navigate({ to: "/purchase-order/$id", params: { id: order.id } });
          notifyDone(
            approve
              ? "PO disetujui"
              : manager
                ? "Draf PO tersimpan"
                : "Pesanan diajukan ke manajer",
          );
        },
      },
    );
  };

  const next = () => {
    setTried(true);
    if (step === 0 && supplier) go(1);
    if (step === 1 && linesValid(lines)) go(2);
  };

  const problem =
    tried && step === 1 && !linesValid(lines)
      ? lines.length
        ? "Isi semua jumlah dengan angka lebih dari 0."
        : "Tambah paling sedikit satu obat."
      : null;

  return (
    <Wizard
      title={manager ? "Buat purchase order" : "Ajukan purchase order"}
      steps={steps}
      step={step}
      onClose={close}
      headAction={
        step > 0 && manager ? (
          <Button
            variant="quiet"
            busy={create.isPending && !create.variables.approve}
            onClick={() => save(false)}
          >
            Simpan draf
          </Button>
        ) : null
      }
      footer={
        <>
          <Button onClick={() => (step === 0 ? close() : go(step - 1))}>
            {step === 0 ? "Batal" : "Kembali"}
          </Button>
          {step < 2 ? (
            <Button variant="primary" disabled={step === 0 && !supplier} onClick={next}>
              Lanjut
            </Button>
          ) : (
            <Button variant="primary" busy={create.isPending} onClick={() => save(manager)}>
              {manager ? "Simpan dan setujui" : "Ajukan ke manajer"}
            </Button>
          )}
        </>
      }
    >
      {create.error ? (
        <div role="alert" className="mb-5">
          <Banner tone="danger" title="PO belum tersimpan">
            {create.error.message}
          </Banner>
        </div>
      ) : null}
      {step === 0 ? (
        <SupplierStep
          suppliers={suppliers.filter((s) => s.active && s.medicineCount > 0)}
          suggestions={suggestions}
          find={find}
          onFind={setFind}
          value={supplierId}
          onPick={pick}
          onContact={canOpen(user.role, "supplier") ? () => setContact(true) : undefined}
        />
      ) : null}
      {step === 1 && supplier ? (
        <>
          <div className="flex flex-wrap items-end justify-between gap-x-6">
            <StepHead title="Obat dan jumlah">
              {supplier.name}. Jumlah awal mengikuti{" "}
              {search.dari ? "PO sebelumnya" : "saran sistem"}, kamu bisa mengubahnya.
            </StepHead>
            <Button
              icon={<Plus />}
              className="mb-5 max-md:w-full"
              disabled={supplied.every((m) => lines.some((l) => l.medicineId === m.id))}
              onClick={() => setAdding(true)}
            >
              Tambah obat
            </Button>
          </div>
          {problem ? (
            <p role="alert" className="type-small mb-3 text-fg-danger">
              {problem}
            </p>
          ) : null}
          <LinesTable
            lines={views}
            showErrors={tried}
            empty="Tidak ada saran untuk supplier ini. Tekan Tambah obat untuk memilih sendiri."
            edit={{
              text: (id) => lines.find((l) => l.medicineId === id)?.text ?? "",
              onChange: (id, text) =>
                setLines(lines.map((l) => (l.medicineId === id ? { ...l, text } : l))),
              onRemove: (id) => setLines(lines.filter((l) => l.medicineId !== id)),
            }}
          />
        </>
      ) : null}
      {step === 2 && supplier ? (
        <>
          <StepHead title="Tinjau sebelum menyimpan">
            {manager
              ? "Kamu manajer, jadi PO bisa langsung disetujui tanpa antre."
              : "Manajer farmasi memeriksa pengajuanmu sebelum dikirim ke supplier."}
          </StepHead>
          <Stack>
            <Card className="px-5 py-3 max-md:px-4">
              <dl>
                <DataRow label="Supplier">{supplier.name}</DataRow>
                <DataRow label="Kontak">{supplier.contact ?? "Belum diisi"}</DataRow>
                <DataRow label="Perkiraan tiba">
                  {formatDate(shiftDay(today(), supplier.leadDays))} jika dikirim hari ini
                </DataRow>
              </dl>
            </Card>
            <LinesTable lines={views} />
            <Field label="Catatan (opsional)">
              <Textarea value={note} onChange={(event) => setNote(event.target.value)} />
            </Field>
          </Stack>
        </>
      ) : null}
      {adding && supplier ? (
        <AddLine
          medicines={supplied}
          supplierName={supplier.name}
          exclude={lines.map((l) => l.medicineId)}
          onClose={() => setAdding(false)}
          onAdd={(medicineId, text) => {
            setLines([...lines, { medicineId, text }]);
            setAdding(false);
          }}
        />
      ) : null}
      {contact && supplier ? (
        <ContactDrawer supplier={supplier} onClose={() => setContact(false)} />
      ) : null}
      {guard.dialog}
    </Wizard>
  );
}

function SupplierStep({
  suppliers,
  suggestions,
  find,
  onFind,
  value,
  onPick,
  onContact,
}: {
  suppliers: Supplier[];
  suggestions: Suggestions;
  find: string;
  onFind: (text: string) => void;
  value: string;
  onPick: (id: string) => void;
  onContact?: () => void;
}) {
  const needs = (id: string) => suggestions.open.filter((s) => s.supplierId === id).length;
  const draft = (id: string) => suggestions.inDraft.find((s) => s.supplierId === id)?.poNumber;
  const rank = (s: Supplier) => (needs(s.id) ? 0 : draft(s.id) ? 1 : 2);
  const text = find.trim().toLowerCase();
  const list = suppliers
    .filter((s) => `${s.name} ${s.contact ?? ""}`.toLowerCase().includes(text))
    .sort((a, b) => rank(a) - rank(b) || b.medicineCount - a.medicineCount);
  const chosen = suppliers.find((s) => s.id === value);

  return (
    <>
      <StepHead title="Pesan ke supplier mana?">Satu PO untuk satu supplier.</StepHead>
      <div className="mb-4">
        <SearchInput
          label={`Cari dari ${suppliers.length} supplier`}
          value={find}
          onChange={onFind}
        />
      </div>
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<SearchX />}
            title={
              suppliers.length ? "Supplier tidak ditemukan" : "Belum ada supplier yang memasok obat"
            }
          >
            {suppliers.length
              ? "Periksa ejaannya. Supplier nonaktif tidak muncul di sini."
              : "Pilih supplier untuk tiap obat di Inventori dulu."}
          </EmptyState>
        </Card>
      ) : (
        <RadioGroup
          aria-label="Supplier"
          value={value}
          onValueChange={onPick}
          className="grid gap-3.5 max-md:gap-2.5"
        >
          {list.map((s) => (
            <RadioCard
              key={s.id}
              value={s.id}
              icon={
                <span className="flex size-9 items-center justify-center rounded-md bg-subtle group-data-[state=checked]:bg-accent group-data-[state=checked]:text-on-accent">
                  <Building2 aria-hidden />
                </span>
              }
              title={s.name}
              description={`${s.contact ?? "Belum ada kontak"}, kirim ${s.leadDays} hari`}
              end={
                !s.email ? (
                  <Badge tone="warning">Kontak kosong</Badge>
                ) : (
                  <span className="type-label text-right text-muted max-md:max-w-28">
                    {needs(s.id)
                      ? `${needs(s.id)} obat perlu dipesan`
                      : draft(s.id)
                        ? `Sudah ada di draf ${draft(s.id)}`
                        : ""}
                  </span>
                )
              }
            />
          ))}
        </RadioGroup>
      )}
      {chosen && !chosen.email ? (
        <Banner
          className="mt-4"
          tone="warning"
          title={`${chosen.name} belum punya kontak`}
          action={onContact ? <Button onClick={onContact}>Isi kontak</Button> : null}
        >
          Isi kontaknya dulu supaya PO bisa dikirim lewat email.
        </Banner>
      ) : null}
    </>
  );
}
