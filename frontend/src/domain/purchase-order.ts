import type { Role } from "./roles";

export type PoStatus =
  | "draf-sistem"
  | "draf-manual"
  | "disetujui"
  | "ditolak"
  | "terkirim"
  | "menunggu-susulan"
  | "selesai";

export type PoAction = "ubah" | "setujui" | "tolak" | "kirim" | "terima";

export const poStatusLabel: Record<PoStatus, string> = {
  "draf-sistem": "Draf sistem",
  "draf-manual": "Draf manual",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
  terkirim: "Terkirim",
  "menunggu-susulan": "Menunggu susulan",
  selesai: "Selesai",
};

const allowedFrom: Record<PoAction, PoStatus[]> = {
  ubah: ["draf-sistem", "draf-manual"],
  setujui: ["draf-sistem", "draf-manual"],
  tolak: ["draf-sistem", "draf-manual"],
  kirim: ["disetujui"],
  terima: ["terkirim", "menunggu-susulan"],
};

const allowedRoles: Record<PoAction, Role[]> = {
  ubah: ["manajer", "staf"],
  setujui: ["manajer"],
  tolak: ["manajer"],
  kirim: ["manajer"],
  terima: ["manajer", "staf"],
};

export const isDraft = (status: PoStatus) => status === "draf-sistem" || status === "draf-manual";
export const roleMay = (role: Role, action: PoAction) => allowedRoles[action].includes(role);
export const statusAllows = (status: PoStatus, action: PoAction) =>
  allowedFrom[action].includes(status);
export const canDo = (role: Role, status: PoStatus, action: PoAction) =>
  roleMay(role, action) && statusAllows(status, action);

export type ShortageChoice = "tunggu" | "tutup";

/** Status PO setelah barang dicocokkan dengan surat jalan. */
export function statusAfterReceiving(
  lines: { ordered: number; received: number }[],
  choice: ShortageChoice,
): Extract<PoStatus, "selesai" | "menunggu-susulan"> {
  const short = lines.some((line) => line.received < line.ordered);
  return short && choice === "tunggu" ? "menunggu-susulan" : "selesai";
}

export const poTotal = (items: { quantity: number; unitPrice: number }[]) =>
  items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

/** Belanja yang benar-benar terjadi: sisa yang dibatalkan saat PO ditutup tidak dihitung. */
export const orderSpend = (order: {
  status: PoStatus;
  items: { quantity: number; received: number; unitPrice: number }[];
}) =>
  order.status === "selesai"
    ? order.items.reduce((sum, item) => sum + item.received * item.unitPrice, 0)
    : poTotal(order.items);

export const rejectReasons = [
  "Jumlah terlalu besar",
  "Belum mendesak",
  "Supplier kurang tepat",
  "Harga perlu dicek",
  "Alasan lain",
] as const;
