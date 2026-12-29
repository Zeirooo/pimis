import * as Popover from "@radix-ui/react-popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import {
  eachDay,
  formatDate,
  formatMonth,
  formatRange,
  shiftDay,
  today,
  type DayString,
} from "@/domain/dates";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "./button";

export interface Period {
  from: DayString;
  to: DayString;
}

const monthStart = (day: DayString) => `${day.slice(0, 7)}-01`;
const addMonth = (day: DayString, amount: number): DayString => {
  const date = new Date(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1 + amount, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-01`;
};
const monthEnd = (day: DayString) => shiftDay(addMonth(day, 1), -1);

export const thisMonth = (): Period => ({ from: monthStart(today()), to: today() });

const presets = (): { label: string; period: Period }[] => {
  const now = today();
  const last = addMonth(now, -1);
  return [
    { label: "7 hari terakhir", period: { from: shiftDay(now, -6), to: now } },
    { label: "Bulan ini", period: thisMonth() },
    { label: "Bulan lalu", period: { from: last, to: monthEnd(last) } },
    { label: "Tahun ini", period: { from: `${now.slice(0, 4)}-01-01`, to: now } },
  ];
};

const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

export function PeriodPicker({
  value,
  onChange,
  className,
}: {
  value: Period;
  onChange: (period: Period) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<{ from: DayString; to: DayString | null }>(value);
  const [month, setMonth] = useState(monthStart(value.to));
  const now = today();

  const days = eachDay(month, monthEnd(month));
  const lead =
    (new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1, 1).getDay() + 6) % 7;

  const pick = (day: DayString) =>
    setDraft(
      draft.to || day < draft.from ? { from: day, to: null } : { from: draft.from, to: day },
    );

  const apply = (period: Period) => {
    onChange(period);
    setOpen(false);
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setDraft(value);
        setMonth(monthStart(value.to));
      }}
    >
      <Popover.Trigger asChild>
        <Button
          icon={<CalendarDays />}
          className={className}
          aria-label={`Periode, ${formatRange(value.from, value.to)}`}
        >
          {formatRange(value.from, value.to)}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={16}
          aria-label="Pilih periode"
          className="anim-pop z-50 flex max-h-[var(--radix-popover-content-available-height)] origin-[var(--radix-popover-content-transform-origin)] overflow-y-auto rounded-lg border border-line bg-surface shadow-popover max-md:w-[calc(100vw-32px)] max-md:flex-col"
        >
          <div className="grid content-start gap-1 border-line p-3 max-md:grid-cols-2 max-md:border-b md:w-40 md:border-r">
            {presets().map(({ label, period }) => (
              <button
                key={label}
                type="button"
                onClick={() => apply(period)}
                aria-pressed={period.from === value.from && period.to === value.to}
                className="type-small h-10 rounded-md px-3 text-left hover:bg-subtle aria-pressed:bg-brand-soft aria-pressed:font-semibold aria-pressed:text-on-brand-soft max-md:h-11"
              >
                {label}
              </button>
            ))}
          </div>
          <div className="p-4 md:w-[320px]">
            <div className="mb-2 flex items-center justify-between">
              <IconButton label="Bulan sebelumnya" onClick={() => setMonth(addMonth(month, -1))}>
                <ChevronLeft />
              </IconButton>
              <p className="type-small font-semibold" aria-live="polite">
                {formatMonth(month)}
              </p>
              <IconButton
                label="Bulan berikutnya"
                disabled={addMonth(month, 1) > now}
                onClick={() => setMonth(addMonth(month, 1))}
              >
                <ChevronRight />
              </IconButton>
            </div>
            <div className="grid grid-cols-7 text-center">
              {weekdays.map((day) => (
                <span key={day} aria-hidden className="type-label py-1.5 text-muted">
                  {day}
                </span>
              ))}
              {days.map((day, index) => {
                const edge = day === draft.from || day === draft.to;
                const inside = draft.to !== null && day > draft.from && day < draft.to;
                return (
                  <button
                    key={day}
                    type="button"
                    disabled={day > now}
                    aria-label={formatDate(day)}
                    aria-pressed={edge || inside}
                    onClick={() => pick(day)}
                    style={index === 0 ? { gridColumnStart: lead + 1 } : undefined}
                    className={cn(
                      "type-small tabular h-10 rounded-md hover:bg-subtle disabled:text-muted disabled:opacity-50 disabled:hover:bg-transparent",
                      inside && "rounded-none bg-brand-soft",
                      edge && "bg-brand font-semibold text-on-brand hover:bg-brand",
                    )}
                  >
                    {Number(day.slice(8))}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="type-label text-muted">
                {draft.to ? formatRange(draft.from, draft.to) : "Pilih tanggal akhir"}
              </p>
              <Button
                variant="primary"
                size="s"
                disabled={!draft.to}
                onClick={() => draft.to && apply({ from: draft.from, to: draft.to })}
              >
                Terapkan
              </Button>
            </div>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
