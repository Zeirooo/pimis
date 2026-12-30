import { useState } from "react";
import type { Medicine } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Field, NumberInput, parseQuantity } from "@/components/ui/field";
import { MedicinePicker } from "@/components/ui/medicine-picker";
import { Modal } from "@/components/ui/overlay";
import { formatNumber } from "@/domain/format";
import { isDraft } from "@/domain/purchase-order";
import { suggestedOrder } from "@/domain/stock";
import { fromMedicine } from "./lines";

export function suggestionFor(m: Medicine): number {
  const sum = (draft: boolean) =>
    m.onOrder
      .filter((o) => isDraft(o.status) === draft)
      .reduce((total, o) => total + o.quantity, 0);
  return suggestedOrder({ ...m, incoming: sum(false), inDraft: sum(true) });
}

export function AddLine({
  medicines,
  supplierName,
  exclude,
  onClose,
  onAdd,
}: {
  medicines: Medicine[];
  supplierName: string;
  exclude: string[];
  onClose: () => void;
  onAdd: (medicineId: string, text: string) => void;
}) {
  const [id, setId] = useState("");
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const medicine = medicines.find((m) => m.id === id);
  const quantity = parseQuantity(text);
  const view = medicine ? fromMedicine(medicine, quantity) : null;

  const submit = () => {
    setTried(true);
    if (medicine && quantity > 0) onAdd(id, text);
  };
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Tambah obat"
      description={`Obat yang dipasok ${supplierName}.`}
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={submit}>
            Tambah ke PO
          </Button>
        </>
      }
    >
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <Field label="Obat" error={tried && !medicine ? "Pilih obatnya." : undefined}>
          <MedicinePicker
            medicines={medicines}
            value={id}
            exclude={exclude}
            onChange={(next) => {
              setId(next);
              const suggested = suggestionFor(medicines.find((m) => m.id === next)!);
              setText(suggested ? String(suggested) : "");
            }}
          />
        </Field>
        <Field
          label={`Jumlah${medicine ? ` (${medicine.unit})` : ""}`}
          error={tried && !(quantity > 0) ? "Isi jumlah lebih dari 0." : undefined}
        >
          <NumberInput value={text} onChange={(event) => setText(event.target.value)} />
        </Field>
        {view && view.forecast30 > 0 ? (
          <p className="type-small rounded-md bg-subtle px-4 py-3">
            Perkiraan 30 hari: {formatNumber(view.forecast30)} {view.unit}.
            {quantity > 0 && view.coversDays !== null
              ? ` Dengan ${formatNumber(quantity)} ${view.unit}, stok cukup untuk ${formatNumber(view.coversDays)} hari.`
              : ""}
          </p>
        ) : null}
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
