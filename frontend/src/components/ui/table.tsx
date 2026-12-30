import { Link, type LinkProps } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ChevronRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { formatNumber } from "@/domain/format";
import { cn } from "@/lib/cn";
import { Button } from "./button";

/**
 * Tabel untuk layar lebar. Di HP setiap halaman menampilkan daftar baris sendiri lewat `List`,
 * karena kolom yang diperkecil tidak terbaca.
 */
export function Table({ label, className, ...props }: ComponentProps<"table"> & { label: string }) {
  return (
    <div className="overflow-x-auto max-md:hidden">
      <table
        aria-label={label}
        className={cn("w-full border-collapse text-left", className)}
        {...props}
      />
    </div>
  );
}

export function THead({ children }: { children: ReactNode }) {
  return (
    <thead className="bg-subtle">
      <tr>{children}</tr>
    </thead>
  );
}

const cell = "px-2.5 first:pl-5 last:pr-5";

export function Th({
  end,
  sort,
  onSort,
  className,
  children,
  ...props
}: ComponentProps<"th"> & {
  end?: boolean;
  /** Arah urut kalau kolom ini yang sedang dipakai. */
  sort?: "asc" | "desc" | null;
  onSort?: () => void;
}) {
  return (
    <th
      scope="col"
      aria-sort={sort === "asc" ? "ascending" : sort === "desc" ? "descending" : undefined}
      className={cn(
        "type-label h-11 font-normal whitespace-nowrap text-muted",
        cell,
        end && "text-right",
        className,
      )}
      {...props}
    >
      {onSort ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            "inline-flex h-9 items-center gap-1.5 rounded-xs hover:text-fg",
            sort && "font-semibold text-fg",
          )}
        >
          {children}
          {sort === "asc" ? <ArrowUp className="size-3.5" aria-hidden /> : null}
          {sort === "desc" ? <ArrowDown className="size-3.5" aria-hidden /> : null}
        </button>
      ) : (
        children
      )}
    </th>
  );
}

/** Baris yang seluruhnya bisa diklik memakai tautan di nama, supaya tetap bisa dibuka di tab baru. */
export const Tr = ({ className, ...props }: ComponentProps<"tr">) => (
  <tr
    className={cn(
      "relative border-t border-line transition-colors duration-100 has-[a[data-row]]:hover:bg-subtle/60 has-[button[data-row]]:hover:bg-subtle/60",
      className,
    )}
    {...props}
  />
);

export const Td = ({
  end,
  strong,
  className,
  ...props
}: ComponentProps<"td"> & { end?: boolean; strong?: boolean }) => (
  <td
    className={cn(
      "type-small h-[60px] py-2",
      cell,
      end && "tabular text-right whitespace-nowrap",
      strong && "font-semibold",
      className,
    )}
    {...props}
  />
);

const cover = "after:absolute after:inset-0 after:content-['']";

export function RowLink({
  title,
  sku,
  ...props
}: LinkProps & { title: ReactNode; sku?: ReactNode }) {
  return (
    <>
      <Link {...props} data-row className={cn("font-semibold", cover)}>
        {title}
      </Link>
      {sku ? <span className="type-sku block text-muted">{sku}</span> : null}
    </>
  );
}

export function RowButton({
  children,
  ...props
}: Omit<ComponentProps<"button">, "type"> & { children: ReactNode }) {
  return (
    <button type="button" data-row className={cn("text-left font-semibold", cover)} {...props}>
      {children}
    </button>
  );
}

export const Chevron = () => (
  <ChevronRight className="ml-auto size-[18px] shrink-0 text-muted" aria-hidden />
);

/** Kolom terakhir yang hanya berisi panah atau tombol. */
export const ThAction = () => (
  <th scope="col" className={cn("h-11 w-px", cell)}>
    <span className="sr-only">Buka</span>
  </th>
);

/** Daftar baris untuk HP. */
export const List = ({ className, ...props }: ComponentProps<"ul">) => (
  <ul className={cn("divide-y divide-line md:hidden", className)} {...props} />
);

export function ListRow({
  title,
  detail,
  end,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  end?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="relative px-4 py-3.5 has-[[data-row]]:active:bg-subtle">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="type-small font-semibold">{title}</div>
          {detail ? <div className="type-label text-muted">{detail}</div> : null}
        </div>
        {end}
      </div>
      {children}
    </li>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  noun,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  noun?: string;
  onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(total / pageSize));
  const from = (page - 1) * pageSize + 1;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 max-md:px-4">
      <p className="type-label text-muted" aria-live="polite">
        {formatNumber(from)}-{formatNumber(Math.min(total, page * pageSize))} dari{" "}
        {formatNumber(total)}
        {noun ? ` ${noun}` : ""}
      </p>
      {last > 1 ? (
        <div className="flex gap-2">
          <Button size="s" disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Sebelumnya
          </Button>
          <Button size="s" disabled={page >= last} onClick={() => onPage(page + 1)}>
            Berikutnya
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** Potong daftar per halaman. Halaman di luar batas dikembalikan ke yang terdekat. */
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const last = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), last);
  return { page: current, items: items.slice((current - 1) * pageSize, current * pageSize) };
}
