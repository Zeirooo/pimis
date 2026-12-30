import { SampleBadge } from "@/components/ui/sample-badge";
import { Check, X } from "lucide-react";
import type { ReactNode } from "react";
import { IconButton } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Pekerjaan beberapa langkah tanpa menu, supaya perhatian tidak terbagi. */
export function Wizard({
  title,
  steps,
  step,
  onClose,
  headAction,
  footer,
  children,
}: {
  title: string;
  steps: string[];
  step: number;
  onClose: () => void;
  headAction?: ReactNode;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-line bg-surface">
        <div className="flex h-16 items-center gap-2 px-6 max-md:h-15 max-md:px-2">
          <IconButton label="Tutup" onClick={onClose}>
            <X />
          </IconButton>
          <p className="type-h3 min-w-0 flex-1 truncate">{title}</p>
          <SampleBadge />
          {headAction}
        </div>
        <ol
          aria-label="Langkah"
          className="flex h-14 items-center justify-center gap-6 border-t border-line px-4 max-md:gap-4"
        >
          {steps.map((name, index) => (
            <li
              key={name}
              aria-current={index === step ? "step" : undefined}
              className={cn(
                "type-label flex items-center gap-2",
                index === step ? "font-semibold" : "text-muted",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-6 items-center justify-center rounded-full border",
                  index < step
                    ? "border-accent bg-accent text-on-accent"
                    : index === step
                      ? "border-brand bg-brand"
                      : "border-line-input bg-subtle",
                )}
              >
                {index < step ? (
                  <Check className="size-3.5" strokeWidth={3} />
                ) : (
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      index === step ? "bg-on-brand" : "bg-line-input",
                    )}
                  />
                )}
              </span>
              <span className={cn(index !== step && "max-md:sr-only")}>{name}</span>
              {index < step ? <span className="sr-only">, selesai</span> : null}
            </li>
          ))}
        </ol>
      </header>
      <main
        key={step}
        className="anim-page mx-auto w-full max-w-[1040px] flex-1 px-4 pt-8 pb-28 max-md:pt-5"
      >
        {children}
      </main>
      <footer className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t border-line bg-surface px-8 py-4 max-md:px-4 max-md:pb-[max(16px,env(safe-area-inset-bottom))] max-md:[&>*]:flex-1">
        {footer}
      </footer>
    </>
  );
}

export const StepHead = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="mb-5">
    <h1 className="type-h1 max-md:text-[24px] max-md:leading-8">{title}</h1>
    <p className="type-body mt-1 text-muted">{children}</p>
  </div>
);
