import type { ReactNode } from "react";
import { formatNumber } from "@/domain/format";
import { cn } from "@/lib/cn";

export interface Bar {
  id: string;
  /** Baris pertama di bawah batang, "29 Des". */
  label: string;
  /** Baris kedua, "Sel". */
  sub?: string;
  /** Label pendek untuk HP, "29". */
  short?: string;
  value: number;
  kind: "past" | "now" | "predicted";
  /** Batang garis putus-putus di belakang, untuk membandingkan prediksi dengan kenyataan. */
  ghost?: number;
  /** Kalimat lengkap untuk pembaca layar. */
  aria: string;
}

/** Batas atas sumbu yang enak dibaca, dengan paling banyak lima garis. */
export function niceScale(max: number): { top: number; ticks: number[] } {
  if (max <= 0) return { top: 4, ticks: [0, 4] };
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough)!);
  const count = Math.floor(max / step);
  const ticks = Array.from({ length: count + 1 }, (_, i) => i * step);
  // Batang tertinggi boleh melewati garis terakhir sedikit, seperti di desain.
  return { top: Math.max(max, count * step), ticks };
}

const fill: Record<Bar["kind"], string> = {
  past: "bg-(--bar-past) group-hover:bg-chart-sage group-aria-pressed:bg-brand",
  now: "bg-chart-now",
  predicted: "border border-dashed border-line-input bg-subtle group-hover:bg-track",
};

export function BarChart({
  label,
  bars,
  tone = "light",
  format = formatNumber,
  onSelect,
  selected,
  ghostRows,
  className,
}: {
  label: string;
  bars: Bar[];
  /** Laporan memakai batang lebih gelap karena tidak ada batang prediksi. */
  tone?: "light" | "sage";
  format?: (value: number) => string;
  onSelect?: (id: string) => void;
  selected?: string | null;
  /** Nama dua baris angka di bawah batang: nilai lalu pembandingnya. */
  ghostRows?: [string, string];
  className?: string;
}) {
  const { top, ticks } = niceScale(Math.max(...bars.flatMap((b) => [b.value, b.ghost ?? 0]), 0));
  const dense = bars.length > 16;
  const height = (value: number) => `${(value / top) * 100}%`;

  return (
    <div
      role="group"
      aria-label={label}
      // Bisa digeser di HP, jadi harus bisa dicapai lewat keyboard juga.
      tabIndex={dense && !onSelect ? 0 : undefined}
      style={{ "--bar-past": tone === "sage" ? "var(--chart-sage)" : "var(--chart-past)" } as never}
      className={cn("no-scrollbar relative overflow-x-auto pt-6", className)}
    >
      <div className={cn("flex gap-3 max-md:gap-0", dense && "max-md:min-w-[960px] max-md:gap-3")}>
        <div
          aria-hidden
          className={cn(
            "relative h-60 shrink-0 max-md:h-40",
            ghostRows ? "w-12" : "w-8",
            !dense && "max-md:hidden",
          )}
        >
          {ticks.map((tick) => (
            <span
              key={tick}
              style={{ bottom: height(tick) }}
              className="type-label tabular absolute left-0 translate-y-1/2 text-muted"
            >
              {format(tick)}
            </span>
          ))}
          {ghostRows ? (
            <span className="type-label absolute top-full left-0 mt-[52px] grid text-[12px] leading-5 max-md:hidden">
              <span className="font-semibold">{ghostRows[0]}</span>
              <span className="text-muted">{ghostRows[1]}</span>
            </span>
          ) : null}
        </div>
        <div className="relative min-w-0 flex-1">
          <div aria-hidden className="absolute inset-x-0 top-0 h-60 max-md:h-40">
            {ticks.map((tick) => (
              <span
                key={tick}
                style={{ bottom: height(tick) }}
                className={cn(
                  "absolute inset-x-0 border-t",
                  tick === 0 ? "border-line-input" : "border-dashed border-line",
                )}
              />
            ))}
          </div>
          <ul className={cn("relative flex", dense ? "gap-1" : "gap-2 max-md:-mx-2 max-md:gap-0")}>
            {bars.map((bar) => {
              const content = (
                <>
                  <span className="relative flex h-60 w-full items-end justify-center max-md:h-40">
                    {bar.ghost !== undefined ? (
                      <span
                        style={{ height: height(bar.ghost) }}
                        className="absolute bottom-0 w-[82%] rounded-t-xs border border-b-0 border-dashed border-line-input bg-subtle"
                      />
                    ) : null}
                    <span
                      style={{ height: height(bar.value) }}
                      className={cn(
                        "relative transition-colors duration-150",
                        bar.ghost !== undefined
                          ? "w-[44%] rounded-t-xs"
                          : dense
                            ? "w-[72%] rounded-t-xs"
                            : "w-[82%] max-w-12 rounded-t-sm",
                        bar.kind === "predicted" && "border-b-0",
                        fill[bar.kind],
                      )}
                    >
                      {bar.ghost === undefined ? (
                        <span
                          className={cn(
                            "type-label tabular absolute bottom-full left-1/2 mb-1 -translate-x-1/2 text-muted",
                            dense && "text-[12px]",
                            bar.kind === "now" && "font-bold text-fg",
                          )}
                        >
                          {format(bar.value)}
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "type-label mt-2 block w-full text-center whitespace-nowrap text-muted",
                      dense && "text-[12px]",
                      bar.kind === "now" && "font-bold text-fg",
                    )}
                  >
                    <span className={cn(bar.short && "max-md:hidden")}>{bar.label}</span>
                    {bar.short ? <span className="md:hidden">{bar.short}</span> : null}
                    {bar.sub ? (
                      <span
                        className={cn("block font-normal text-muted", !dense && "max-md:hidden")}
                      >
                        {bar.sub}
                      </span>
                    ) : null}
                  </span>
                  {ghostRows && bar.ghost !== undefined ? (
                    <span className="tabular mt-1 grid text-center text-[12px] leading-5">
                      <span className="font-semibold">{format(bar.value)}</span>
                      <span className="text-muted">{format(bar.ghost)}</span>
                    </span>
                  ) : null}
                </>
              );
              const style = "group flex w-full min-w-0 flex-col items-center";
              return (
                <li key={bar.id} className="min-w-0 flex-1">
                  {onSelect ? (
                    <button
                      type="button"
                      aria-pressed={selected === bar.id}
                      onClick={() => onSelect(bar.id)}
                      className={cn(style, "rounded-sm")}
                    >
                      <span className="sr-only">{bar.aria}</span>
                      <span aria-hidden className="contents">
                        {content}
                      </span>
                    </button>
                  ) : (
                    <div className={style}>
                      <span className="sr-only">{bar.aria}</span>
                      <span aria-hidden className="contents">
                        {content}
                      </span>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

const swatch = {
  past: "bg-chart-past",
  sage: "bg-chart-sage",
  now: "bg-chart-now",
  predicted: "border border-dashed border-line-input bg-subtle",
};

export const Legend = ({ items }: { items: { kind: keyof typeof swatch; label: ReactNode }[] }) => (
  <ul className="type-label flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
    {items.map((item) => (
      <li key={item.kind} className="flex items-center gap-1.5">
        <span aria-hidden className={cn("size-2.5 rounded-full", swatch[item.kind])} />
        {item.label}
      </li>
    ))}
  </ul>
);

export const ChartFoot = ({ children }: { children: ReactNode }) => (
  <div className="type-label mt-4 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-line pt-4 text-muted">
    {children}
  </div>
);
