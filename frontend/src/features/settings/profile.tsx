import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { Avatar } from "@/components/shell/avatar";
import { useUser } from "@/components/shell/use-user";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Card } from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { Modal } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { initials } from "@/domain/format";
import { roleLabel } from "@/domain/roles";
import { applyServerErrors } from "@/lib/form-errors";

const schema = z.object({
  name: z.string().trim().min(1, "Isi namamu."),
  phone: z.string().trim(),
  email: z
    .string()
    .trim()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Tulis alamat email lengkap."),
});
type ProfileForm = z.infer<typeof schema>;

export function ProfileSettings() {
  const user = useUser();
  const update = useAction("updateMe");
  const [message, setMessage] = useState<string | null>(null);
  const [photo, setPhoto] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileForm>({
    resolver: zodResolver(schema),
    defaultValues: { name: user.name, phone: user.phone, email: user.email },
  });
  const guard = useLeaveGuard(isDirty);
  const submit = handleSubmit((values) => {
    setMessage(null);
    update.mutate(values, {
      onSuccess: () => {
        reset(values);
        notifyDone("Profil disimpan");
      },
      onError: (error) =>
        setMessage(applyServerErrors(error, setError, ["name", "phone", "email"])),
    });
  });

  return (
    <Card className="p-5 max-md:p-4">
      <div className="mb-5 flex items-center gap-3">
        <Avatar name={user.name} photo={user.photo} className="size-11" />
        <div className="min-w-0 flex-1">
          <p className="type-small font-semibold">{user.name}</p>
          <p className="type-label text-muted">{roleLabel[user.role]}</p>
        </div>
        <Button size="s" onClick={() => setPhoto(true)}>
          Ganti foto
        </Button>
      </div>
      <form noValidate onSubmit={submit} className="grid gap-4 md:grid-cols-2">
        {message ? (
          <p role="alert" className="type-small text-fg-danger md:col-span-2">
            {message}
          </p>
        ) : null}
        <Field label="Nama lengkap" error={errors.name?.message} className="md:col-span-2">
          <Input autoComplete="name" {...register("name")} />
        </Field>
        <Field
          label="Nama pengguna"
          hint="Terkunci karena tercatat di setiap transaksi. Admin bisa menggantinya."
        >
          <Input readOnly value={user.username} className="bg-subtle" />
        </Field>
        <Field label="Telepon" error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" {...register("phone")} />
        </Field>
        <Field label="Email" error={errors.email?.message} className="md:col-span-2">
          <Input type="email" autoComplete="email" {...register("email")} />
        </Field>
        <div className="md:col-span-2">
          <Button type="submit" variant="primary" busy={update.isPending} className="max-md:w-full">
            Simpan perubahan
          </Button>
        </div>
      </form>
      {photo ? <ChangePhoto onClose={() => setPhoto(false)} /> : null}
      {guard.dialog}
    </Card>
  );
}

/** Perkecil foto di browser supaya yang disimpan hanya beberapa kilobyte. */
async function squarePhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  canvas
    .getContext("2d")!
    .drawImage(
      image,
      (image.width - side) / 2,
      (image.height - side) / 2,
      side,
      side,
      0,
      0,
      192,
      192,
    );
  image.close();
  return canvas.toDataURL("image/jpeg", 0.85);
}

function ChangePhoto({ onClose }: { onClose: () => void }) {
  const user = useUser();
  const update = useAction("updateMe");
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState(user.photo);
  const [error, setError] = useState("");
  useEffect(() => setError(""), [photo]);

  const choose = async (file?: File) => {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type))
      return setError("Pakai file JPG atau PNG.");
    if (file.size > 2 * 1024 * 1024)
      return setError("Fotonya lebih dari 2 MB. Pilih yang lebih kecil.");
    try {
      setPhoto(await squarePhoto(file));
    } catch {
      setError("Foto ini tidak bisa dibuka. Coba file lain.");
    }
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Ganti foto profil"
      description="JPG atau PNG, paling besar 2 MB."
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button
            variant="primary"
            disabled={photo === user.photo}
            busy={update.isPending}
            onClick={() =>
              update.mutate(
                { photo },
                {
                  onSuccess: () => {
                    onClose();
                    notifyDone(photo ? "Foto diganti" : "Foto dihapus");
                  },
                  onError: (e) => setError(e.message),
                },
              )
            }
          >
            {photo ? "Pakai foto" : "Simpan"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-line-input px-4 py-7 text-center">
        <Avatar name={user.name} photo={photo} className="type-h2 size-20" />
        <div className="flex flex-wrap justify-center gap-2.5">
          <Button onClick={() => input.current?.click()}>Pilih foto</Button>
          {photo ? (
            <Button variant="quiet" onClick={() => setPhoto(null)}>
              Hapus foto
            </Button>
          ) : null}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png"
          aria-label="Pilih foto dari perangkatmu"
          className="sr-only"
          tabIndex={-1}
          onChange={(event) => {
            void choose(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>
      {error ? (
        <p role="alert" className="type-label mt-3 text-fg-danger">
          {error}
        </p>
      ) : (
        <p className="type-label mt-3 text-muted">
          Tanpa foto, inisial {initials(user.name)} yang tampil.
        </p>
      )}
    </Modal>
  );
}
