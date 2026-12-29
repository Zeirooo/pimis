import { createLink } from "@tanstack/react-router";
import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from "react";
import { cn } from "@/lib/cn";

export const buttonStyle = cva(
  "pressable relative inline-flex shrink-0 items-center justify-center gap-2 rounded-md border font-semibold whitespace-nowrap select-none disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary:
          "border-brand bg-brand text-on-brand hover:border-brand-hover hover:bg-brand-hover",
        secondary: "border-line bg-surface text-fg hover:border-line-input hover:bg-subtle",
        accent:
          "border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover",
        danger:
          "border-danger bg-danger text-on-danger hover:border-danger-hover hover:bg-danger-hover",
        quiet: "border-transparent bg-transparent text-link hover:bg-subtle",
      },
      size: {
        s: "h-8 px-2.5 type-label max-md:h-11 max-md:px-3.5",
        m: "h-10 px-3.5 type-small max-md:h-11",
        l: "h-12 px-[18px] type-body",
      },
    },
    defaultVariants: { variant: "secondary", size: "m" },
  },
);

type Style = VariantProps<typeof buttonStyle>;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, Style {
  icon?: ReactNode;
  /** Sedang menyimpan. Tombol tidak bisa ditekan dua kali. */
  busy?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant,
  size,
  icon,
  busy,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      className={cn(buttonStyle({ variant, size }), className)}
      {...props}
    >
      {busy ? <LoaderCircle className="animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  );
}

interface AnchorProps extends AnchorHTMLAttributes<HTMLAnchorElement>, Style {
  icon?: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
}

function ButtonAnchor({ variant, size, icon, className, children, ...props }: AnchorProps) {
  return (
    <a className={cn(buttonStyle({ variant, size }), className)} {...props}>
      {icon}
      {children}
    </a>
  );
}

/** Tautan yang tampil seperti tombol. */
export const ButtonLink = createLink(ButtonAnchor);

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label"> {
  label: string;
  ref?: Ref<HTMLButtonElement>;
}

export function IconButton({ label, className, type = "button", ...props }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "pressable relative inline-flex size-10 shrink-0 items-center justify-center rounded-md text-fg hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-40 max-md:size-11 [&_svg]:size-5",
        className,
      )}
      {...props}
    />
  );
}
