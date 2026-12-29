import { Link } from "@tanstack/react-router";
import { formatNumber } from "@/domain/format";
import { statusLabel, type StockStatus } from "@/domain/stock";
import { cn } from "@/lib/cn";

const order: StockStatus[] = ["aman", "menipis", "kritis"];
const stroke: Record<StockStatus, string> = {
  aman: "var(--chart-safe)",
  menipis: "var(--chart-low)",
  kritis: "var(--chart-critical)",
};
const dot: Record<StockStatus, string> = {
  aman: "bg-chart-safe",
  menipis: "bg-chart-low",
  kritis: "bg-chart-critical",
};

export function StockDonut({ counts }: { counts: Record<StockStatus, number> }) {
  const total = order.reduce((sum, key) => sum + counts[key], 0);
  const radius = 56;
  const around = 2 * Math.PI * radius;
  const parts = order.filter((key) => counts[key] > 0);
  const gap = parts.length > 1 ? 3 : 0;
  let offset = 0;
  return (
    <div className="flex items-center gap-6 max-xl:flex-wrap">
      <div className="relative size-[148px] shrink-0">
        <svg viewBox="0 0 148 148" aria-hidden className="size-full -rotate-90">
          {total === 0 ? (
            <circle cx="74" cy="74" r={radius} fill="none" stroke="var(--track)" strokeWidth="18" />
          ) : null}
          {parts.map((key) => {
            const length = (counts[key] / total) * around;
            const start = offset;
            offset += length;
            return (
              <circle
                key={key}
                cx="74"
                cy="74"
                r={radius}
                fill="none"
                stroke={stroke[key]}
                strokeWidth="18"
                strokeDasharray={`${Math.max(1, length - gap)} ${around}`}
                strokeDashoffset={-start}
              />
            );
          })}
        </svg>
        <p className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="type-number tabular leading-8">{formatNumber(total)}</span>
          <span className="type-label text-muted">jenis obat</span>
        </p>
      </div>
      <ul className="min-w-28 flex-1">
        {order.map((key) => (
          <li key={key}>
            <Link
              to="/inventori"
              search={{ status: key }}
              className="type-small flex min-h-9 items-center gap-2.5 rounded-sm hover:underline max-md:min-h-11"
            >
              <span aria-hidden className={cn("size-2.5 rounded-full", dot[key])} />
              <span className="flex-1">{statusLabel[key]}</span>
              <span className="tabular font-semibold">{formatNumber(counts[key])}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
