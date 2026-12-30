import { CalendarDays, ChevronDown, Eye, EyeOff, Search, X } from "lucide-react";
import { createContext, use, useId, useState, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface FieldState {
  id: string;
  describedBy?: string;
  invalid: boolean;
}
const FieldContext = createContext<FieldState | null>(null);

/** Label di atas, isian di tengah, petunjuk atau pesan salah di bawah. */
export function Field({
  label,
  hint,
  error,
  className,
  children,
}: {
  label: ReactNode;
  hint?: ReactNode;
  error?: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const note = error || hint;
  return (
    <FieldContext
      value={{ id, describedBy: note ? `${id}-note` : undefined, invalid: Boolean(error) }}
    >
      <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
        <label htmlFor={id} className="type-label font-semibold">
          {label}
        </label>
        {children}
        {note ? (
          <p
            id={`${id}-note`}
            role={error ? "alert" : undefined}
            className={cn("type-label", error ? "text-fg-danger" : "text-muted")}
          >
            {note}
          </p>
        ) : null}
      </div>
    </FieldContext>
  );
}

function useFieldProps() {
  const field = use(FieldContext);
  return field
    ? {
        id: field.id,
        "aria-describedby": field.describedBy,
        "aria-invalid": field.invalid || undefined,
      }
    : {};
}

export const inputStyle =
  "h-11 w-full min-w-0 rounded-md border border-line-input bg-surface px-3 type-body text-fg transition-[border-color,box-shadow] duration-150 focus:border-focus focus:outline-2 focus:outline-offset-0 focus:outline-focus disabled:bg-subtle disabled:text-muted aria-invalid:border-danger aria-invalid:focus:outline-danger max-md:text-[16px]";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input {...useFieldProps()} className={cn(inputStyle, className)} {...props} />;
}

export function NumberInput({ className, ...props }: ComponentProps<"input">) {
  return <Input inputMode="numeric" className={cn("tabular", className)} {...props} />;
}

/** Ambil angka dari ketikan "1.284" atau "1284". NaN kalau kosong atau bukan bilangan bulat. */
export function parseQuantity(text: string): number {
  const clean = text.replace(/[.\s]/g, "");
  return /^\d+$/.test(clean) ? Number(clean) : NaN;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      {...useFieldProps()}
      className={cn(inputStyle, "h-auto min-h-24 resize-y py-2.5", className)}
      {...props}
    />
  );
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <span className="relative block min-w-0">
      <select
        {...useFieldProps()}
        className={cn(inputStyle, "appearance-none truncate pr-9", className)}
        {...props}
      >
        {children}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 text-muted"
      />
    </span>
  );
}

export function DateInput({ className, ...props }: ComponentProps<"input">) {
  return (
    <span className="relative block min-w-0">
      <input
        type="date"
        {...useFieldProps()}
        className={cn(
          inputStyle,
          "block appearance-none pr-10 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:size-full [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-0",
          className,
        )}
        {...props}
      />
      <CalendarDays
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 size-[18px] -translate-y-1/2 text-muted"
      />
    </span>
  );
}

export function PasswordInput(props: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <Input {...props} type={visible ? "text" : "password"} className="pr-12" />
      <button
        type="button"
        onClick={() => setVisible(!visible)}
        aria-label={visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        className="absolute top-0 right-0 flex size-11 items-center justify-center rounded-md text-muted hover:text-fg"
      >
        {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </span>
  );
}

export function SearchInput({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full md:w-[280px]", className)}>
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted"
      />
      <input
        type="text"
        role="searchbox"
        aria-label={label}
        placeholder={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="type-small h-11 w-full rounded-md border border-transparent bg-subtle pr-10 pl-10 text-fg focus:outline-2 focus:outline-focus max-md:text-[16px]"
      />
      {value ? (
        <button
          type="button"
          aria-label="Hapus pencarian"
          onClick={() => onChange("")}
          className="absolute top-0 right-0 flex size-11 items-center justify-center text-muted hover:text-fg"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
