import { FileText } from "lucide-react";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { isMockApi } from "@/api/client";
import type { PurchaseOrder } from "@/api/types";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Banner } from "@/components/ui/layout";
import { Confirm } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { formatRupiah } from "@/domain/format";
import { rejectReasons } from "@/domain/purchase-order";

interface Props {
  order: PurchaseOrder;
  onClose: () => void;
}

export function RejectOrder({ order, onClose }: Props) {
  const reject = useAction("rejectOrder");
  const [reason, setReason] = useState<string>(rejectReasons[0]);
  const [explanation, setExplanation] = useState("");
  return (
    <Confirm
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Tolak ${order.number}?`}
      description={
        order.createdBy
          ? `${order.createdBy} akan melihat alasanmu.`
          : "Alasanmu tercatat di PO ini."
      }
      confirmLabel="Tolak PO"
      tone="danger"
      busy={reject.isPending}
      error={reject.error?.message}
      onConfirm={() =>
        reject.mutate(
          { id: order.id, reason, explanation: explanation.trim() },
          {
            onSuccess: () => {
              onClose();
              notifyDone("PO ditolak");
            },
          },
        )
      }
    >
      <div className="grid gap-4">
        <Field label="Alasan">
          <Select value={reason} onChange={(event) => setReason(event.target.value)}>
            {rejectReasons.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <Field label="Penjelasan (opsional)">
          <Textarea value={explanation} onChange={(event) => setExplanation(event.target.value)} />
        </Field>
      </div>
    </Confirm>
  );
}

export function SendOrder({ order, onClose }: Props) {
  const send = useAction("sendOrder");
  const [subject, setSubject] = useState(`${order.number} dari Instalasi Farmasi`);
  const [message, setMessage] = useState("Mohon konfirmasi ketersediaan dan jadwal kirim.");
  const [tried, setTried] = useState(false);
  return (
    <Confirm
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Kirim PO ke ${order.supplierName}`}
      description="Email dikirim bersama lampiran PDF."
      confirmLabel={send.error ? "Coba kirim lagi" : "Kirim"}
      busy={send.isPending}
      onConfirm={() => {
        setTried(true);
        if (!subject.trim()) return;
        send.mutate(
          { id: order.id, subject: subject.trim(), message: message.trim() },
          {
            onSuccess: () => {
              onClose();
              notifyDone("PO dikirim ke supplier");
            },
          },
        );
      }}
    >
      <div className="grid gap-4">
        {isMockApi ? (
          <Banner tone="info" title="Ini data contoh">
            Statusnya berubah, tapi tidak ada email yang benar-benar dikirim.
          </Banner>
        ) : null}
        {send.error ? (
          <div role="alert">
            <Banner tone="danger" title="Email belum terkirim">
              {send.error.message} PO tetap disetujui.
            </Banner>
          </div>
        ) : null}
        <Field label="Kepada">
          <Input readOnly value={order.supplierEmail ?? ""} className="bg-subtle" />
        </Field>
        <Field label="Judul" error={tried && !subject.trim() ? "Isi judul emailnya." : undefined}>
          <Input value={subject} onChange={(event) => setSubject(event.target.value)} />
        </Field>
        <Field label="Pesan">
          <Textarea value={message} onChange={(event) => setMessage(event.target.value)} />
        </Field>
        <p className="flex items-center gap-3 rounded-md bg-subtle px-4 py-3">
          <FileText className="size-5 shrink-0" aria-hidden />
          <span>
            <span className="type-small block font-semibold">{order.number}.pdf</span>
            <span className="type-label block text-muted">
              {order.items.length} item, {formatRupiah(order.total)}
            </span>
          </span>
        </p>
      </div>
    </Confirm>
  );
}
