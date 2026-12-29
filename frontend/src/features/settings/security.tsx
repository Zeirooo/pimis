import { lowerFirst } from "@/domain/format";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { Monitor, Smartphone } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { isMockApi } from "@/api/client";
import { devicesQuery } from "@/api/queries";
import type { DeviceSession } from "@/api/types";
import { useUser } from "@/components/shell/use-user";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, PasswordInput } from "@/components/ui/field";
import { Banner, Card, cardBody, CardHead, LoadError } from "@/components/ui/layout";
import { Confirm } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { formatRelative } from "@/domain/dates";
import { applyServerErrors } from "@/lib/form-errors";

const schema = z
  .object({
    current: z.string().min(1, "Isi kata sandimu sekarang."),
    next: z.string().min(12, "Minimal 12 karakter."),
    repeat: z.string(),
  })
  .refine((v) => v.next === v.repeat, {
    path: ["repeat"],
    message: "Belum sama dengan kata sandi baru.",
  });
type PasswordForm = z.infer<typeof schema>;

export function SecuritySettings() {
  return (
    <>
      <ChangePassword />
      <Devices />
    </>
  );
}

function ChangePassword() {
  const user = useUser();
  const change = useAction("changePassword");
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<PasswordForm>({
    resolver: zodResolver(schema),
    defaultValues: { current: "", next: "", repeat: "" },
  });
  const submit = handleSubmit(({ current, next }) => {
    setMessage(null);
    change.mutate(
      { current, next },
      {
        onSuccess: () => {
          reset();
          notifyDone("Kata sandi diganti");
        },
        onError: (error) => setMessage(applyServerErrors(error, setError, ["current", "next"])),
      },
    );
  });
  return (
    <Card>
      <CardHead
        title="Ganti kata sandi"
        description="Kamu tetap masuk di perangkat ini. Perangkat lain perlu masuk ulang."
      />
      <form noValidate onSubmit={submit} className={`${cardBody} grid gap-4`}>
        {isMockApi ? (
          <Banner tone="info" title="Ini data contoh">
            Akun contoh tidak punya kata sandi sungguhan. Jangan pakai kata sandi aslimu di sini.
          </Banner>
        ) : null}
        {message ? (
          <p role="alert" className="type-small text-fg-danger">
            {message}
          </p>
        ) : null}
        {/* Membantu pengelola kata sandi menyimpan ke akun yang benar. */}
        <input type="text" autoComplete="username" value={user.username} readOnly hidden />
        <Field label="Kata sandi sekarang" error={errors.current?.message}>
          <PasswordInput autoComplete="current-password" {...register("current")} />
        </Field>
        <Field label="Kata sandi baru" hint="Minimal 12 karakter." error={errors.next?.message}>
          <PasswordInput autoComplete="new-password" {...register("next")} />
        </Field>
        <Field label="Ulangi kata sandi baru" error={errors.repeat?.message}>
          <PasswordInput autoComplete="new-password" {...register("repeat")} />
        </Field>
        <div>
          <Button type="submit" variant="primary" busy={change.isPending} className="max-md:w-full">
            Ganti kata sandi
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Devices() {
  const { data, error, refetch } = useQuery(devicesQuery());
  const remove = useAction("removeDevice");
  const [asked, setAsked] = useState<DeviceSession | null>(null);
  return (
    <Card>
      <CardHead title="Perangkat yang masuk" />
      <div className={cardBody}>
        {error ? <LoadError error={error} onRetry={refetch} /> : null}
        {data?.length === 0 ? (
          <p className="type-small text-muted">Hanya perangkat ini yang sedang masuk.</p>
        ) : null}
        <ul className="divide-y divide-line">
          {data?.map((device) => {
            const Icon = /android|iphone/i.test(device.name) ? Smartphone : Monitor;
            return (
              <li key={device.id} className="flex min-h-14 items-center gap-3 py-2.5">
                <Icon aria-hidden className="size-5 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="type-small font-semibold">{device.name}</p>
                  {device.current ? null : (
                    <p className="type-label text-muted">{formatRelative(device.lastUsedAt)}</p>
                  )}
                </div>
                {device.current ? (
                  <Badge tone="success">Perangkat ini</Badge>
                ) : (
                  <Button size="s" onClick={() => setAsked(device)}>
                    Keluarkan
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
      <Confirm
        open={asked !== null}
        onOpenChange={(open) => !open && setAsked(null)}
        title={`Keluarkan ${asked?.name ?? "perangkat"}?`}
        description="Perangkat itu perlu masuk lagi dengan kata sandi."
        confirmLabel="Keluarkan"
        tone="danger"
        busy={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          asked &&
          remove.mutate(asked.id, {
            onSuccess: () => {
              setAsked(null);
              notifyDone(`${asked.name} dikeluarkan`);
            },
          })
        }
      >
        <p className="type-small">
          Terakhir dipakai {asked ? lowerFirst(formatRelative(asked.lastUsedAt)) : ""}.
        </p>
      </Confirm>
    </Card>
  );
}
