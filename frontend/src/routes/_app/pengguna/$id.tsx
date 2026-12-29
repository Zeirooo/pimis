import { lowerFirst } from "@/domain/format";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { useState } from "react";
import { useAction } from "@/api/actions";
import { ApiError } from "@/api/client";
import { userQuery } from "@/api/queries";
import type { User } from "@/api/types";
import { NotFound } from "@/components/shell/states";
import { useUser } from "@/components/shell/use-user";
import { ActiveBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import {
  Banner,
  Card,
  cardBody,
  CardHead,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
  textLink,
  WithAside,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { Confirm } from "@/components/ui/overlay";
import { notifyDone, notifyError } from "@/components/ui/toast";
import { RoleChoice } from "@/features/settings/role-choice";
import { formatRelative } from "@/domain/dates";
import { roleLabel } from "@/domain/roles";

export const Route = createFileRoute("/_app/pengguna/$id")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Detail pengguna, PIMIS" }] }),
  component: UserPage,
});

function UserPage() {
  const { id } = Route.useParams();
  const { data, error, refetch } = useQuery(userQuery(id));
  if (error instanceof ApiError && error.status === 404) return <NotFound />;
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={4} />;
  return <Detail key={id} account={data} />;
}

function Detail({ account }: { account: User }) {
  const me = useUser();
  const self = me.id === account.id;
  const update = useAction("updateUser");
  const activate = useAction("updateUser");
  const sendLink = useAction("sendPasswordLink");
  const [role, setRole] = useState(account.role);
  const [username, setUsername] = useState(account.username);
  const [email, setEmail] = useState(account.email);
  const [ask, setAsk] = useState<"nonaktif" | "tautan" | null>(null);
  const dirty = role !== account.role || username !== account.username || email !== account.email;
  const guard = useLeaveGuard(dirty);
  const fields = update.error instanceof ApiError ? update.error.fields : undefined;

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        update.mutate(
          { id: account.id, role, username: username.trim(), email: email.trim() },
          {
            onSuccess: (saved) => {
              setUsername(saved.username);
              setEmail(saved.email);
              notifyDone("Perubahan disimpan");
            },
          },
        );
      }}
    >
      <PageHead
        title={account.name}
        subtitle={`${roleLabel[account.role]}, ${account.lastLoginAt ? `terakhir masuk ${lowerFirst(formatRelative(account.lastLoginAt))}` : "belum pernah masuk"}`}
        back={{ to: "/pengguna" }}
        barTitle="Detail pengguna"
        actions={
          <>
            {self ? null : account.active ? (
              <Button onClick={() => setAsk("nonaktif")}>Nonaktifkan akun</Button>
            ) : (
              <Button
                busy={activate.isPending}
                onClick={() =>
                  activate.mutate(
                    { id: account.id, active: true },
                    {
                      onSuccess: () => notifyDone("Akun diaktifkan"),
                      onError: (error) => notifyError(error.message),
                    },
                  )
                }
              >
                Aktifkan akun
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={!dirty} busy={update.isPending}>
              Simpan perubahan
            </Button>
          </>
        }
      />
      <Stack>
        {account.active ? null : (
          <Banner tone="neutral" title="Akun ini nonaktif">
            Pemiliknya tidak bisa masuk. Riwayat transaksinya tetap tersimpan.
          </Banner>
        )}
        {account.passwordRequestedAt ? (
          <Banner tone="warning" title="Kata sandi baru diminta">
            Diminta {lowerFirst(formatRelative(account.passwordRequestedAt))}. Kirim tautannya dari
            bagian Kata sandi.
          </Banner>
        ) : null}
        {update.error && !Object.keys(fields ?? {}).length ? (
          <div role="alert">
            <Banner tone="danger" title="Perubahan belum tersimpan">
              {update.error.message}
            </Banner>
          </div>
        ) : null}
        <WithAside
          main={
            <Card>
              <CardHead
                title={<span id="judul-peran">Peran</span>}
                description={
                  self
                    ? "Peran akunmu sendiri hanya bisa diubah admin lain."
                    : "Menentukan menu yang bisa dibuka."
                }
              />
              <div className={cardBody}>
                <RoleChoice
                  labelledBy="judul-peran"
                  value={role}
                  onChange={setRole}
                  disabled={self}
                />
                <p className="mt-4">
                  <Link to="/pengguna/hak-akses" className={textLink}>
                    Lihat hak akses
                  </Link>
                </p>
              </div>
            </Card>
          }
          aside={
            <>
              <Card>
                <CardHead title="Akun" end={<ActiveBadge active={account.active} />} />
                <div className={`${cardBody} grid gap-4`}>
                  <Field label="Nama pengguna" error={fields?.username}>
                    <Input
                      autoCapitalize="none"
                      autoComplete="off"
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                    />
                  </Field>
                  <Field label="Email" error={fields?.email}>
                    <Input
                      type="email"
                      autoComplete="off"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                    />
                  </Field>
                </div>
              </Card>
              <Card>
                <CardHead
                  title="Kata sandi"
                  description="Kirim tautan untuk membuat kata sandi baru. Berlaku 24 jam."
                />
                <div className={cardBody}>
                  <Button
                    icon={<KeyRound />}
                    disabled={!account.active}
                    onClick={() => setAsk("tautan")}
                  >
                    Kirim tautan
                  </Button>
                </div>
              </Card>
            </>
          }
        />
      </Stack>
      <Confirm
        open={ask === "nonaktif"}
        onOpenChange={(open) => !open && setAsk(null)}
        title="Nonaktifkan akun ini?"
        description="Pemiliknya langsung keluar dari semua perangkat."
        confirmLabel="Nonaktifkan"
        tone="danger"
        busy={activate.isPending}
        error={activate.error?.message}
        onConfirm={() =>
          activate.mutate(
            { id: account.id, active: false },
            {
              onSuccess: () => {
                setAsk(null);
                notifyDone("Akun dinonaktifkan");
              },
            },
          )
        }
      >
        <p className="type-small">
          Catatan transaksinya tetap tersimpan. Akun bisa diaktifkan lagi kapan saja.
        </p>
      </Confirm>
      <Confirm
        open={ask === "tautan"}
        onOpenChange={(open) => !open && setAsk(null)}
        title="Kirim tautan kata sandi?"
        description="Tautan dikirim ke email pemilik akun dan berlaku 24 jam."
        confirmLabel="Kirim tautan"
        busy={sendLink.isPending}
        error={sendLink.error?.message}
        onConfirm={() =>
          sendLink.mutate(account.id, {
            onSuccess: () => {
              setAsk(null);
              notifyDone("Tautan kata sandi dikirim");
            },
          })
        }
      >
        <p className="type-small">Kata sandi lama tetap berlaku sampai yang baru dibuat.</p>
      </Confirm>
      {guard.dialog}
    </form>
  );
}
