import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import type { Batch, Medicine } from "@/api/types";
import { batchesQuery } from "@/api/queries";
import { StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, NumberInput, parseQuantity, Select } from "@/components/ui/field";
import { Drawer } from "@/components/ui/overlay";
import { notifyDone, notifyError } from "@/components/ui/toast";
import { daysBetween, today } from "@/domain/dates";
import { formatNumber } from "@/domain/format";
import { stockStatus, usableBatches } from "@/domain/stock";

export const destinations = [
  "Resep rawat jalan",
  "Bangsal Melati",
  "Bangsal Anggrek",
  "ICU",
  "IGD",
];

export const batchHint = (batch: Batch | undefined) =>
  batch ? `Sisa ${daysBetween(today(), batch.expiresOn)} hari` : undefined;

/** Simpan catatan stok dan beri kesempatan mengurungkan dari pesan singkat. */
export function useRecordStock() {
  const record = useAction("recordStock");
  const undo = useAction("undoStock");
  return {
    ...record,
    save: (input: Parameters<typeof record.mutate>[0], onSuccess: () => void) =>
      record.mutate(input, {
        onSuccess: ({ ids }) => {
          onSuccess();
          notifyDone("Catatan stok tersimpan", {
            label: "Urungkan",
            onClick: () =>
              undo.mutate(ids, {
                onSuccess: () => notifyDone("Catatan diurungkan"),
                onError: (error) => notifyError(error.message),
              }),
          });
        },
      }),
  };
}

/** Catat obat keluar langsung dari halaman obatnya. */
export function RecordOut({ medicine, onClose }: { medicine: Medicine; onClose: () => void }) {
  const { data } = useQuery(batchesQuery());
  const batches = usableBatches(
    (data?.batches ?? []).filter((b) => b.medicineId === medicine.id),
    today(),
  );
  const [place, setPlace] = useState("");
  const [batchId, setBatchId] = useState("");
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const record = useRecordStock();
  const quantity = parseQuantity(text);
  const after = medicine.stock - quantity;
  const batch = batches.find((b) => b.id === batchId) ?? batches[0];
  const serverQuantity =
    record.error instanceof ApiError ? record.error.fields["entries.0.quantity"] : undefined;
  const quantityError = !text
    ? tried
      ? "Isi jumlahnya."
      : undefined
    : !(quantity > 0)
      ? "Isi jumlah lebih dari 0."
      : after < 0
        ? `Tersisa ${formatNumber(medicine.stock)} ${medicine.unit}.`
        : serverQuantity;

  const submit = () => {
    setTried(true);
    if (!place || !(quantity > 0) || after < 0) return;
    record.save(
      {
        type: "keluar",
        place,
        day: today(),
        note: "",
        entries: [{ medicineId: medicine.id, quantity, batchId: batch?.id }],
      },
      onClose,
    );
  };

  return (
    <Drawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Catat ${medicine.name} keluar`}
      description={`Stok sekarang ${formatNumber(medicine.stock)} ${medicine.unit}.`}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" busy={record.isPending} onClick={submit}>
            Simpan
          </Button>
        </>
      }
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="grid gap-4"
      >
        <Field label="Tujuan" error={tried && !place ? "Pilih tujuannya." : undefined}>
          <Select value={place} onChange={(event) => setPlace(event.target.value)}>
            <option value="">Pilih tujuan</option>
            {destinations.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </Field>
        <Field label="Batch" hint={batchHint(batch)}>
          <Select
            value={batch?.id ?? ""}
            disabled={!batches.length}
            onChange={(event) => setBatchId(event.target.value)}
          >
            {batches.length ? null : <option value="">Tidak ada batch</option>}
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.number}, isi {formatNumber(b.quantity)}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={`Jumlah (${medicine.unit})`}
          error={quantityError}
          hint={
            batch && quantity > batch.quantity
              ? "Sisanya diambil dari batch berikutnya."
              : undefined
          }
        >
          <NumberInput value={text} onChange={(event) => setText(event.target.value)} />
        </Field>
        {quantity > 0 && after >= 0 ? (
          <p className="type-small flex items-center justify-between gap-3 rounded-md bg-subtle px-4 py-3">
            {formatNumber(medicine.stock)} menjadi {formatNumber(after)} {medicine.unit}
            <StockBadge status={stockStatus(after, medicine.safetyStock)} />
          </p>
        ) : null}
        {record.error && !serverQuantity ? (
          <p role="alert" className="type-small text-fg-danger">
            {record.error.message}
          </p>
        ) : null}
        <button type="submit" hidden />
      </form>
      <ButtonLink
        to="/catat-stok"
        search={{ jenis: "masuk", obat: medicine.id }}
        variant="quiet"
        className="mt-4 -ml-3.5"
      >
        Catat stok masuk
      </ButtonLink>
    </Drawer>
  );
}
