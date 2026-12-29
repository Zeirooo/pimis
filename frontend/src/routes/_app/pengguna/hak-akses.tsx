import { createFileRoute } from "@tanstack/react-router";
import { Check, Minus } from "lucide-react";
import { Card, PageHead } from "@/components/ui/layout";
import { Th, THead, Td, Tr } from "@/components/ui/table";
import { canOpen, type Area, type Role } from "@/domain/roles";

export const Route = createFileRoute("/_app/pengguna/hak-akses")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Hak akses, PIMIS" }] }),
  component: AccessPage,
});

const roles: { role: Role; label: string }[] = [
  { role: "staf", label: "Staf" },
  { role: "manajer", label: "Manajer" },
  { role: "admin", label: "Admin" },
];

const rows: { area: Area; label: string; detail?: Partial<Record<Role, string>> }[] = [
  { area: "dashboard", label: "Dashboard" },
  { area: "inventori", label: "Lihat inventori" },
  { area: "ubah-obat", label: "Tambah dan ubah obat" },
  { area: "catat-stok", label: "Catat stok" },
  { area: "batch", label: "Batch & kedaluwarsa" },
  {
    area: "purchase-order",
    label: "Purchase order",
    detail: { staf: "Ajukan", manajer: "Setujui" },
  },
  { area: "supplier", label: "Supplier" },
  { area: "laporan", label: "Laporan" },
  { area: "pengguna", label: "Pengguna" },
  { area: "pengaturan", label: "Pengaturan akun sendiri" },
];

/** Dibaca langsung dari aturan yang dipakai aplikasi, jadi tabel ini tidak bisa berbeda. */
function AccessPage() {
  return (
    <>
      <PageHead
        title="Hak akses"
        subtitle="Menu yang tidak bisa dibuka tidak ditampilkan, di desktop maupun HP."
        back={{ to: "/pengguna" }}
        barTitle="Hak akses"
      />
      <Card className="overflow-hidden">
        <table aria-label="Hak akses tiap peran" className="w-full border-collapse text-left">
          <THead>
            <Th className="w-2/5">Menu</Th>
            {roles.map(({ role, label }) => (
              <Th key={role}>{label}</Th>
            ))}
          </THead>
          <tbody>
            {rows.map(({ area, label, detail }) => (
              <Tr key={area}>
                <Td strong className="h-[52px]">
                  {label}
                </Td>
                {roles.map(({ role }) => {
                  const open = canOpen(role, area);
                  return (
                    <Td key={role} className={open ? "h-[52px]" : "h-[52px] text-muted"}>
                      <span className="flex items-center gap-2 max-md:flex-col max-md:items-start max-md:gap-0.5">
                        {open ? (
                          <Check aria-hidden className="size-4 text-fg-success" />
                        ) : (
                          <Minus aria-hidden className="size-4" />
                        )}
                        {open ? (detail?.[role] ?? "Bisa") : "Tidak"}
                      </span>
                    </Td>
                  );
                })}
              </Tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
