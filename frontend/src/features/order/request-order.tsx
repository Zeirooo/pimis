import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { suggestionsQuery } from "@/api/queries";
import type { Medicine } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Field, NumberInput, parseQuantity, Textarea } from "@/components/ui/field";
import { Banner } from "@/components/ui/layout";
import { Modal } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { formatNumber, lowerFirst } from "@/domain/format";
import { runOutLabel, suggestedOrder } from "@/domain/stock";
import { isDraft } from "@/domain/purchase-order";

/** Ajuan pesanan dari staf. Hasilnya draf PO yang menunggu persetujuan manajer. */
export function RequestOrder({ medicine, onClose }: { medicine: Medicine; onClose: () => void }) {
  const { data } = useQuery(suggestionsQuery());
  const sum = (draft: boolean) =>
    medicine.onOrder
      .filter((o) => isDraft(o.status) === draft)
      .reduce((total, o) => total + o.quantity, 0);
  const suggested =
    data?.open.find((s) => s.medicineId === medicine.id)?.suggested ??
    suggestedOrder({ ...medicine, incoming: sum(false), inDraft: sum(true) });
  const [text, setText] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const create = useAction("createOrder");
  const value = text ?? (suggested ? String(suggested) : "");
  const quantity = parseQuantity(value);
  const invalid = !(quantity > 0);

  const submit = () => {
    setTried(true);
    if (invalid || !medicine.supplierId) return;
    create.mutate(
      { supplierId: medicine.supplierId, items: [{ medicineId: medicine.id, quantity }], note },
      {
        onSuccess: () => {
          onClose();
          notifyDone("Pesanan diajukan ke manajer");
        },
      },
    );
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Ajukan pesanan ${medicine.name}`}
      description="Manajer farmasi meninjau pengajuanmu sebelum jadi PO."
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button
            variant="primary"
            busy={create.isPending}
            disabled={!medicine.supplierId}
            onClick={submit}
          >
            Ajukan pesanan
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Banner
          tone={medicine.status === "kritis" ? "danger" : "warning"}
          title={`Perkiraan habis ${lowerFirst(runOutLabel(medicine.daysLeft))}`}
        >
          Sisa {formatNumber(medicine.stock)} {medicine.unit}, batas aman{" "}
          {formatNumber(medicine.safetyStock)}.
        </Banner>
        {medicine.supplierId ? null : (
          <p role="alert" className="type-small text-fg-danger">
            Obat ini belum punya supplier. Minta manajer mengisinya dulu.
          </p>
        )}
        <Field
          label={`Jumlah (${medicine.unit})`}
          hint={suggested ? "Saran sistem untuk 30 hari." : undefined}
          error={tried && invalid ? "Isi jumlah lebih dari 0." : undefined}
        >
          <NumberInput value={value} onChange={(event) => setText(event.target.value)} />
        </Field>
        <Field label="Catatan (opsional)">
          <Textarea value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
        {create.error ? (
          <p role="alert" className="type-small text-fg-danger">
            {create.error.message}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}
