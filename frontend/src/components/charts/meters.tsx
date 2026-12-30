import type { ReactNode } from "react";
import { formatNumber } from "@/domain/format";
import { stockLevel, type StockStatus } from "@/domain/stock";
import { cn } from "@/lib/cn";

const levelColor: Record<StockStatus, string> = {
  kritis: "bg-chart-critical",
  menipis: "bg-chart-low",
  aman: "bg-chart-safe",
};

/** Stok dan batas amannya. Garis hitam menandai batas aman. */
export function StockCell({
  stock,
  safetyStock,
  unit,
  status,
}: {
  stock: number;
  safetyStock: number;
  unit: string;
  status: StockStatus;
}) {
  return (
    <div className="w-36">
      <p className="type-label tabular font-semibold whitespace-nowrap">
        {formatNumber(stock)} {unit}, batas {formatNumber(safetyStock)}
      </p>
      <div aria-hidden className="relative mt-1.5 h-2 w-30 rounded-full bg-track">
        <div
          style={{ width: `${stockLevel(stock, safetyStock) * 100}%` }}
          className={cn("h-full rounded-full", levelColor[status])}
        />
        <span className="absolute -top-0.5 left-2/3 h-3 w-0.5 -translate-x-1/2 rounded-full bg-fg" />
      </div>
    </div>
  );
}

/** Batang mendatar untuk membandingkan beberapa nama. */
export function HBars({
  rows,
  format = formatNumber,
}: {
  rows: { name: string; value: number; end?: ReactNode }[];
  format?: (value: number) => string;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="grid gap-1">
      {rows.map((row) => (
        <li
          key={row.name}
          className="type-small relative grid min-h-9 grid-cols-[minmax(0,170px)_minmax(40px,1fr)_auto] items-center gap-4 max-md:min-h-11 max-md:grid-cols-[minmax(0,1fr)_minmax(40px,1fr)_auto] max-md:gap-3"
        >
          <span className="truncate">{row.name}</span>
          <span aria-hidden className="h-2.5 rounded-xs bg-subtle">
            <span
              style={{ width: `${(row.value / max) * 100}%` }}
              className="block h-full rounded-xs bg-chart-now"
            />
          </span>
          <span className="tabular flex min-w-12 items-center justify-end gap-2 font-semibold">
            {format(row.value)}
            {row.end}
          </span>
        </li>
      ))}
    </ul>
  );
}
