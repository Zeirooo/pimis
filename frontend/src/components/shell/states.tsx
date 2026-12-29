import { useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { CircleAlert, Lock, RotateCw, SearchX } from "lucide-react";
import { useEffect } from "react";
import { trackError } from "@/analytics";
import { ApiError } from "@/api/client";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/layout";

export const NoAccess = ({ who }: { who: string }) => (
  <Card>
    <EmptyState
      page
      icon={<Lock />}
      title={`Halaman ini khusus ${who}`}
      action={
        <ButtonLink to="/" variant="primary">
          Kembali ke dashboard
        </ButtonLink>
      }
    >
      Minta admin sistem mengubah peranmu kalau kamu memang perlu membukanya.
    </EmptyState>
  </Card>
);

export const NotFound = () => (
  <Card>
    <EmptyState
      page
      icon={<SearchX />}
      title="Halaman tidak ditemukan"
      action={
        <ButtonLink to="/" variant="primary">
          Kembali ke dashboard
        </ButtonLink>
      }
    >
      Tautan mungkin sudah berubah atau datanya dihapus.
    </EmptyState>
  </Card>
);

/** Kesalahan yang tidak ditangani halaman. Rinciannya tidak ditampilkan ke pengguna. */
export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => trackError(error), [error]);
  return (
    <div className="grid min-h-[70dvh] place-items-center p-4">
      <Card role="alert" className="w-full max-w-[560px]">
        <EmptyState
          page
          icon={<CircleAlert />}
          title="Halaman belum bisa dibuka"
          action={
            <Button
              variant="primary"
              icon={<RotateCw />}
              onClick={() => {
                reset();
                void router.invalidate();
              }}
            >
              Coba lagi
            </Button>
          }
        >
          {error instanceof ApiError || error.name === "MockApiError"
            ? error.message
            : "Ada yang tidak berjalan semestinya. Catatan stok yang sudah tersimpan tetap aman."}
        </EmptyState>
      </Card>
    </div>
  );
}
