import type { DemandPoint, DemandSeries } from "@/api/types";
import type { Bar } from "@/components/charts/bar-chart";
import type { PrintBlock } from "@/components/print/layout";
import {
  eachDay,
  formatDate,
  formatLongDate,
  formatRange,
  formatShortDate,
  formatTime,
  formatWeekday,
} from "@/domain/dates";
import { formatNumber } from "@/domain/format";

export const barKind = { tercatat: "past", "hari-ini": "now", prediksi: "predicted" } as const;
const spoken = {
  tercatat: "tercatat",
  "hari-ini": "sampai sekarang",
  prediksi: "prediksi",
} as const;

export const demandBars = (points: DemandPoint[], unit = "unit"): Bar[] =>
  points.map((p) => ({
    id: p.day,
    label: formatShortDate(p.day),
    sub: formatWeekday(p.day),
    short: String(Number(p.day.slice(8))),
    value: p.quantity,
    kind: barKind[p.kind],
    aria: `${formatLongDate(p.day)}, ${formatNumber(p.quantity)} ${unit}, ${spoken[p.kind]}`,
  }));

export const todayLegend = (series: DemandSeries) =>
  series.lastRecordedAt ? `Hari ini, sampai ${formatTime(series.lastRecordedAt)}` : "Hari ini";

const average = (points: DemandPoint[]) =>
  Math.round(points.reduce((sum, p) => sum + p.quantity, 0) / points.length);

/** Hari ini belum selesai, jadi tidak ikut dirata-rata. */
export function demandAverages(series: DemandSeries) {
  const past = series.points.filter((p) => p.kind === "tercatat");
  const next = series.points.filter((p) => p.kind === "prediksi");
  const span = (points: DemandPoint[]) =>
    `${formatShortDate(points[0]!.day)} sampai ${formatShortDate(points.at(-1)!.day)}`;
  return {
    past: past.length ? { average: average(past), span: span(past) } : null,
    next: next.length ? { average: average(next), span: span(next) } : null,
  };
}

export const demandRange = (series: DemandSeries) =>
  series.points.length ? formatRange(series.points[0]!.day, series.points.at(-1)!.day) : "";

export const demandPrint = (series: DemandSeries, note?: string): PrintBlock => ({
  type: "bars",
  title: "Permintaan harian",
  note: note ?? "Batang putus-putus adalah prediksi.",
  points: series.points.map((p) => ({
    label: formatShortDate(p.day),
    sub: formatWeekday(p.day),
    value: p.quantity,
    kind: barKind[p.kind],
  })),
});

export interface Bucket {
  id: string;
  from: string;
  to: string;
  label: string;
  sub?: string;
  short?: string;
  /** Kalimat tanggal lengkap. */
  long: string;
}

/** Rentang panjang diringkas per minggu atau per bulan supaya batangnya tetap terbaca. */
export function bucketDays(
  from: string,
  to: string,
): { size: "hari" | "minggu" | "bulan"; buckets: Bucket[] } {
  const days = eachDay(from, to);
  if (days.length <= 31) {
    const sameMonth = from.slice(0, 7) === to.slice(0, 7);
    return {
      size: "hari",
      buckets: days.map((day) => ({
        id: day,
        from: day,
        to: day,
        label: sameMonth || days.length > 14 ? String(Number(day.slice(8))) : formatShortDate(day),
        sub: formatWeekday(day),
        short: String(Number(day.slice(8))),
        long: formatLongDate(day),
      })),
    };
  }
  const size = days.length <= 120 ? "minggu" : "bulan";
  const groups = new Map<string, string[]>();
  days.forEach((day, index) => {
    const key = size === "minggu" ? String(Math.floor(index / 7)) : day.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), day]);
  });
  return {
    size,
    buckets: [...groups.values()].map((group) => {
      const first = group[0]!;
      const last = group.at(-1)!;
      return {
        id: first,
        from: first,
        to: last,
        label: size === "minggu" ? formatShortDate(first) : formatDate(first).split(" ")[1]!,
        long: formatRange(first, last),
      };
    }),
  };
}
