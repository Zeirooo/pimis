import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useForm, useWatch, type UseFormReturn } from "react-hook-form";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { medicinesQuery, suppliersQuery } from "@/api/queries";
import { StockBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { DateInput, Field, Input, NumberInput, parseQuantity } from "@/components/ui/field";
import {
  Banner,
  Card,
  cardBody,
  CardHead,
  DataRow,
  FormActions,
  LoadError,
  PageHead,
  PageSkeleton,
  WithAside,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { notifyDone } from "@/components/ui/toast";
import {
  IdentityFields,
  LimitFields,
  medicineFieldNames,
  medicineSchema,
  toMedicineInput,
  type MedicineForm,
} from "@/features/medicine/medicine-fields";
import { today } from "@/domain/dates";
import { formatNumber } from "@/domain/format";
import { stockStatus } from "@/domain/stock";
import { applyServerErrors } from "@/lib/form-errors";

export const Route = createFileRoute("/_app/inventori/tambah")({
  staticData: { detail: true },
  validateSearch: z.object({ nama: z.string().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Tambah obat, PIMIS" }] }),
  component: AddMedicinePage,
});

const schema = medicineSchema
  .extend({ quantity: z.string(), batchNumber: z.string().trim(), expiresOn: z.string() })
  .superRefine((form, ctx) => {
    if (!form.quantity.trim()) return;
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });
    const quantity = parseQuantity(form.quantity);
    if (Number.isNaN(quantity)) return issue("quantity", "Isi angka 0 atau lebih.");
    if (quantity === 0) return;
    if (!form.batchNumber || form.batchNumber === "BTH-") issue("batchNumber", "Isi nomor batch.");
    if (!form.expiresOn) issue("expiresOn", "Isi tanggal kedaluwarsa.");
    else if (form.expiresOn < today()) issue("expiresOn", "Batch ini sudah kedaluwarsa.");
  });
type AddForm = z.infer<typeof schema>;

function AddMedicinePage() {
  const { nama } = Route.useSearch();
  const navigate = useNavigate();
  const medicines = useQuery(medicinesQuery(true));
  const suppliers = useQuery(suppliersQuery());
  const create = useAction("createMedicine");
  const [message, setMessage] = useState<string | null>(null);
  const form = useForm<AddForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: nama ?? "",
      sku: "MED-",
      category: "",
      unit: "",
      safetyStock: "",
      supplierId: "",
      unitPrice: "",
      quantity: "",
      batchNumber: "BTH-",
      expiresOn: "",
    },
  });
  const { errors, isDirty, submitCount } = form.formState;
  const guard = useLeaveGuard(isDirty);
  const error = medicines.error ?? suppliers.error;
  if (error) {
    return (
      <LoadError
        error={error}
        onRetry={() => {
          void medicines.refetch();
          void suppliers.refetch();
        }}
      />
    );
  }
  if (!medicines.data || !suppliers.data) return <PageSkeleton />;

  const submit = form.handleSubmit((values) => {
    setMessage(null);
    const quantity = parseQuantity(values.quantity) || 0;
    create.mutate(
      {
        ...toMedicineInput(values),
        firstStock:
          quantity > 0
            ? { quantity, batchNumber: values.batchNumber, expiresOn: values.expiresOn }
            : null,
      },
      {
        onSuccess: (medicine) => {
          guard.allow();
          void navigate({ to: "/inventori/$id", params: { id: medicine.id } });
          notifyDone("Obat tersimpan");
        },
        onError: (problem) =>
          setMessage(applyServerErrors(problem, form.setError, medicineFieldNames)),
      },
    );
  });

  const wrong = submitCount ? Object.keys(errors).length : 0;
  const shared = form as unknown as UseFormReturn<MedicineForm>;
  return (
    <form noValidate onSubmit={submit}>
      <PageHead
        title="Tambah obat"
        subtitle="Semua isian wajib, kecuali yang bertanda opsional."
        back={{ to: "/inventori" }}
        barTitle="Tambah obat"
      />
      {wrong || message ? (
        <div role="alert" className="mb-5">
          <Banner
            tone="danger"
            title={message ? "Obat belum tersimpan" : `${wrong} isian perlu diperbaiki`}
          >
            {message ?? "Periksa isian yang ditandai merah."}
          </Banner>
        </div>
      ) : null}
      <WithAside
        main={
          <>
            <Card>
              <CardHead title="Identitas obat" />
              <div className={`${cardBody} grid gap-4 md:grid-cols-2`}>
                <IdentityFields form={shared} medicines={medicines.data} />
              </div>
            </Card>
            <Card>
              <CardHead title="Batas dan pemasok" />
              <div className={`${cardBody} grid gap-4 md:grid-cols-2`}>
                <LimitFields form={shared} medicines={medicines.data} suppliers={suppliers.data} />
              </div>
            </Card>
            <Card>
              <CardHead
                title="Stok pertama (opsional)"
                description="Isi kalau obatnya sudah ada di rak."
              />
              <div className={`${cardBody} grid gap-4 md:grid-cols-3`}>
                <Field label="Jumlah" error={errors.quantity?.message}>
                  <NumberInput {...form.register("quantity")} />
                </Field>
                <Field label="Nomor batch" error={errors.batchNumber?.message}>
                  <Input autoComplete="off" {...form.register("batchNumber")} />
                </Field>
                <Field label="Tanggal kedaluwarsa" error={errors.expiresOn?.message}>
                  <DateInput min={today()} {...form.register("expiresOn")} />
                </Field>
              </div>
            </Card>
            <FormActions>
              <Button type="submit" variant="primary" busy={create.isPending}>
                Simpan obat
              </Button>
              <ButtonLink to="/inventori">Batal</ButtonLink>
            </FormActions>
          </>
        }
        aside={
          <div className="max-xl:hidden">
            <Preview form={form} suppliers={suppliers.data} />
          </div>
        }
      />
      {guard.dialog}
    </form>
  );
}

function Preview({
  form,
  suppliers,
}: {
  form: UseFormReturn<AddForm>;
  suppliers: { id: string; name: string }[];
}) {
  const values = useWatch({ control: form.control });
  const safety = parseQuantity(values.safetyStock ?? "");
  const stock = values.quantity?.trim() ? parseQuantity(values.quantity) : 0;
  const unit = values.unit || "";
  return (
    <Card>
      <CardHead
        title="Pratinjau"
        description="Terisi mengikuti isianmu."
        end={safety > 0 && stock >= 0 ? <StockBadge status={stockStatus(stock, safety)} /> : null}
      />
      <dl className="px-5 pt-2 pb-4">
        <DataRow label="Nama">{values.name || "-"}</DataRow>
        <DataRow label="SKU">
          {values.sku && values.sku !== "MED-" ? values.sku.toUpperCase() : "-"}
        </DataRow>
        <DataRow label="Stok">{stock >= 0 ? `${formatNumber(stock)} ${unit}` : "-"}</DataRow>
        <DataRow label="Batas aman">{safety > 0 ? `${formatNumber(safety)} ${unit}` : "-"}</DataRow>
        <DataRow label="Supplier">
          {suppliers.find((s) => s.id === values.supplierId)?.name ?? "-"}
        </DataRow>
      </dl>
    </Card>
  );
}
