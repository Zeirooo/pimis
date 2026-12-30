import { ChartColumn } from "lucide-react";
import type { Dashboard } from "@/api/types";
import { useUser } from "@/components/shell/use-user";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, PageHead, Stack } from "@/components/ui/layout";
import { TasksCard } from "./tasks-card";

/** Dashboard selama belum ada obat atau catatan sama sekali. */
export function FirstUse({ data }: { data: Dashboard }) {
  const user = useUser();
  const manager = user.role === "manajer";
  return (
    <>
      <PageHead
        title="Mulai pakai PIMIS"
        subtitle="Selesaikan empat langkah supaya prediksi bisa berjalan."
      />
      <Stack>
        <TasksCard
          title="Persiapan"
          tasks={[
            {
              id: "profil",
              title: "Lengkapi profil",
              detail: "Nama dan peran sudah terisi",
              done: true,
            },
            {
              id: "supplier",
              title: "Tambah supplier",
              detail: data.supplierCount
                ? `${data.supplierCount} supplier aktif`
                : "Minimal satu supplier aktif",
              done: data.supplierCount > 0,
              action:
                manager && !data.supplierCount ? (
                  <ButtonLink to="/supplier/tambah" size="s">
                    Tambah
                  </ButtonLink>
                ) : null,
            },
            {
              id: "obat",
              title: "Masukkan daftar obat",
              detail: data.medicineCount
                ? `${data.medicineCount} obat terdaftar`
                : "Unggah file CSV, atau isi satu per satu",
              done: data.medicineCount > 0,
              action:
                manager && !data.medicineCount ? (
                  <span className="flex flex-wrap gap-2 max-md:w-full max-md:[&>*]:flex-1">
                    <ButtonLink to="/inventori/tambah" size="s">
                      Isi satu per satu
                    </ButtonLink>
                    <ButtonLink to="/inventori/unggah" size="s" variant="primary">
                      Unggah CSV
                    </ButtonLink>
                  </span>
                ) : null,
            },
            {
              id: "stok",
              title: "Catat stok pertama",
              detail: "Prediksi membutuhkan catatan 14 hari",
              done: false,
              action: data.medicineCount ? (
                <ButtonLink to="/catat-stok" size="s" variant="primary">
                  Catat stok
                </ButtonLink>
              ) : null,
            },
          ]}
        />
        <Card>
          <EmptyState icon={<ChartColumn />} title="Belum ada permintaan">
            Grafik muncul setelah obat keluar pertama dicatat.
          </EmptyState>
        </Card>
      </Stack>
    </>
  );
}
