import * as Dialog from "@radix-ui/react-dialog";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ClipboardList, Clock, Pill, Search, Truck, X } from "lucide-react";
import { useDeferredValue, useEffect, useId, useState, type ReactNode } from "react";
import { searchQuery } from "@/api/queries";
import { canOpen } from "@/domain/roles";
import { cn } from "@/lib/cn";
import { PoBadge, StockBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useUser } from "./use-user";

interface Entry {
  key: string;
  group: string;
  title: string;
  detail: string;
  to: string;
  icon: ReactNode;
  end?: ReactNode;
}
type Recent = Pick<Entry, "title" | "detail" | "to">;

const recentKey = (userId: string) => `pimis:dicari:${userId}`;
function readRecent(userId: string): Recent[] {
  try {
    return JSON.parse(localStorage.getItem(recentKey(userId)) ?? "[]") as Recent[];
  } catch {
    return [];
  }
}

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        onOpenChange(!open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onOpenChange]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed top-[10vh] left-1/2 z-50 flex max-h-[76vh] w-[calc(100vw-32px)] max-w-[640px] -translate-x-1/2 flex-col overflow-hidden rounded-lg bg-surface shadow-modal outline-none max-md:inset-0 max-md:top-0 max-md:left-0 max-md:max-h-none max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:rounded-none"
        >
          <Dialog.Title className="sr-only">Cari</Dialog.Title>
          <SearchPanel close={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SearchPanel({ close }: { close: () => void }) {
  const user = useUser();
  const navigate = useNavigate();
  const listId = useId();
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const q = useDeferredValue(text.trim());
  const searching = q.length >= 2;
  const result = useQuery({ ...searchQuery(q), enabled: searching });
  const [recent] = useState(() => readRecent(user.id));

  const entries: Entry[] = [];
  if (!searching) {
    for (const item of recent) {
      entries.push({ ...item, key: item.to, group: "Terakhir dicari", icon: <Clock /> });
    }
  } else if (result.data) {
    for (const m of result.data.medicines) {
      entries.push({
        key: m.id,
        group: "Obat",
        title: m.name,
        detail: m.sku,
        to: `/inventori/${m.id}`,
        icon: <Pill />,
        end: <StockBadge status={m.status} />,
      });
    }
    for (const o of result.data.orders) {
      entries.push({
        key: o.id,
        group: "Purchase order",
        title: o.number,
        detail: o.matched ? `${o.supplierName}, berisi ${o.matched}` : o.supplierName,
        to: `/purchase-order/${o.id}`,
        icon: <ClipboardList />,
        end: <PoBadge status={o.status} />,
      });
    }
    for (const s of result.data.suppliers) {
      entries.push({
        key: s.id,
        group: "Supplier",
        title: s.name,
        detail: s.matched ? `Memasok ${s.matched}` : "Supplier",
        to: `/supplier/${s.id}`,
        icon: <Truck />,
      });
    }
  }
  const nothing = searching && result.isSuccess && !result.isFetching && entries.length === 0;

  const go = (entry: Recent) => {
    const saved: Recent = { title: entry.title, detail: entry.detail, to: entry.to };
    const next = [saved, ...recent.filter((r) => r.to !== entry.to)].slice(0, 5);
    try {
      localStorage.setItem(recentKey(user.id), JSON.stringify(next));
    } catch {
      // Riwayat pencarian tidak penting, lanjut saja.
    }
    close();
    void navigate({ to: entry.to });
  };
  const move = (next: number) => {
    const index = Math.min(Math.max(0, next), entries.length - 1);
    setActive(index);
    document.getElementById(`${listId}-${index}`)?.scrollIntoView({ block: "nearest" });
  };

  return (
    <>
      <div className="relative flex shrink-0 items-center border-b border-line">
        <Search aria-hidden className="absolute left-5 size-5 text-muted" />
        <input
          autoFocus
          role="combobox"
          aria-expanded={entries.length > 0}
          aria-controls={listId}
          aria-label="Cari obat, SKU, supplier, atau nomor PO"
          aria-activedescendant={entries[active] ? `${listId}-${active}` : undefined}
          placeholder="Obat, SKU, supplier, atau nomor PO"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              move(active + 1);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              move(active - 1);
            } else if (event.key === "Enter" && entries[active]) {
              event.preventDefault();
              go(entries[active]);
            }
          }}
          className="h-15 min-w-0 flex-1 bg-transparent pl-13 text-[16px] outline-none"
        />
        <Dialog.Close
          aria-label="Tutup pencarian"
          className="mr-2 flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-subtle hover:text-fg"
        >
          <X className="size-5" />
        </Dialog.Close>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
        <ul id={listId} role="listbox" aria-label="Hasil pencarian">
          {entries.map((entry, index) => (
            <li key={entry.group + entry.key} role="presentation">
              {entry.group !== entries[index - 1]?.group ? (
                <p className="type-label px-3 pt-3 pb-1.5 text-muted" role="presentation">
                  {entry.group}
                </p>
              ) : null}
              <div
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                onClick={() => go(entry)}
                onPointerMove={() => index !== active && setActive(index)}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-3 rounded-md px-3 [&_svg]:size-5 [&_svg]:shrink-0",
                  index === active && "bg-subtle",
                )}
              >
                {entry.icon}
                <span className="min-w-0 flex-1">
                  <span className="type-small block truncate font-semibold">{entry.title}</span>
                  <span className="type-label block truncate text-muted">{entry.detail}</span>
                </span>
                {entry.end}
              </div>
            </li>
          ))}
        </ul>
        {!searching && entries.length === 0 ? (
          <p className="type-small px-3 py-8 text-center text-muted">
            Ketik nama obat, SKU, supplier, atau nomor PO.
          </p>
        ) : null}
        {result.isError && searching ? (
          <p role="alert" className="type-small px-3 py-8 text-center text-fg-danger">
            {result.error.message}
          </p>
        ) : null}
        {nothing ? (
          <div role="status" className="px-3 py-8 text-center">
            <p className="type-h3">Tidak ada hasil untuk &quot;{q}&quot;</p>
            <p className="type-small mt-1 text-muted">
              Coba nama yang lebih pendek, atau cari dengan SKU.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2.5">
              {result.data?.hint ? (
                <Button onClick={() => setText(result.data.hint!.split(" ")[0]!)}>
                  Coba &quot;{result.data.hint.split(" ")[0]}&quot;
                </Button>
              ) : null}
              {canOpen(user.role, "ubah-obat") ? (
                <Button
                  variant="quiet"
                  onClick={() => {
                    close();
                    void navigate({ to: "/inventori/tambah", search: { nama: q } });
                  }}
                >
                  Tambah obat baru
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </div>
      <p className="type-label shrink-0 border-t border-line px-5 py-3 text-muted max-md:hidden">
        Ctrl K untuk membuka, Esc untuk menutup
      </p>
    </>
  );
}
