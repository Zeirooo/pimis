import type { ReactNode } from "react";
import { poStatusLabel, type PoStatus } from "@/domain/purchase-order";
import { statusLabel, type StockStatus } from "@/domain/stock";
import { cn } from "@/lib/cn";

export type Tone = "neutral" | "danger" | "warning" | "success" | "info" | "brand";

export const toneStyle: Record<Tone, string> = {
  neutral: "bg-subtle text-fg",
  danger: "bg-danger-soft text-fg-danger",
  warning: "bg-warning-soft text-fg-warning",
  success: "bg-success-soft text-fg-success",
  info: "bg-info-soft text-fg-info",
  brand: "bg-brand-soft text-on-brand-soft",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "type-label inline-flex h-[26px] shrink-0 items-center rounded-sm px-2 font-semibold whitespace-nowrap",
        toneStyle[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const stockTone: Record<StockStatus, Tone> = {
  kritis: "danger",
  menipis: "warning",
  aman: "success",
};
export const StockBadge = ({ status }: { status: StockStatus }) => (
  <Badge tone={stockTone[status]}>{statusLabel[status]}</Badge>
);

const poTone: Record<PoStatus, Tone> = {
  "draf-sistem": "neutral",
  "draf-manual": "neutral",
  disetujui: "info",
  terkirim: "info",
  "menunggu-susulan": "warning",
  ditolak: "danger",
  selesai: "success",
};
export const PoBadge = ({ status }: { status: PoStatus }) => (
  <Badge tone={poTone[status]}>{poStatusLabel[status]}</Badge>
);

export const ActiveBadge = ({ active }: { active: boolean }) => (
  <Badge tone={active ? "success" : "neutral"}>{active ? "Aktif" : "Nonaktif"}</Badge>
);
