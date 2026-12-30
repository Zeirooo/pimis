import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useAction } from "@/api/actions";
import type { Supplier } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Drawer } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { applyServerErrors } from "@/lib/form-errors";

export const contactSchema = z.object({
  contact: z.string().trim().min(1, "Isi nama kontak."),
  email: z
    .string()
    .trim()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Tulis alamat lengkap, contoh nama@supplier.id."),
  phone: z.string().trim(),
});
type ContactForm = z.infer<typeof contactSchema>;

/** Isi kontak tanpa meninggalkan PO yang sedang dibuat. */
export function ContactDrawer({ supplier, onClose }: { supplier: Supplier; onClose: () => void }) {
  const update = useAction("updateSupplier");
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      contact: supplier.contact ?? "",
      email: supplier.email ?? "",
      phone: supplier.phone ?? "",
    },
  });
  const submit = handleSubmit((values) =>
    update.mutate(
      { id: supplier.id, ...values },
      {
        onSuccess: () => {
          onClose();
          notifyDone("Kontak tersimpan");
        },
        onError: (error) =>
          setMessage(applyServerErrors(error, setError, ["contact", "email", "phone"])),
      },
    ),
  );
  return (
    <Drawer
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Isi kontak ${supplier.name}`}
      description="Dipakai saat mengirim PO."
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" busy={update.isPending} onClick={submit}>
            Simpan kontak
          </Button>
        </>
      }
    >
      <form noValidate onSubmit={submit} className="grid gap-4">
        {message ? (
          <p role="alert" className="type-small text-fg-danger">
            {message}
          </p>
        ) : null}
        <Field label="Nama kontak" error={errors.contact?.message}>
          <Input autoComplete="off" {...register("contact")} />
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <Input type="email" autoComplete="off" {...register("email")} />
        </Field>
        <Field label="Telepon (opsional)">
          <Input type="tel" autoComplete="off" {...register("phone")} />
        </Field>
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}
