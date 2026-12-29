import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useAction } from "@/api/actions";
import { medicinesQuery, suppliersQuery } from "@/api/queries";
import type { Medicine } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Banner } from "@/components/ui/layout";
import { Confirm, Drawer } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { formatNumber } from "@/domain/format";
import { applyServerErrors } from "@/lib/form-errors";
import {
  IdentityFields,
  LimitFields,
  medicineFieldNames,
  medicineSchema,
  toMedicineInput,
  type MedicineForm,
} from "./medicine-fields";

export function EditMedicine({
  medicine,
  onClose,
  onDeactivated,
}: {
  medicine: Medicine;
  onClose: () => void;
  onDeactivated: () => void;
}) {
  const { data: medicines = [] } = useQuery(medicinesQuery(true));
  const { data: suppliers } = useQuery(suppliersQuery());
  const update = useAction("updateMedicine");
  const deactivate = useAction("updateMedicine");
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm<MedicineForm>({
    resolver: zodResolver(medicineSchema),
    defaultValues: {
      name: medicine.name,
      sku: medicine.sku,
      category: medicine.category,
      unit: medicine.unit,
      safetyStock: String(medicine.safetyStock),
      supplierId: medicine.supplierId ?? "",
      unitPrice: medicine.unitPrice === null ? "" : String(medicine.unitPrice),
    },
  });

  const submit = form.handleSubmit((values) => {
    setMessage(null);
    update.mutate(
      { id: medicine.id, ...toMedicineInput(values) },
      {
        onSuccess: () => {
          onClose();
          notifyDone("Perubahan tersimpan");
        },
        onError: (error) => setMessage(applyServerErrors(error, form.setError, medicineFieldNames)),
      },
    );
  });

  if (asking) {
    return (
      <Confirm
        open
        onOpenChange={(open) => !open && setAsking(false)}
        title={`Nonaktifkan ${medicine.name}?`}
        description="Obat ini berhenti muncul di Catat stok dan saran pesanan. Riwayatnya tetap tersimpan."
        confirmLabel="Nonaktifkan"
        tone="danger"
        busy={deactivate.isPending}
        error={deactivate.error?.message}
        onConfirm={() =>
          deactivate.mutate(
            { id: medicine.id, active: false },
            {
              onSuccess: () => {
                onDeactivated();
                notifyDone("Obat dinonaktifkan");
              },
            },
          )
        }
      >
        {medicine.stock > 0 ? (
          <Banner
            tone="warning"
            title={`Masih ada ${formatNumber(medicine.stock)} ${medicine.unit}`}
          >
            Pindahkan atau habiskan stoknya dulu kalau masih bisa dipakai.
          </Banner>
        ) : null}
      </Confirm>
    );
  }

  return (
    <Drawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Ubah ${medicine.name}`}
      description="Perubahan berlaku mulai catatan berikutnya."
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" busy={update.isPending} onClick={submit}>
            Simpan perubahan
          </Button>
        </>
      }
    >
      {suppliers ? (
        <form noValidate onSubmit={submit} className="grid gap-4">
          {message ? (
            <p role="alert" className="type-small text-fg-danger">
              {message}
            </p>
          ) : null}
          <IdentityFields form={form} medicines={medicines} />
          <LimitFields form={form} medicines={medicines} suppliers={suppliers} />
          <button type="submit" hidden />
        </form>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        <p className="type-small text-muted">Obat sudah tidak dipakai lagi?</p>
        <Button size="s" onClick={() => setAsking(true)}>
          Nonaktifkan
        </Button>
      </div>
    </Drawer>
  );
}
