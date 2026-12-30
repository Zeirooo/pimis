import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { SearchX, UserPlus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { useAction } from "@/api/actions";
import { usersQuery } from "@/api/queries";
import type { User } from "@/api/types";
import { Avatar } from "@/components/shell/avatar";
import { ActiveBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Chips } from "@/components/ui/choice";
import { Field, Input, SearchInput } from "@/components/ui/field";
import { Card, EmptyState, LoadError, PageHead, PageSkeleton } from "@/components/ui/layout";
import { Modal } from "@/components/ui/overlay";
import {
  Chevron,
  List,
  ListRow,
  RowLink,
  Table,
  Td,
  Th,
  ThAction,
  THead,
  Tr,
} from "@/components/ui/table";
import { notifyDone } from "@/components/ui/toast";
import { RoleChoice } from "@/features/settings/role-choice";
import { formatRelative } from "@/domain/dates";
import { firstName, lowerFirst } from "@/domain/format";
import { roleLabel } from "@/domain/roles";
import { applyServerErrors } from "@/lib/form-errors";

export const Route = createFileRoute("/_app/pengguna/")({
  validateSearch: z.object({
    q: z.string().optional().catch(undefined),
    tampil: z.enum(["manajer", "staf", "admin", "nonaktif"]).optional().catch(undefined),
    undang: z.boolean().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Pengguna, PIMIS" }] }),
  component: UsersPage,
});

const lastLogin = (user: User) =>
  user.lastLoginAt ? formatRelative(user.lastLoginAt) : "Belum pernah";

function UsersPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data, error, refetch } = useQuery(usersQuery());
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={8} />;

  const active = data.filter((u) => u.active).length;
  const text = search.q?.trim().toLowerCase() ?? "";
  const list = data
    .filter(
      (u) =>
        (!search.tampil ||
          (search.tampil === "nonaktif" ? !u.active : u.active && u.role === search.tampil)) &&
        `${u.name} ${u.username}`.toLowerCase().includes(text),
    )
    .sort(
      (a, b) =>
        Number(b.active) - Number(a.active) ||
        (b.lastLoginAt ?? "").localeCompare(a.lastLoginAt ?? ""),
    );

  return (
    <>
      <PageHead
        title="Pengguna"
        subtitle={`${data.length} akun: ${active} aktif, ${data.length - active} nonaktif.`}
        actions={
          <>
            <ButtonLink to="/pengguna/hak-akses">Lihat hak akses</ButtonLink>
            <Button
              variant="primary"
              icon={<UserPlus />}
              onClick={() => navigate({ search: { ...search, undang: true } })}
            >
              Undang pengguna
            </Button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchInput
          label="Cari nama"
          value={search.q ?? ""}
          onChange={(q) => navigate({ search: { ...search, q: q || undefined }, replace: true })}
        />
        <Chips
          label="Saring pengguna"
          className="max-md:w-[calc(100%+32px)]"
          value={search.tampil ?? "semua"}
          onChange={(value) =>
            navigate({
              search: { ...search, tampil: value === "semua" ? undefined : value },
              replace: true,
            })
          }
          options={[
            { value: "semua", label: "Semua" },
            { value: "manajer", label: "Manajer" },
            { value: "staf", label: "Staf" },
            { value: "admin", label: "Admin" },
            { value: "nonaktif", label: "Nonaktif" },
          ]}
        />
      </div>
      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <EmptyState
            icon={<SearchX />}
            title="Pengguna tidak ditemukan"
            action={
              <Button onClick={() => navigate({ search: {}, replace: true })}>Hapus filter</Button>
            }
          >
            Periksa ejaannya, atau pilih peran lain.
          </EmptyState>
        ) : (
          <>
            <Table label="Daftar pengguna">
              <THead>
                <Th className="w-2/5">Nama</Th>
                <Th>Peran</Th>
                <Th>Terakhir masuk</Th>
                <Th>Status</Th>
                <ThAction />
              </THead>
              <tbody>
                {list.map((u) => (
                  <Tr key={u.id}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar name={u.name} photo={u.photo} soft />
                        <div className="min-w-0">
                          <RowLink to="/pengguna/$id" params={{ id: u.id }} title={u.name} />
                          <span className="type-label block text-muted">{u.username}</span>
                        </div>
                      </div>
                    </Td>
                    <Td>{roleLabel[u.role]}</Td>
                    <Td className="text-muted">{lastLogin(u)}</Td>
                    <Td>
                      <ActiveBadge active={u.active} />
                    </Td>
                    <Td>
                      <Chevron />
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
            <List>
              {list.map((u) => (
                <ListRow
                  key={u.id}
                  title={<RowLink to="/pengguna/$id" params={{ id: u.id }} title={u.name} />}
                  detail={`${roleLabel[u.role]}, ${lowerFirst(lastLogin(u))}`}
                  end={<ActiveBadge active={u.active} />}
                />
              ))}
            </List>
          </>
        )}
      </Card>
      {search.undang ? (
        <InviteUser
          onClose={() => navigate({ search: { ...search, undang: undefined }, replace: true })}
        />
      ) : null}
    </>
  );
}

const schema = z.object({
  name: z.string().trim().min(1, "Isi nama lengkap."),
  username: z
    .string()
    .trim()
    .regex(/^[a-z0-9._]{3,}$/, "Paling sedikit 3 huruf kecil, angka, atau titik."),
  email: z
    .string()
    .trim()
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Tulis alamat email lengkap."),
  role: z.enum(["staf", "manajer", "admin"]),
});
type InviteForm = z.infer<typeof schema>;

function InviteUser({ onClose }: { onClose: () => void }) {
  const invite = useAction("inviteUser");
  const [message, setMessage] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, dirtyFields },
  } = useForm<InviteForm>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", username: "", email: "", role: "staf" },
  });
  const submit = handleSubmit((values) =>
    invite.mutate(values, {
      onSuccess: () => {
        onClose();
        notifyDone(`Undangan dikirim ke ${firstName(values.name)}`);
      },
      onError: (error) =>
        setMessage(applyServerErrors(error, setError, ["name", "username", "email", "role"])),
    }),
  );
  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Undang pengguna"
      description="Undangan dikirim lewat email. Penerima membuat kata sandinya sendiri saat pertama masuk."
      footer={
        <>
          <Button onClick={onClose}>Batal</Button>
          <Button variant="primary" busy={invite.isPending} onClick={submit}>
            Kirim undangan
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
        <Field label="Nama lengkap" error={errors.name?.message}>
          <Input
            autoComplete="off"
            {...register("name", {
              // Usulkan nama pengguna selama belum diketik sendiri.
              onChange: (event) => {
                if (dirtyFields.username) return;
                const words = String(event.target.value)
                  .toLowerCase()
                  .replace(/[^a-z0-9 ]/g, "")
                  .split(" ")
                  .filter(Boolean);
                setValue("username", words.slice(0, 2).join("."));
              },
            })}
          />
        </Field>
        <Field label="Nama pengguna" error={errors.username?.message}>
          <Input autoComplete="off" autoCapitalize="none" {...register("username")} />
        </Field>
        <Field label="Email" error={errors.email?.message} hint="Tautan undangan berlaku 3 hari.">
          <Input type="email" autoComplete="off" {...register("email")} />
        </Field>
        <div>
          <p id="peran-undangan" className="type-label mb-1.5 font-semibold">
            Peran
          </p>
          <Controller
            control={control}
            name="role"
            render={({ field }) => (
              <RoleChoice
                labelledBy="peran-undangan"
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}
