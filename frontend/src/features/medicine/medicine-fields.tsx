import type { UseFormReturn } from "react-hook-form";
import { z } from "zod";
import type { Medicine, Supplier } from "@/api/types";
import { Field, Input, NumberInput, parseQuantity, Select } from "@/components/ui/field";
import { categoriesOf, unitsOf } from "./catalog";

export const medicineSchema = z.object({
  name: z.string().trim().min(1, "Isi nama obat."),
  sku: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9]+-[A-Za-z0-9]+$/, "Tulis lengkap, contoh MED-4412."),
  category: z.string().min(1, "Pilih kategori."),
  unit: z.string().min(1, "Pilih satuan."),
  safetyStock: z.string().refine((v) => parseQuantity(v) >= 1, "Isi angka 1 atau lebih."),
  supplierId: z.string().min(1, "Pilih supplier."),
  unitPrice: z
    .string()
    .refine((v) => !v.trim() || parseQuantity(v) >= 0, "Isi angka saja, tanpa Rp."),
});
export type MedicineForm = z.infer<typeof medicineSchema>;
export const medicineFieldNames = Object.keys(medicineSchema.shape);

export const toMedicineInput = (form: MedicineForm) => ({
  name: form.name.trim(),
  sku: form.sku.trim().toUpperCase(),
  category: form.category,
  unit: form.unit,
  safetyStock: parseQuantity(form.safetyStock),
  supplierId: form.supplierId,
  unitPrice: form.unitPrice.trim() ? parseQuantity(form.unitPrice) : null,
});

interface Props {
  // Formulir tambah punya isian lebih, tapi bagian ini sama.
  form: UseFormReturn<MedicineForm>;
  medicines: Medicine[];
}

export function IdentityFields({ form, medicines }: Props) {
  const {
    register,
    formState: { errors },
  } = form;
  return (
    <>
      <Field label="Nama obat" error={errors.name?.message} className="md:col-span-2">
        <Input placeholder="Contoh: Nifedipine 10 mg" autoComplete="off" {...register("name")} />
      </Field>
      <Field label="Kode SKU" error={errors.sku?.message}>
        <Input autoComplete="off" autoCapitalize="characters" {...register("sku")} />
      </Field>
      <Field label="Kategori" error={errors.category?.message}>
        <Select {...register("category")}>
          <option value="">Pilih kategori</option>
          {categoriesOf(medicines).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
      </Field>
    </>
  );
}

export function LimitFields({ form, medicines, suppliers }: Props & { suppliers: Supplier[] }) {
  const {
    register,
    formState: { errors },
  } = form;
  const current = form.getValues("supplierId");
  return (
    <>
      <Field label="Satuan" error={errors.unit?.message}>
        <Select {...register("unit")}>
          <option value="">Pilih satuan</option>
          {unitsOf(medicines).map((u) => (
            <option key={u}>{u}</option>
          ))}
        </Select>
      </Field>
      <Field
        label="Batas aman"
        error={errors.safetyStock?.message}
        hint="Di bawah batas aman statusnya Kritis. Sampai 20% di atasnya, Menipis."
      >
        <NumberInput {...register("safetyStock")} />
      </Field>
      <Field label="Supplier" error={errors.supplierId?.message}>
        <Select {...register("supplierId")}>
          <option value="">Pilih supplier</option>
          {suppliers
            .filter((s) => s.active || s.id === current)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </Select>
      </Field>
      <Field
        label="Harga satuan, rupiah (opsional)"
        error={errors.unitPrice?.message}
        hint="Dipakai untuk perkiraan total PO dan laporan keuangan."
      >
        <NumberInput {...register("unitPrice")} />
      </Field>
    </>
  );
}
