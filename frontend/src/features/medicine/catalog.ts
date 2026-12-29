import type { Medicine } from "@/api/types";

const baseCategories = [
  "Alergi",
  "Analgesik",
  "Antibiotik",
  "Antidiabetes",
  "Cairan infus",
  "Jantung",
  "Lambung",
  "Pernapasan",
  "Vitamin",
];
const baseUnits = ["tablet", "kapsul", "vial", "ampul", "botol", "pena", "unit", "sachet", "tube"];

const merge = (base: string[], extra: string[]) =>
  [...new Set([...extra, ...base])].filter(Boolean).sort((a, b) => a.localeCompare(b));

/** Kategori dan satuan yang sudah dipakai, ditambah yang lazim. */
export const categoriesOf = (medicines: Medicine[] = []) =>
  merge(
    baseCategories,
    medicines.map((m) => m.category),
  );
export const unitsOf = (medicines: Medicine[] = []) =>
  merge(
    baseUnits,
    medicines.map((m) => m.unit),
  );
