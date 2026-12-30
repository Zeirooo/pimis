import { CircleAlert, CircleCheck } from "lucide-react";
import { toast, Toaster as Sonner } from "sonner";

export const notifyDone = (message: string, action?: { label: string; onClick: () => void }) =>
  toast.success(message, { action, duration: action ? 8000 : 4000 });

/** Untuk kegagalan yang tidak punya tempat di halaman, misalnya tombol urungkan. */
export const notifyError = (message: string) => toast.error(message, { duration: 8000 });

export function Toaster() {
  return (
    <Sonner
      position="bottom-right"
      offset={24}
      mobileOffset={{ bottom: 88, left: 16, right: 16 }}
      containerAriaLabel="Pemberitahuan"
      icons={{
        success: <CircleCheck className="size-[18px]" aria-hidden />,
        error: <CircleAlert className="size-[18px]" aria-hidden />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "type-small flex min-h-[46px] w-full items-center gap-3 rounded-md bg-inverse px-4 py-3 text-on-inverse shadow-modal md:w-[360px]",
          title: "font-semibold",
          content: "min-w-0 flex-1",
          actionButton:
            "type-small -my-1 min-h-8 shrink-0 rounded-sm px-2 font-semibold underline underline-offset-4",
        },
      }}
    />
  );
}
