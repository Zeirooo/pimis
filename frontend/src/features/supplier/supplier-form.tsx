import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { medicinesQuery } from "@/api/queries";
import type { Medicine, Supplier } from "@/api/types";
import { ActiveBadge, Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/choice";
import { Field, Input, NumberInput, parseQuantity, SearchInput } from "@/components/ui/field";
import {
  Banner,
  Card,
  cardBody,
  CardHead,
  FormActions,
  PageHead,
  WithAside,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { Modal } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { applyServerErrors } from "@/lib/form-errors";
import { contactSchema } from "./contact-drawer";

const schema = contactSchema.extend({
  name: z.string().trim().min(1, "Isi nama supplier."),
  leadDays: z.string().refine((v) => parseQuantity(v) >= 1, "Isi paling sedikit 1 hari."),
});
type SupplierForm = z.infer<typeof schema>;

export function SupplierFormPage({ supplier }: { supplier?: Supplier }) {
  const navigate = useNavigate();
  const create = useAction("createSupplier");
  const update = useAction("updateSupplier");
  const { data: medicines = [] } = useQuery(medicinesQuery());
  const [added, setAdded] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isDirty, submitCount },
  } = useForm<SupplierForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: supplier?.name ?? "",
      contact: supplier?.contact ?? "",
      email: supplier?.email ?? "",
      phone: supplier?.phone ?? "",
      leadDays: supplier ? String(supplier.leadDays) : "",
    },
  });
  const [name, contact] = useWatch({ control, name: ["name", "contact"] });
  const guard = useLeaveGuard(isDirty || added.length > 0);
  const own = supplier ? medicines.filter((m) => m.supplierId === supplier.id) : [];
  const chosen = [...own, ...medicines.filter((m) => added.includes(m.id))];
  const wrong = submitCount ? Object.keys(errors).length : 0;

  const submit = handleSubmit((values) => {
    setMessage(null);
    const body = { ...values, leadDays: parseQuantity(values.leadDays), medicineIds: added };
    const done = {
      onSuccess: (saved: Supplier) => {
        guard.allow();
        void navigate({ to: "/supplier/$id", params: { id: saved.id } });
        notifyDone(supplier ? "Perubahan disimpan" : "Supplier tersimpan");
      },
      onError: (error: Error) =>
        setMessage(
          applyServerErrors(error, setError, ["name", "contact", "email", "phone", "leadDays"]),
        ),
    };
    if (supplier) update.mutate({ id: supplier.id, ...body }, done);
    else create.mutate(body, done);
  });

  const back = supplier
    ? ({ to: "/supplier/$id", params: { id: supplier.id } } as const)
    : ({ to: "/supplier" } as const);

  return (
    <form noValidate onSubmit={submit}>
      <PageHead
        title={supplier ? `Ubah ${supplier.name}` : "Tambah supplier"}
        subtitle="Kontak dipakai saat mengirim PO. Tanda * wajib diisi."
        back={back}
        barTitle={supplier ? "Ubah supplier" : "Tambah supplier"}
      />
      {wrong || message ? (
        <div role="alert" className="mb-5">
          <Banner
            tone="danger"
            title={message ? "Supplier belum tersimpan" : `${wrong} isian perlu diperbaiki`}
          >
            {message ?? "Periksa isian yang ditandai merah."}
          </Banner>
        </div>
      ) : null}
      <WithAside
        main={
          <>
            <Card>
              <CardHead title="Data supplier" />
              <div className={`${cardBody} grid gap-4 md:grid-cols-2`}>
                <Field
                  label="Nama supplier *"
                  error={errors.name?.message}
                  className="md:col-span-2"
                >
                  <Input autoComplete="off" {...register("name")} />
                </Field>
                <Field label="Nama kontak *" error={errors.contact?.message}>
                  <Input autoComplete="off" {...register("contact")} />
                </Field>
                <Field label="Email *" error={errors.email?.message}>
                  <Input type="email" autoComplete="off" {...register("email")} />
                </Field>
                <Field label="Telepon">
                  <Input type="tel" autoComplete="off" {...register("phone")} />
                </Field>
                <Field
                  label="Waktu kirim rata-rata (hari) *"
                  error={errors.leadDays?.message}
                  hint="Dipakai untuk menghitung perkiraan tiba."
                >
                  <NumberInput {...register("leadDays")} />
                </Field>
              </div>
            </Card>
            <Card>
              <CardHead
                title="Obat yang dipasok"
                description={chosen.length ? `${chosen.length} obat` : "Belum ada obat dipilih."}
                end={
                  <Button size="s" onClick={() => setPicking(true)}>
                    Pilih obat
                  </Button>
                }
              />
              <ul className={`${cardBody} flex flex-wrap gap-2`}>
                {chosen.slice(0, 8).map((m) => (
                  <li key={m.id}>
                    <Badge>{m.name}</Badge>
                  </li>
                ))}
                {chosen.length > 8 ? (
                  <li className="type-label self-center text-muted">{chosen.length - 8} lainnya</li>
                ) : null}
              </ul>
            </Card>
            <FormActions>
              <Button type="submit" variant="primary" busy={create.isPending || update.isPending}>
                {supplier ? "Simpan perubahan" : "Simpan supplier"}
              </Button>
              <ButtonLink {...back}>Batal</ButtonLink>
            </FormActions>
          </>
        }
        aside={
          <Card className="max-xl:hidden">
            <CardHead
              title="Pratinjau"
              description="Tampil saat membuat PO."
              end={<ActiveBadge active />}
            />
            <div className={cardBody}>
              <div className="flex items-center gap-3 rounded-lg border border-line p-4">
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-md bg-subtle"
                >
                  <Building2 className="size-5" />
                </span>
                <span className="min-w-0">
                  <span className="type-small block truncate font-semibold">
                    {name || "Nama supplier"}
                  </span>
                  <span className="type-label block truncate text-muted">
                    {contact || "Nama kontak"}
                  </span>
                </span>
              </div>
            </div>
          </Card>
        }
      />
      {picking ? (
        <PickMedicines
          medicines={medicines}
          locked={own.map((m) => m.id)}
          value={added}
          onClose={() => setPicking(false)}
          onPick={(ids) => {
            setAdded(ids);
            setPicking(false);
          }}
        />
      ) : null}
      {guard.dialog}
    </form>
  );
}

function PickMedicines({
  medicines,
  locked,
  value,
  onClose,
  onPick,
}: {
  medicines: Medicine[];
  locked: string[];
  value: string[];
  onClose: () => void;
  onPick: (ids: string[]) => void;
}) {
  const [ids, setIds] = useState(value);
  const [text, setText] = useState("");
  const list = medicines
    .filter((m) => `${m.name} ${m.sku}`.toLowerCase().includes(text.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Pilih obat yang dipasok"
      description="Obat yang dipilih pindah ke supplier ini. Bisa dipindahkan lagi nanti."
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" onClick={() => onPick(ids)}>
            Pakai {ids.length} obat
          </Button>
        </>
      }
    >
      <div className="[&>*]:w-full">
        <SearchInput label="Cari nama obat atau SKU" value={text} onChange={setText} />
      </div>
      <ul className="mt-3 h-80 divide-y divide-line overflow-y-auto">
        {list.map((m) => {
          const fixed = locked.includes(m.id);
          return (
            <li key={m.id} className="relative flex items-center gap-3 px-1 py-2.5">
              <Checkbox
                id={`pasok-${m.id}`}
                checked={fixed || ids.includes(m.id)}
                disabled={fixed}
                onCheckedChange={(on) =>
                  setIds(on === true ? [...ids, m.id] : ids.filter((x) => x !== m.id))
                }
              />
              <label htmlFor={`pasok-${m.id}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="type-small block font-semibold">{m.name}</span>
                <span className="type-label block text-muted">
                  {fixed ? "Sudah dipasok supplier ini" : (m.supplierName ?? "Belum ada supplier")}
                </span>
              </label>
            </li>
          );
        })}
        {list.length === 0 ? (
          <li className="type-small py-8 text-center text-muted">Tidak ada obat yang cocok.</li>
        ) : null}
      </ul>
    </Modal>
  );
}
