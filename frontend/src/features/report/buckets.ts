import type { DayString } from "@/domain/dates";
import { today } from "@/domain/dates";
import { bucketDays } from "@/features/demand/series";

/** Jumlahkan angka harian ke batang yang sesuai dengan panjang periodenya. */
export function sumBuckets<T extends { day: DayString }>(
  from: DayString,
  to: DayString,
  daily: T[],
  values: Record<string, (point: T) => number>,
) {
  const { size, buckets } = bucketDays(from, to);
  const now = today();
  return {
    size,
    hasNow: from <= now && to >= now,
    buckets: buckets.map((bucket) => {
      const inside = daily.filter((p) => p.day >= bucket.from && p.day <= bucket.to);
      return {
        ...bucket,
        kind: (bucket.from <= now && bucket.to >= now ? "now" : "past") as "now" | "past",
        totals: Object.fromEntries(
          Object.entries(values).map(([name, read]) => [
            name,
            inside.reduce((sum, p) => sum + read(p), 0),
          ]),
        ) as Record<string, number>,
      };
    }),
  };
}

export const perText = { hari: "per tanggal", minggu: "per minggu", bulan: "per bulan" };
export const nowText = { hari: "Hari ini", minggu: "Minggu ini", bulan: "Bulan ini" };

/** "naik 6% dari periode yang sama bulan lalu" */
export function changeText(change: number | null, period: string): string {
  if (change === null) return `belum ada pembanding ${period}`;
  if (change === 0) return `sama dengan ${period}`;
  return `${change > 0 ? "naik" : "turun"} ${Math.abs(change)}% dari ${period}`;
}
