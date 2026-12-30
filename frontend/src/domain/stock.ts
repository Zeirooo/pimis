import { daysBetween, type DayString } from "./dates";

export type StockStatus = "kritis" | "menipis" | "aman";

export const statusLabel: Record<StockStatus, string> = {
  kritis: "Kritis",
  menipis: "Menipis",
  aman: "Aman",
};

/** Di bawah batas aman: kritis. Sampai 20% di atasnya: menipis. Lebih dari itu: aman. */
export function stockStatus(stock: number, safetyStock: number): StockStatus {
  if (stock < safetyStock) return "kritis";
  // Dikali 10 supaya batas 20% dihitung dengan bilangan bulat.
  if (stock * 10 <= safetyStock * 12) return "menipis";
  return "aman";
}

/** Berapa hari stok cukup kalau pemakaian mengikuti perkiraan 30 hari. */
export function daysOfStock(available: number, forecast30: number): number | null {
  if (forecast30 <= 0) return null;
  return Math.max(0, Math.floor((available * 30) / forecast30));
}

/** "Besok", "2 hari lagi", "Hari ini" */
export function runOutLabel(days: number | null): string {
  if (days === null) return "Belum bisa dihitung";
  if (days <= 0) return "Hari ini";
  if (days === 1) return "Besok";
  return `${days} hari lagi`;
}

/** Panjang isi batang stok. Garis batas aman ada di dua pertiga lebar. */
export function stockLevel(stock: number, safetyStock: number): number {
  if (safetyStock <= 0) return stock > 0 ? 1 : 0;
  return Math.min(1, Math.max(0, stock / (safetyStock * 1.5)));
}

/** Obat masuk daftar saran kalau stoknya habis dalam waktu ini. */
export const SUGGEST_WITHIN_DAYS = 21;
/** Bagian dari batas aman yang ikut dipesan sebagai cadangan. */
const RESERVE_SHARE = 0.6;

/**
 * Saran pesan: perkiraan 30 hari ditambah cadangan dari batas aman, dikurangi stok,
 * kiriman yang sedang jalan, dan draf. Dibulatkan ke kelipatan yang lazim dipesan.
 */
export function suggestedOrder(input: {
  stock: number;
  safetyStock: number;
  forecast30: number;
  incoming: number;
  inDraft: number;
}): number {
  const need =
    input.forecast30 +
    input.safetyStock * RESERVE_SHARE -
    input.stock -
    input.incoming -
    input.inDraft;
  if (need <= 0) return 0;
  const step =
    input.forecast30 <= 20 ? 5 : input.forecast30 <= 100 ? 20 : input.forecast30 <= 1000 ? 50 : 100;
  return Math.max(step, Math.round(need / step) * step);
}

export type ExpiryGroup = "kedaluwarsa" | "30" | "90" | "aman";

export function expiryGroup(expiresOn: DayString, todayDay: DayString): ExpiryGroup {
  const days = daysBetween(todayDay, expiresOn);
  if (days < 0) return "kedaluwarsa";
  if (days < 30) return "30";
  if (days <= 90) return "90";
  return "aman";
}

export interface BatchLike {
  id: string;
  quantity: number;
  expiresOn: DayString;
}

/** Batch yang boleh dipakai, dari yang paling cepat kedaluwarsa. */
export function usableBatches<T extends BatchLike>(batches: T[], todayDay: DayString): T[] {
  return batches
    .filter((b) => b.quantity > 0 && daysBetween(todayDay, b.expiresOn) >= 0)
    .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn));
}

export class StockError extends Error {
  constructor(
    message: string,
    readonly available: number,
  ) {
    super(message);
  }
}

/**
 * Bagi jumlah keluar ke batch. Batch pilihan dipakai lebih dulu, sisanya diambil
 * dari yang paling cepat kedaluwarsa. Melempar StockError kalau stok tidak cukup.
 */
export function allocateOutgoing<T extends BatchLike>(
  batches: T[],
  quantity: number,
  todayDay: DayString,
  preferredBatchId?: string,
): { batchId: string; quantity: number }[] {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    throw new StockError("Jumlah harus lebih dari 0.", 0);
  }
  const usable = usableBatches(batches, todayDay);
  const available = usable.reduce((sum, b) => sum + b.quantity, 0);
  if (quantity > available) throw new StockError(`Tersisa ${available}.`, available);

  const ordered = [
    ...usable.filter((b) => b.id === preferredBatchId),
    ...usable.filter((b) => b.id !== preferredBatchId),
  ];
  const result: { batchId: string; quantity: number }[] = [];
  let left = quantity;
  for (const batch of ordered) {
    if (left === 0) break;
    const take = Math.min(batch.quantity, left);
    result.push({ batchId: batch.id, quantity: take });
    left -= take;
  }
  return result;
}
