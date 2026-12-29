import { SampleBadge } from "./sample-badge";
import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowLeft, ChevronRight, CircleAlert, RotateCw } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { toneStyle, type Tone } from "./badge";
import { Button } from "./button";

/**
 * Judul halaman. Halaman rincian punya `back`: di layar lebar jadi tautan di atas judul,
 * di HP jadi bilah atas dengan panah.
 */
export function PageHead({
  title,
  subtitle,
  actions,
  back,
  barTitle = "Kembali",
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  back?: LinkProps;
  /** Tulisan di bilah atas HP, misalnya "Detail PO". */
  barTitle?: string;
}) {
  return (
    <>
      {back ? (
        <div className="sticky top-0 z-20 -mx-4 -mt-4 mb-4 flex h-15 items-center gap-1 border-b border-line bg-surface px-2 md:hidden">
          <Link
            {...back}
            aria-label="Kembali"
            className="flex size-11 shrink-0 items-center justify-center rounded-md active:bg-subtle"
          >
            <ArrowLeft className="size-5" aria-hidden />
          </Link>
          <p aria-hidden className="type-h3 min-w-0 flex-1 truncate">
            {barTitle}
          </p>
          <SampleBadge />
        </div>
      ) : null}
      <header className="mb-5 max-md:mb-4">
        {back ? (
          <Link
            {...back}
            className="type-small mb-2 -ml-2 inline-flex h-9 items-center gap-2 rounded-md px-2 font-semibold text-link hover:bg-subtle max-md:hidden"
          >
            <ArrowLeft className="size-[18px]" aria-hidden />
            Kembali
          </Link>
        ) : null}
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 max-md:w-full">
            <h1 className="type-h1 max-md:text-[24px] max-md:leading-8">{title}</h1>
            {subtitle ? <p className="type-body mt-1 text-muted">{subtitle}</p> : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap items-center gap-2.5 max-md:w-full max-md:[&>*]:flex-1">
              {actions}
            </div>
          ) : null}
        </div>
      </header>
    </>
  );
}

/** Tombol simpan di akhir formulir. Di HP menempel di bawah layar. */
export function FormActions({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2.5 max-md:fixed max-md:inset-x-0 max-md:bottom-[var(--bottom-nav,0px)] max-md:z-20 max-md:border-t max-md:border-line max-md:bg-surface max-md:px-4 max-md:pt-3 max-md:pb-[max(12px,calc(env(safe-area-inset-bottom)-var(--bottom-nav,0px)))] max-md:[&>a]:flex-1 max-md:[&>button]:flex-1">
        {note ? (
          <p className="type-label text-muted max-md:order-first max-md:w-full md:order-last">
            {note}
          </p>
        ) : null}
        {children}
      </div>
      <div aria-hidden className="h-20 md:hidden" />
    </>
  );
}

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("min-w-0 rounded-lg border border-line bg-surface", className)}
      {...props}
    />
  );
}

export function CardHead({
  title,
  description,
  end,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  end?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-5 max-md:px-4 max-md:pt-4",
        className,
      )}
    >
      <div className="min-w-0">
        <h2 className="type-h3">{title}</h2>
        {description ? <p className="type-label mt-0.5 text-muted">{description}</p> : null}
      </div>
      {end ? <div className="flex items-center gap-3">{end}</div> : null}
    </div>
  );
}

export const cardBody = "px-5 pb-5 pt-4 max-md:px-4 max-md:pb-4";
export const textLink =
  "type-small rounded-xs font-semibold text-link underline-offset-4 hover:underline";

export interface Stat {
  label: string;
  value: ReactNode;
  note?: ReactNode;
  tone?: "danger" | "warning";
  link?: LinkProps;
}

/** Beberapa angka utama dalam satu kartu. */
export function Stats({ items }: { items: Stat[] }) {
  return (
    <Card
      className={cn(
        "grid overflow-hidden max-md:grid-cols-2",
        items.length === 3
          ? "md:grid-cols-3"
          : items.length === 2
            ? "md:grid-cols-2"
            : "md:grid-cols-4",
      )}
    >
      {items.map((item, index) => {
        const content = (
          <>
            <span className="type-label flex items-start justify-between gap-2 text-muted">
              {item.label}
              {item.link ? <ChevronRight className="size-4 shrink-0 text-fg" aria-hidden /> : null}
            </span>
            <span className="type-number tabular mt-0.5 block max-md:text-[22px] max-md:leading-7">
              {item.value}
            </span>
            {item.note ? (
              <span
                className={cn(
                  "type-label mt-0.5 block",
                  item.tone === "danger"
                    ? "text-fg-danger"
                    : item.tone === "warning"
                      ? "text-fg-warning"
                      : "text-muted",
                )}
              >
                {item.note}
              </span>
            ) : null}
          </>
        );
        const style = cn(
          "block border-line p-5 max-md:p-4",
          index > 0 && "md:border-l",
          index % 2 === 1 && "max-md:border-l",
          index > 1 && "max-md:border-t",
          items.length % 2 === 1 && index === items.length - 1 && "max-md:col-span-2",
        );
        return item.link ? (
          <Link
            key={item.label}
            {...item.link}
            className={cn(style, "hover:bg-subtle focus-visible:-outline-offset-2")}
          >
            {content}
          </Link>
        ) : (
          <div key={item.label} className={style}>
            {content}
          </div>
        );
      })}
    </Card>
  );
}

const iconBox: Record<Tone, string> = {
  neutral: "bg-surface text-fg",
  danger: "bg-danger text-on-danger",
  warning: "bg-surface text-fg-warning",
  success: "bg-surface text-fg-success",
  info: "bg-surface text-fg-info",
  brand: "bg-accent text-on-accent",
};

export function Banner({
  tone = "info",
  icon,
  title,
  children,
  action,
  className,
}: {
  tone?: Tone;
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-4 rounded-lg p-4 max-md:flex-wrap max-md:gap-3",
        toneStyle[tone],
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-md [&_svg]:size-5",
          iconBox[tone],
        )}
      >
        {icon ?? <CircleAlert />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="type-small font-semibold">{title}</p>
        {children ? <div className="type-label">{children}</div> : null}
      </div>
      {action ? (
        <div className="flex gap-2.5 max-md:w-full max-md:[&>*]:flex-1">{action}</div>
      ) : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
  page,
  className,
}: {
  icon: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  /** Isi seluruh halaman, jadi judulnya judul halaman. */
  page?: boolean;
  className?: string;
}) {
  const Title = page ? "h1" : "h2";
  return (
    <div className={cn("flex flex-col items-center px-6 py-14 text-center", className)}>
      <span
        aria-hidden
        className="mb-4 flex size-16 items-center justify-center rounded-lg bg-brand-soft text-on-brand-soft [&_svg]:size-7"
      >
        {icon}
      </span>
      <Title className="type-h3">{title}</Title>
      {children ? <p className="type-small mt-1 max-w-[44ch] text-muted">{children}</p> : null}
      {action ? <div className="mt-5 flex flex-wrap justify-center gap-2.5">{action}</div> : null}
    </div>
  );
}

export function LoadError({
  error,
  onRetry,
  className,
}: {
  error: Error;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <Card className={className} role="alert">
      <EmptyState
        icon={<CircleAlert />}
        title="Data belum bisa dimuat"
        action={
          <Button icon={<RotateCw />} onClick={onRetry}>
            Coba lagi
          </Button>
        }
      >
        {error.message}
      </EmptyState>
    </Card>
  );
}

export const Skeleton = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn("block animate-pulse rounded-sm bg-track", className)} />
);

/** Kerangka halaman selama data dimuat, bentuknya mendekati isi aslinya. */
export function PageSkeleton({ rows = 6, stats = false }: { rows?: number; stats?: boolean }) {
  return (
    <div role="status" aria-label="Memuat data">
      <Skeleton className="h-10 w-64 max-w-full rounded-md" />
      <Skeleton className="mt-2 mb-6 h-5 w-80 max-w-full" />
      {stats ? <Skeleton className="mb-5 h-28 rounded-lg" /> : null}
      <Card className="p-5">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-6 py-3.5">
            <span className="flex-1">
              <Skeleton className="h-4 w-48 max-w-[60%]" />
              <Skeleton className="mt-2 h-3 w-24" />
            </span>
            <Skeleton className="h-6 w-20" />
          </div>
        ))}
      </Card>
    </div>
  );
}

/** Dua kolom: isi utama dan panel samping. */
export const WithAside = ({ main, aside }: { main: ReactNode; aside: ReactNode }) => (
  <div className="grid items-start gap-5 max-md:gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
    <div className="grid min-w-0 gap-5 max-md:gap-4">{main}</div>
    <div className="grid min-w-0 gap-5 max-md:gap-4 md:max-xl:grid-cols-2">{aside}</div>
  </div>
);

export const Stack = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={cn("grid min-w-0 gap-5 max-md:gap-4 [&>*]:min-w-0", className)} {...props} />
);

export function DataRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="type-small flex items-start justify-between gap-4 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-right font-semibold break-words">{children}</dd>
    </div>
  );
}
