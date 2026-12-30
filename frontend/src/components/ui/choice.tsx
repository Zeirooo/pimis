import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as RadioPrimitive from "@radix-ui/react-radio-group";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { Check, Minus } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Checkbox({ className, ...props }: CheckboxPrimitive.CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        "relative flex size-5 shrink-0 items-center justify-center rounded-xs border border-line-input bg-surface text-on-brand transition-colors duration-150 after:absolute after:-inset-3 data-[state=checked]:border-brand data-[state=checked]:bg-brand data-[state=indeterminate]:border-brand data-[state=indeterminate]:bg-brand",
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        {props.checked === "indeterminate" ? (
          <Minus className="size-3.5" strokeWidth={3} />
        ) : (
          <Check className="size-3.5" strokeWidth={3} />
        )}
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export function CheckField({
  label,
  checked,
  onChange,
  className,
}: {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <span className={cn("flex min-h-6 items-center gap-2.5", className)}>
      <Checkbox id={id} checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      <label htmlFor={id} className="type-small cursor-pointer">
        {label}
      </label>
    </span>
  );
}

export function Switch({ className, ...props }: SwitchPrimitive.SwitchProps) {
  return (
    <SwitchPrimitive.Root
      className={cn(
        "relative h-6 w-10 shrink-0 rounded-full bg-line-input transition-colors duration-150 after:absolute after:-inset-2.5 data-[state=checked]:bg-brand",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-[18px] translate-x-[3px] rounded-full bg-surface transition-transform duration-150 ease-out data-[state=checked]:translate-x-[19px]" />
    </SwitchPrimitive.Root>
  );
}

export const RadioGroup = RadioPrimitive.Root;

const Dot = () => (
  <span
    aria-hidden
    className="flex size-5 shrink-0 items-center justify-center rounded-full border border-line-input bg-surface group-data-[state=checked]:border-[6px] group-data-[state=checked]:border-brand"
  />
);

/** Pilihan satu dari beberapa, tampil sebagai kartu. */
export function RadioCard({
  icon,
  title,
  description,
  end,
  className,
  ...props
}: Omit<RadioPrimitive.RadioGroupItemProps, "title"> & {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  end?: ReactNode;
}) {
  return (
    <RadioPrimitive.Item
      className={cn(
        "group pressable flex min-w-0 items-center gap-3 rounded-lg border border-line bg-surface p-4 text-left hover:border-line-input data-[state=checked]:border-focus data-[state=checked]:bg-brand-soft data-[state=checked]:ring-1 data-[state=checked]:ring-focus disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {icon ? <span className="shrink-0 [&_svg]:size-5">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="type-small block font-semibold">{title}</span>
        {description ? <span className="type-label block text-muted">{description}</span> : null}
      </span>
      {end}
      <Dot />
    </RadioPrimitive.Item>
  );
}

export function RadioLine({
  label,
  ...props
}: Omit<RadioPrimitive.RadioGroupItemProps, "children"> & { label: ReactNode }) {
  return (
    <RadioPrimitive.Item
      className="group type-small flex min-h-10 w-full items-center gap-2.5 text-left max-md:min-h-11"
      {...props}
    >
      <Dot />
      {label}
    </RadioPrimitive.Item>
  );
}

/** Tombol saring cepat di atas daftar. */
export function Chips<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0",
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className="pressable type-label h-9 shrink-0 rounded-md border border-line bg-surface px-3.5 font-semibold hover:border-line-input aria-pressed:border-focus aria-pressed:bg-brand-soft aria-pressed:text-on-brand-soft max-md:h-11"
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export type TabItem = { value: string; label: ReactNode };

export function TabButtons({
  label,
  value,
  items,
  onChange,
}: {
  label: string;
  value: string;
  items: TabItem[];
  onChange: (value: string) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-6 border-b border-line">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={item.value === value}
          onClick={() => onChange(item.value)}
          className={tabStyle(item.value === value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export const tabStyle = (active: boolean): ComponentProps<"a">["className"] =>
  cn(
    "type-small -mb-px flex h-11 shrink-0 items-center border-b-2 px-1 whitespace-nowrap",
    active ? "border-focus font-semibold text-fg" : "border-transparent text-muted hover:text-fg",
  );
