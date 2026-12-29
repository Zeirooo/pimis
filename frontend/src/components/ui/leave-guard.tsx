import { useBlocker } from "@tanstack/react-router";
import { useRef } from "react";
import { Confirm } from "./overlay";

/**
 * Tanya dulu kalau pengguna pergi sebelum isiannya disimpan.
 * Panggil `allow()` tepat sebelum pindah halaman setelah berhasil menyimpan.
 */
export function useLeaveGuard(dirty: boolean) {
  const allowed = useRef(false);
  const blocks = () => dirty && !allowed.current;
  const { status, proceed, reset } = useBlocker({
    shouldBlockFn: ({ current, next }) => blocks() && current.pathname !== next.pathname,
    enableBeforeUnload: blocks,
    withResolver: true,
  });
  return {
    allow: () => {
      allowed.current = true;
    },
    dialog: (
      <Confirm
        open={status === "blocked"}
        onOpenChange={(open) => !open && reset?.()}
        title="Keluar tanpa menyimpan?"
        description="Isian di halaman ini belum disimpan dan akan hilang."
        cancelLabel="Lanjut mengisi"
        confirmLabel="Keluar"
        tone="danger"
        onConfirm={() => proceed?.()}
      />
    ),
  };
}
