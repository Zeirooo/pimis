import type { Medicine, OnOrder } from "@/api/types";
import { daysBetween, formatShortDate, today } from "@/domain/dates";
import { formatNumber, shortPoNumber } from "@/domain/format";
import { isDraft } from "@/domain/purchase-order";

export const draftOf = (m: Medicine): OnOrder | undefined =>
  m.onOrder.find((o) => isDraft(o.status));
export const incomingOf = (m: Medicine) => m.onOrder.filter((o) => !isDraft(o.status));

/** Sudah sampai mana pesanan obat ini, dalam satu kalimat pendek. */
export function orderText(m: Medicine): string {
  const draft = draftOf(m);
  if (draft) return `Di draf ${shortPoNumber(draft.poNumber)}`;
  const next = incomingOf(m)[0];
  if (next) {
    if (next.status === "disetujui") return `${formatNumber(next.quantity)} disetujui`;
    const days = next.arrivesOn ? daysBetween(today(), next.arrivesOn) : null;
    const when =
      days === null
        ? "sedang dikirim"
        : days === 0
          ? "tiba hari ini"
          : days < 0
            ? "terlambat datang"
            : `tiba ${formatShortDate(next.arrivesOn!)}`;
    return `${formatNumber(next.quantity)} ${when}`;
  }
  return m.status === "aman" ? "-" : "Belum dipesan";
}
