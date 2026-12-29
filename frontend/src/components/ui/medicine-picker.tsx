import * as Popover from "@radix-ui/react-popover";
import { Check, ChevronDown, Search } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import type { Medicine } from "@/api/types";
import { formatNumber } from "@/domain/format";
import { cn } from "@/lib/cn";
import { StockBadge } from "./badge";
import { inputStyle } from "./field";

/** Pilih satu obat dengan mengetik nama atau SKU. */
export function MedicinePicker({
  medicines,
  value,
  onChange,
  exclude = [],
  label = "Pilih obat",
  invalid,
  id,
}: {
  medicines: Medicine[];
  value: string;
  onChange: (id: string) => void;
  exclude?: string[];
  label?: string;
  invalid?: boolean;
  id?: string;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const listId = useId();
  const list = useRef<HTMLUListElement>(null);
  const current = medicines.find((m) => m.id === value);

  const options = useMemo(() => {
    const q = text.trim().toLowerCase();
    return medicines
      .filter((m) => m.id === value || !exclude.includes(m.id))
      .filter((m) => !q || `${m.name} ${m.sku}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [medicines, exclude, text, value]);

  const move = (next: number) => {
    const index = Math.min(Math.max(0, next), options.length - 1);
    setActive(index);
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  };
  const choose = (medicine: Medicine) => {
    onChange(medicine.id);
    setOpen(false);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setText("");
        setActive(0);
      }}
    >
      <Popover.Trigger asChild>
        <button
          id={id}
          type="button"
          aria-label={current ? `${label}, ${current.name}` : label}
          aria-invalid={invalid || undefined}
          className={cn(
            inputStyle,
            "relative flex items-center pr-9 text-left",
            !current && "text-muted",
          )}
        >
          <span className="truncate">{current?.name ?? "Pilih obat"}</span>
          <ChevronDown aria-hidden className="absolute right-3 size-[18px] text-muted" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          collisionPadding={16}
          className="anim-pop z-50 flex max-h-[min(360px,var(--radix-popover-content-available-height))] w-[max(var(--radix-popover-trigger-width),320px)] max-w-[calc(100vw-32px)] origin-[var(--radix-popover-content-transform-origin)] flex-col rounded-lg border border-line bg-surface shadow-popover"
        >
          <div className="relative border-b border-line">
            <Search aria-hidden className="absolute top-3.5 left-3.5 size-[18px] text-muted" />
            <input
              autoFocus
              role="combobox"
              aria-expanded
              aria-controls={listId}
              aria-label="Cari obat"
              aria-activedescendant={options[active] ? `${listId}-${active}` : undefined}
              placeholder="Nama atau SKU"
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
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  if (options[active]) choose(options[active]);
                }
              }}
              className="type-small h-[46px] w-full rounded-t-lg bg-transparent pr-3 pl-10 outline-none max-md:text-[16px]"
            />
          </div>
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label="Daftar obat"
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
          >
            {options.map((m, index) => (
              <li
                key={m.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={m.id === value}
                onClick={() => choose(m)}
                onPointerMove={() => index !== active && setActive(index)}
                className={cn(
                  "flex min-h-12 cursor-pointer items-center gap-3 rounded-md px-3 py-1.5",
                  index === active && "bg-subtle",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="type-small block truncate font-semibold">{m.name}</span>
                  <span className="type-label block text-muted">
                    <span className="type-sku">{m.sku}</span>, stok {formatNumber(m.stock)} {m.unit}
                  </span>
                </span>
                {m.id === value ? (
                  <Check className="size-[18px]" aria-hidden />
                ) : m.status !== "aman" ? (
                  <StockBadge status={m.status} />
                ) : null}
              </li>
            ))}
          </ul>
          {options.length === 0 ? (
            <p className="type-small px-4 pb-5 text-center text-muted" role="status">
              Tidak ada obat bernama &quot;{text}&quot;.
            </p>
          ) : null}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
