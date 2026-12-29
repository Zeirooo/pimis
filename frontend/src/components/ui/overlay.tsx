import * as Dialog from "@radix-ui/react-dialog";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import { X } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button, IconButton } from "./button";

interface PanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
  className?: string;
}

const overlayStyle = "anim-overlay fixed inset-0 z-40 bg-overlay";

function PanelHead({ title, description }: Pick<PanelProps, "title" | "description">) {
  return (
    <div className="flex items-start gap-4 px-6 pt-5 pb-4 max-md:px-4">
      <div className="min-w-0 flex-1">
        <Dialog.Title className="type-h2">{title}</Dialog.Title>
        {description ? (
          <Dialog.Description className="type-small mt-1 text-muted">
            {description}
          </Dialog.Description>
        ) : null}
      </div>
      <Dialog.Close asChild>
        <IconButton label="Tutup" className="-mr-2">
          <X />
        </IconButton>
      </Dialog.Close>
    </div>
  );
}

const panelFooter =
  "flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t border-line px-6 py-4 max-md:px-4 max-md:pb-[max(16px,env(safe-area-inset-bottom))] max-md:[&>*]:flex-1";

/** Panel dari kanan untuk rincian dan formulir pendek. */
export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: PanelProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={overlayStyle} />
        <Dialog.Content
          {...(description ? {} : { "aria-describedby": undefined })}
          className={cn(
            "anim-drawer fixed inset-y-0 right-0 z-50 flex w-full max-w-[480px] flex-col bg-surface shadow-modal outline-none",
            className,
          )}
        >
          <PanelHead title={title} description={description} />
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 max-md:px-4">
            {children}
          </div>
          {footer ? <div className={panelFooter}>{footer}</div> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Dialog di tengah layar. Di HP menempel di bawah supaya mudah dijangkau ibu jari. */
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  className,
}: PanelProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className={cn(overlayStyle, "grid place-items-center max-md:place-items-end")}
        >
          <Dialog.Content
            {...(description ? {} : { "aria-describedby": undefined })}
            className={cn(
              "anim-pop z-50 flex max-h-[min(90dvh,900px)] w-full max-w-[480px] flex-col overflow-hidden rounded-lg bg-surface shadow-modal outline-none max-md:max-w-none max-md:rounded-b-none md:my-6",
              className,
            )}
          >
            <PanelHead title={title} description={description} />
            {children ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 max-md:px-4">
                {children}
              </div>
            ) : null}
            {footer ? <div className={panelFooter}>{footer}</div> : null}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function Confirm({
  confirmLabel,
  cancelLabel = "Batal",
  tone = "primary",
  busy,
  error,
  onConfirm,
  children,
  ...props
}: Omit<PanelProps, "footer"> & {
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
  busy?: boolean;
  error?: string;
  onConfirm: () => void;
}) {
  return (
    <Modal
      {...props}
      footer={
        <>
          <Button onClick={() => props.onOpenChange(false)}>{cancelLabel}</Button>
          <Button variant={tone} busy={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children || error ? (
        <>
          {children}
          {error ? (
            <p role="alert" className="type-small mt-3 text-fg-danger">
              {error}
            </p>
          ) : null}
        </>
      ) : null}
    </Modal>
  );
}

export const Menu = Dropdown.Root;
export const MenuTrigger = Dropdown.Trigger;

export function MenuContent({ className, ...props }: ComponentProps<typeof Dropdown.Content>) {
  return (
    <Dropdown.Portal>
      <Dropdown.Content
        align="end"
        sideOffset={8}
        collisionPadding={16}
        className={cn(
          "anim-pop z-50 min-w-56 origin-[var(--radix-dropdown-menu-content-transform-origin)] rounded-lg border border-line bg-surface p-1.5 shadow-popover",
          className,
        )}
        {...props}
      />
    </Dropdown.Portal>
  );
}

export function MenuItem({
  className,
  danger,
  ...props
}: ComponentProps<typeof Dropdown.Item> & { danger?: boolean }) {
  return (
    <Dropdown.Item
      className={cn(
        "type-small flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-3 outline-none data-[highlighted]:bg-subtle max-md:min-h-11 [&_svg]:size-[18px] [&_svg]:shrink-0",
        danger && "text-fg-danger",
        className,
      )}
      {...props}
    />
  );
}

export const MenuSeparator = () => <Dropdown.Separator className="my-1.5 h-px bg-line" />;
