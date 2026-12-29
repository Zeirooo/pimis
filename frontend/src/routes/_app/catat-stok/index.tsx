import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  PackageOpen,
  PackagePlus,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ApiError } from "@/api/client";
import { batchesQuery, medicinesQuery, ordersQuery } from "@/api/queries";
import type { Batch, Medicine, StockEntry, TransactionType } from "@/api/types";
import { Badge, StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink, IconButton } from "@/components/ui/button";
import { RadioCard, RadioGroup } from "@/components/ui/choice";
import {
  DateInput,
  Field,
  Input,
  NumberInput,
  parseQuantity,
  Select,
  Textarea,
} from "@/components/ui/field";
import {
  Card,
  cardBody,
  CardHead,
  EmptyState,
  FormActions,
  LoadError,
  PageHead,
  PageSkeleton,
  WithAside,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { MedicinePicker } from "@/components/ui/medicine-picker";
import { batchHint, destinations, useRecordStock } from "@/features/medicine/record-out";
import { formatDate, today } from "@/domain/dates";
import { formatNumber, shortPoNumber } from "@/domain/format";
import { statusAllows } from "@/domain/purchase-order";
import { stockStatus, usableBatches } from "@/domain/stock";

export const Route = createFileRoute("/_app/catat-stok/")({
  validateSearch: z.object({
    jenis: z.enum(["masuk", "keluar"]).optional().catch(undefined),
    obat: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Catat stok, PIMIS" }] }),
  component: RecordPage,
});

interface Row {
  key: number;
  medicineId: string;
  batchId: string;
  batchNumber: string;
  expiresOn: string;
  quantity: string;
}
let nextKey = 0;
const newRow = (medicineId = ""): Row => ({
  key: nextKey++,
  medicineId,
  batchId: "",
  batchNumber: "",
  expiresOn: "",
  quantity: "",
});

type RowErrors = Partial<Record<"medicineId" | "batchNumber" | "expiresOn" | "quantity", string>>;

function checkRow(row: Row, medicine: Medicine | undefined, type: TransactionType): RowErrors {
  const errors: RowErrors = {};
  const quantity = parseQuantity(row.quantity);
  if (!medicine) errors.medicineId = "Pilih obatnya.";
  if (!row.quantity.trim()) errors.quantity = "Isi jumlahnya.";
  else if (!(quantity > 0)) errors.quantity = "Isi jumlah lebih dari 0.";
  else if (type === "keluar" && medicine && quantity > medicine.stock) {
    errors.quantity = `Tersisa ${formatNumber(medicine.stock)} ${medicine.unit}.`;
  }
  if (type === "masuk") {
    if (!row.batchNumber.trim()) errors.batchNumber = "Isi nomor batch.";
    if (!row.expiresOn) errors.expiresOn = "Isi tanggalnya.";
    else if (row.expiresOn < today()) errors.expiresOn = "Batch ini sudah kedaluwarsa.";
  }
  return errors;
}

function RecordPage() {
  const medicines = useQuery(medicinesQuery());
  const batches = useQuery(batchesQuery());
  const error = medicines.error ?? batches.error;
  if (error) {
    return (
      <LoadError
        error={error}
        onRetry={() => {
          void medicines.refetch();
          void batches.refetch();
        }}
      />
    );
  }
  if (!medicines.data || !batches.data) return <PageSkeleton />;
  if (!medicines.data.length) {
    return (
      <>
        <PageHead title="Catat stok" />
        <Card>
          <EmptyState
            icon={<PackagePlus />}
            title="Belum ada obat terdaftar"
            action={<ButtonLink to="/inventori">Buka Inventori</ButtonLink>}
          >
            Stok bisa dicatat setelah daftar obat diisi.
          </EmptyState>
        </Card>
      </>
    );
  }
  return <RecordForm medicines={medicines.data} batches={batches.data.batches} />;
}

function RecordForm({ medicines, batches }: { medicines: Medicine[]; batches: Batch[] }) {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const type: TransactionType = search.jenis ?? "keluar";
  const [place, setPlace] = useState("");
  const [day, setDay] = useState(today);
  const [note, setNote] = useState("");
  const [rows, setRows] = useState<Row[]>(() => [newRow(search.obat)]);
  const [tried, setTried] = useState(false);
  const record = useRecordStock();
  const out = type === "keluar";

  const dirty = Boolean(
    place || note || rows.some((r) => r.medicineId || r.quantity || r.batchNumber),
  );
  const guard = useLeaveGuard(dirty);
  const find = (id: string) => medicines.find((m) => m.id === id);
  const usable = (id: string) =>
    usableBatches(
      batches.filter((b) => b.medicineId === id),
      today(),
    );

  const change = (key: number, next: Partial<Row>) =>
    setRows(rows.map((row) => (row.key === key ? { ...row, ...next } : row)));
  const clear = () => {
    setPlace("");
    setNote("");
    setDay(today());
    setRows([newRow()]);
    setTried(false);
    record.reset();
  };

  const checks = rows.map((row) => checkRow(row, find(row.medicineId), type));
  const placeError = !place.trim() ? (out ? "Pilih tujuannya." : "Isi asal barangnya.") : undefined;
  const dayError = !day
    ? "Isi tanggalnya."
    : day > today()
      ? "Tanggal tidak boleh setelah hari ini."
      : undefined;
  const valid = !placeError && !dayError && checks.every((c) => Object.keys(c).length === 0);
  const serverFields = record.error instanceof ApiError ? record.error.fields : {};

  const submit = () => {
    setTried(true);
    if (!valid) return;
    const entries: StockEntry[] = rows.map((row) => ({
      medicineId: row.medicineId,
      quantity: parseQuantity(row.quantity),
      ...(out
        ? { batchId: row.batchId || usable(row.medicineId)[0]?.id }
        : { batchNumber: row.batchNumber.trim(), expiresOn: row.expiresOn }),
    }));
    record.save({ type, place: place.trim(), day, note, entries }, () => {
      clear();
      void navigate({ search: { jenis: search.jenis }, replace: true });
    });
  };

  const changes = rows
    .map((row) => ({ row, medicine: find(row.medicineId), quantity: parseQuantity(row.quantity) }))
    .filter((c): c is typeof c & { medicine: Medicine } => Boolean(c.medicine));

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <PageHead
        title="Catat stok"
        subtitle="Satu catatan bisa berisi beberapa obat."
        actions={
          <ButtonLink to="/catat-stok/riwayat" icon={<History aria-hidden />}>
            Riwayat transaksi
          </ButtonLink>
        }
      />
      <WithAside
        main={
          <>
            <Card className="p-5 max-md:p-0 max-md:border-0 max-md:bg-transparent">
              <RadioGroup
                aria-label="Jenis catatan"
                value={type}
                onValueChange={(value) => {
                  setPlace("");
                  setTried(false);
                  record.reset();
                  void navigate({ search: { jenis: value as TransactionType }, replace: true });
                }}
                className="grid grid-cols-2 gap-4 max-md:gap-2.5"
              >
                <RadioCard
                  value="masuk"
                  icon={<ArrowDownToLine />}
                  title="Stok masuk"
                  description="Retur, hibah, atau temuan"
                  className="max-md:p-3"
                />
                <RadioCard
                  value="keluar"
                  icon={<ArrowUpFromLine />}
                  title="Stok keluar"
                  description="Resep atau bangsal"
                  className="max-md:p-3"
                />
              </RadioGroup>
            </Card>
            {out ? null : <FromOrders />}
            <Card>
              <CardHead title={out ? "Isi catatan" : "Barang tanpa PO"} />
              <div className={`${cardBody} grid gap-4`}>
                <div className="grid gap-4 md:grid-cols-2">
                  <Field
                    label={out ? "Tujuan" : "Asal"}
                    error={(tried && placeError) || serverFields.place}
                  >
                    {out ? (
                      <Select value={place} onChange={(event) => setPlace(event.target.value)}>
                        <option value="">Pilih tujuan</option>
                        {destinations.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </Select>
                    ) : (
                      <Input
                        placeholder="Contoh: Retur IGD"
                        value={place}
                        onChange={(event) => setPlace(event.target.value)}
                      />
                    )}
                  </Field>
                  <Field label="Tanggal" error={dayError}>
                    <DateInput
                      max={today()}
                      value={day}
                      onChange={(event) => setDay(event.target.value)}
                    />
                  </Field>
                </div>

                {rows.map((row, index) => {
                  const medicine = find(row.medicineId);
                  const options = usable(row.medicineId);
                  const batch = options.find((b) => b.id === row.batchId) ?? options[0];
                  const errors = checks[index]!;
                  const quantity = parseQuantity(row.quantity);
                  const tooMany = errors.quantity?.startsWith("Tersisa")
                    ? errors.quantity
                    : undefined;
                  const quantityField = (
                    <Field
                      label={`Jumlah${medicine ? ` (${medicine.unit})` : ""}`}
                      error={
                        tooMany ??
                        (tried ? errors.quantity : undefined) ??
                        serverFields[`entries.${index}.quantity`]
                      }
                    >
                      <NumberInput
                        value={row.quantity}
                        onChange={(event) => change(row.key, { quantity: event.target.value })}
                      />
                    </Field>
                  );
                  return (
                    <fieldset
                      key={row.key}
                      className={
                        out
                          ? "grid items-start gap-3 border-t border-line pt-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto]"
                          : "grid items-start gap-3 border-t border-line pt-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]"
                      }
                    >
                      <legend className="sr-only">Obat ke-{index + 1}</legend>
                      <Field
                        label="Obat"
                        error={tried ? errors.medicineId : undefined}
                        className={out ? undefined : "md:col-span-3"}
                      >
                        <MedicinePicker
                          medicines={medicines}
                          value={row.medicineId}
                          invalid={tried && Boolean(errors.medicineId)}
                          exclude={rows.map((r) => r.medicineId)}
                          onChange={(medicineId) => change(row.key, { medicineId, batchId: "" })}
                        />
                      </Field>
                      {out ? (
                        <>
                          <Field
                            label="Batch"
                            hint={
                              batch && quantity > batch.quantity && !tooMany
                                ? "Sisanya dari batch berikutnya"
                                : batchHint(batch)
                            }
                          >
                            <Select
                              disabled={!options.length}
                              value={batch?.id ?? ""}
                              onChange={(event) => change(row.key, { batchId: event.target.value })}
                            >
                              {options.length ? null : (
                                <option value="">
                                  {medicine ? "Tidak ada batch" : "Otomatis"}
                                </option>
                              )}
                              {options.map((b) => (
                                <option key={b.id} value={b.id}>
                                  {b.number}, isi {formatNumber(b.quantity)}
                                </option>
                              ))}
                            </Select>
                          </Field>
                          {quantityField}
                        </>
                      ) : (
                        <>
                          <Field
                            label="Nomor batch"
                            error={
                              (tried ? errors.batchNumber : undefined) ??
                              serverFields[`entries.${index}.batchNumber`]
                            }
                          >
                            <Input
                              autoComplete="off"
                              placeholder="BTH-"
                              value={row.batchNumber}
                              onChange={(event) =>
                                change(row.key, { batchNumber: event.target.value })
                              }
                            />
                          </Field>
                          <Field
                            label="Kedaluwarsa"
                            error={
                              (tried ? errors.expiresOn : undefined) ??
                              serverFields[`entries.${index}.expiresOn`]
                            }
                          >
                            <DateInput
                              min={today()}
                              value={row.expiresOn}
                              onChange={(event) =>
                                change(row.key, { expiresOn: event.target.value })
                              }
                            />
                          </Field>
                          {quantityField}
                        </>
                      )}
                      {rows.length > 1 ? (
                        <IconButton
                          label={`Hapus ${medicine?.name ?? `obat ke-${index + 1}`}`}
                          className="md:mt-7"
                          onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                        >
                          <Trash2 />
                        </IconButton>
                      ) : null}
                    </fieldset>
                  );
                })}

                {out ? (
                  <p className="type-label text-muted">
                    Batch dipilih dari yang paling cepat kedaluwarsa.
                  </p>
                ) : null}
                <Button
                  icon={<Plus />}
                  className="justify-self-start"
                  onClick={() => setRows([...rows, newRow()])}
                >
                  Tambah obat lain
                </Button>
                <Field label="Catatan (opsional)">
                  <Textarea value={note} onChange={(event) => setNote(event.target.value)} />
                </Field>
              </div>
            </Card>
          </>
        }
        aside={
          <Card aria-live="polite">
            <CardHead title="Perubahan stok" />
            {changes.length ? (
              <ul className="px-5 pt-2 pb-4 max-md:px-4">
                {changes.map(({ row, medicine, quantity }) => {
                  const after = medicine.stock + (quantity > 0 ? (out ? -quantity : quantity) : 0);
                  return (
                    <li key={row.key} className="flex items-center justify-between gap-3 py-2">
                      <span className="min-w-0">
                        <span className="type-small block font-semibold">{medicine.name}</span>
                        <span className="type-label tabular block text-muted">
                          {after < 0
                            ? `Tersisa ${formatNumber(medicine.stock)} ${medicine.unit}`
                            : quantity > 0
                              ? `${formatNumber(medicine.stock)} menjadi ${formatNumber(after)} ${medicine.unit}`
                              : `Sekarang ${formatNumber(medicine.stock)} ${medicine.unit}`}
                        </span>
                      </span>
                      {after < 0 ? (
                        <Badge tone="danger">Tidak cukup</Badge>
                      ) : (
                        <StockBadge status={stockStatus(after, medicine.safetyStock)} />
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="type-small px-5 pt-2 pb-5 text-muted max-md:px-4">
                Pilih obat untuk melihat perubahannya.
              </p>
            )}
          </Card>
        }
      />
      <div className="mt-5">
        {record.error && !Object.keys(serverFields).length ? (
          <p role="alert" className="type-small mb-3 text-fg-danger">
            {record.error.message}
          </p>
        ) : null}
        <FormActions
          note={tried && !valid ? "Lengkapi isian yang ditandai merah dulu." : undefined}
        >
          <Button type="submit" variant="primary" busy={record.isPending}>
            {rows.length > 1 ? `Simpan ${rows.length} catatan` : "Simpan"}
          </Button>
          <Button disabled={!dirty} onClick={clear}>
            Kosongkan
          </Button>
        </FormActions>
      </div>
      {guard.dialog}
    </form>
  );
}

/** Kiriman PO punya jalurnya sendiri, supaya stoknya tidak masuk dua kali. */
function FromOrders() {
  const { data } = useQuery(ordersQuery());
  const open = data?.filter((o) => statusAllows(o.status, "terima")) ?? [];
  return (
    <Card>
      <CardHead
        title="Barang dari PO"
        description="Dicatat lewat Terima barang, supaya stoknya tidak masuk dua kali."
      />
      <ul className="divide-y divide-line px-5 pt-1 pb-2 max-md:px-4">
        {open.length === 0 ? (
          <li className="type-small py-3 text-muted">Tidak ada kiriman yang sedang ditunggu.</li>
        ) : null}
        {open.map((o) => (
          <li key={o.id} className="flex flex-wrap items-center gap-3 py-3">
            <PackageOpen className="size-5 shrink-0" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="type-small block font-semibold">
                {o.number}, {o.supplierName}
              </span>
              <span className="type-label block text-muted">
                {o.items.length} item,{" "}
                {o.status === "menunggu-susulan"
                  ? "menunggu susulan"
                  : o.arrivesOn === today()
                    ? "tiba hari ini"
                    : o.arrivesOn
                      ? `perkiraan tiba ${formatDate(o.arrivesOn)}`
                      : "sedang dikirim"}
              </span>
            </span>
            <ButtonLink
              to="/purchase-order/$id/terima"
              params={{ id: o.id }}
              size="s"
              aria-label={`Terima barang ${shortPoNumber(o.number)}`}
            >
              Terima barang
            </ButtonLink>
          </li>
        ))}
      </ul>
    </Card>
  );
}
