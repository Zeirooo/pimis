export type Role = "manajer" | "staf" | "admin";

export const roleLabel: Record<Role, string> = {
  manajer: "Manajer farmasi",
  staf: "Staf farmasi",
  admin: "Admin sistem",
};

export const roleDescription: Record<Role, string> = {
  staf: "Catat stok, terima barang, ajukan PO",
  manajer: "Setujui PO, kelola supplier, lihat laporan",
  admin: "Kelola akun, supplier, dan obat",
};

export type Area =
  | "dashboard"
  | "inventori"
  | "ubah-obat"
  | "catat-stok"
  | "batch"
  | "purchase-order"
  | "supplier"
  | "laporan"
  | "pengguna"
  | "pengaturan";

const access: Record<Area, Role[]> = {
  dashboard: ["manajer", "staf", "admin"],
  inventori: ["manajer", "staf", "admin"],
  "ubah-obat": ["manajer", "admin"],
  "catat-stok": ["manajer", "staf"],
  batch: ["manajer", "staf"],
  "purchase-order": ["manajer", "staf"],
  supplier: ["manajer", "admin"],
  laporan: ["manajer"],
  pengguna: ["admin"],
  pengaturan: ["manajer", "staf", "admin"],
};

export const canOpen = (role: Role, area: Area) => access[area].includes(role);
export const rolesFor = (area: Area) => access[area];

/** Area mana yang dibuka oleh sebuah alamat. Null berarti boleh dibuka siapa pun yang sudah masuk. */
export function areaForPath(pathname: string): Area | null {
  // Router tidak membedakan huruf besar, jadi pemeriksaan akses juga tidak.
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  if (path === "/") return "dashboard";
  if (path === "/inventori/tambah" || path === "/inventori/unggah") return "ubah-obat";
  if (path.startsWith("/inventori")) return "inventori";
  if (path.startsWith("/catat-stok") || path.startsWith("/hitung-stok")) return "catat-stok";
  if (path.startsWith("/batch")) return "batch";
  if (path.startsWith("/purchase-order")) return "purchase-order";
  if (path.startsWith("/supplier")) return "supplier";
  if (path.startsWith("/laporan")) return "laporan";
  if (path.startsWith("/pengguna")) return "pengguna";
  if (path.startsWith("/pengaturan")) return "pengaturan";
  return null;
}
