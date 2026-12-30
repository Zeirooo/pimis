import { Check, Clock, X } from "lucide-react";
import type { PoEvent, PurchaseOrder } from "@/api/types";
import { Card, cardBody, CardHead } from "@/components/ui/layout";
import { formatDateTime } from "@/domain/dates";
import { firstName } from "@/domain/format";
import type { Role } from "@/domain/roles";
import { cn } from "@/lib/cn";

const labels: Record<PoEvent["type"], string> = {
  dibuat: "Draf dibuat",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
  terkirim: "Terkirim ke supplier",
  diterima: "Barang diterima",
};
const path: PoEvent["type"][] = ["dibuat", "disetujui", "terkirim", "diterima"];

function eventText(event: PoEvent): string {
  const by = event.by
    ? ` oleh ${firstName(event.by)}`
    : event.type === "dibuat"
      ? " oleh sistem"
      : "";
  return `${formatDateTime(event.at)}${by}${event.note ? `, ${event.note}` : ""}`;
}

export function OrderTimeline({ order, role }: { order: PurchaseOrder; role: Role }) {
  const done = new Set(order.events.map((e) => e.type));
  const pending = done.has("ditolak") ? [] : path.filter((type) => !done.has(type));
  if (order.status === "menunggu-susulan") pending.push("diterima");
  const waiting = (type: PoEvent["type"], index: number) => {
    if (index > 0) return "Belum";
    if (type === "disetujui") {
      return role === "manajer" ? "Menunggu persetujuanmu" : "Menunggu persetujuan manajer";
    }
    if (type === "terkirim") return "Menunggu dikirim";
    return order.status === "menunggu-susulan" ? "Menunggu susulan" : "Menunggu barang datang";
  };

  return (
    <Card>
      <CardHead title="Perjalanan PO" />
      <ol className={cn(cardBody, "grid gap-4")}>
        {order.events.map((event) => (
          <li key={`${event.type}${event.at}`} className="flex gap-3">
            <span
              aria-hidden
              className={cn(
                "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                event.type === "ditolak" ? "bg-danger text-on-danger" : "bg-accent text-on-accent",
              )}
            >
              {event.type === "ditolak" ? (
                <X className="size-3.5" strokeWidth={3} />
              ) : (
                <Check className="size-3.5" strokeWidth={3} />
              )}
            </span>
            <span>
              <span className="type-small block font-semibold">{labels[event.type]}</span>
              <span className="type-label block text-muted">{eventText(event)}</span>
            </span>
          </li>
        ))}
        {pending.map((type, index) => (
          <li key={`tunggu-${type}`} className="flex gap-3">
            <span
              aria-hidden
              className={cn(
                "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full",
                index === 0 ? "bg-brand text-on-brand" : "bg-subtle text-muted",
              )}
            >
              <Clock className="size-3.5" />
            </span>
            <span>
              <span className="type-small block font-semibold">
                {order.status === "menunggu-susulan" ? "Barang susulan" : labels[type]}
              </span>
              <span className="type-label block text-muted">{waiting(type, index)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
