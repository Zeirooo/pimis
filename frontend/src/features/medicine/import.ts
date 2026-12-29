import type { ImportRow, Medicine } from "@/api/types";
import { parseQuantity } from "@/components/ui/field";
import { parseCsv } from "@/lib/csv";

export const importColumns = [
  "Nama obat",
  "SKU",
  "Kategori",
  "Satuan",
  "Stok",
  "Batas aman",
  "Supplier",
] as const;
export const importKeys = [
  "name",
  "sku",
  "category",
  "unit",
  "stock",
  "safetyStock",
  "supplier",
] as const;
export type ImportKey = (typeof importKeys)[number];
export type ImportLine = { line: number } & Record<ImportKey, string>;

export const importSample: (string | number)[][] = [
  [...importColumns],
  ["Nifedipine 10 mg", "MED-3390", "Jantung", "tablet", 120, 100, "Dexa Medica"],
];

/** Baca file. Baris judul dilewati kalau ada. */
export function readImport(text: string): ImportLine[] {
  const rows = parseCsv(text);
  const hasHeader = rows[0]?.some((cell) => /^(sku|nama obat|nama)$/i.test(cell)) ?? false;
  return rows.slice(hasHeader ? 1 : 0).map((cells, index) => ({
    line: index + (hasHeader ? 2 : 1),
    ...(Object.fromEntries(importKeys.map((key, i) => [key, cells[i] ?? ""])) as Record<
      ImportKey,
      string
    >),
  }));
}

export interface ImportProblem {
  key: ImportKey;
  message: string;
}

const required: [ImportKey, string][] = [
  ["name", "Nama obat kosong"],
  ["sku", "SKU kosong"],
  ["category", "Kategori kosong"],
  ["unit", "Satuan kosong"],
  ["stock", "Stok kosong"],
  ["safetyStock", "Batas aman kosong"],
  ["supplier", "Supplier kosong"],
];

/** Masalah pertama di setiap baris, dengan nomor barisnya. */
export function checkImport(lines: ImportLine[], existing: Medicine[]): Map<number, ImportProblem> {
  const problems = new Map<number, ImportProblem>();
  const registered = new Map(existing.map((m) => [m.sku.toUpperCase(), m.name]));
  const seen = new Set<string>();
  for (const row of lines) {
    const sku = row.sku.trim().toUpperCase();
    const missing = required.find(([key]) => !row[key].trim());
    const problem: ImportProblem | null = missing
      ? { key: missing[0], message: missing[1] }
      : Number.isNaN(parseQuantity(row.stock))
        ? { key: "stock", message: `Stok berisi "${row.stock}", bukan angka` }
        : !(parseQuantity(row.safetyStock) >= 1)
          ? {
              key: "safetyStock",
              message: `Batas aman berisi "${row.safetyStock}", isi 1 atau lebih`,
            }
          : seen.has(sku)
            ? { key: "sku", message: `SKU ${sku} dipakai dua kali` }
            : registered.has(sku)
              ? { key: "sku", message: `SKU ${sku} sudah dipakai ${registered.get(sku)}` }
              : null;
    if (problem) problems.set(row.line, problem);
    else seen.add(sku);
  }
  return problems;
}

export const toImportRow = (row: ImportLine): ImportRow => ({
  name: row.name.trim(),
  sku: row.sku.trim().toUpperCase(),
  category: row.category.trim(),
  unit: row.unit.trim(),
  stock: parseQuantity(row.stock),
  safetyStock: parseQuantity(row.safetyStock),
  supplier: row.supplier.trim(),
});
