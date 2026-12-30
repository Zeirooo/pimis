import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useRef, useState, type FormEvent } from "react";
import { z } from "zod";
import { actions } from "@/api/actions";
import { ApiError, isMockApi } from "@/api/client";
import { getToken } from "@/api/session";
import type { Session } from "@/api/types";
import { roleLabel, type Role } from "@/domain/roles";
import { Button } from "@/components/ui/button";
import { CheckField } from "@/components/ui/choice";
import { Field, Input, PasswordInput } from "@/components/ui/field";
import { Banner, textLink } from "@/components/ui/layout";
import { AuthLayout } from "@/features/auth/auth-layout";
import { useStartSession } from "@/features/auth/use-session";

/** Hanya alamat di situs ini yang boleh dituju setelah masuk. */
const safePath = (path: string | undefined) => (path && /^\/(?![/\\])/.test(path) ? path : "/");

export const Route = createFileRoute("/login")({
  validateSearch: z.object({
    redirect: z.string().optional().catch(undefined),
    alasan: z.enum(["sesi"]).optional().catch(undefined),
  }),
  beforeLoad: ({ search }) => {
    if (getToken()) throw redirect({ href: safePath(search.redirect), replace: true });
  },
  head: () => ({ meta: [{ title: "Masuk, PIMIS" }] }),
  component: LoginPage,
});

function explain(error: Error): [string, string] {
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 401)
    return ["Nama pengguna atau kata sandi salah", "Periksa ejaan dan huruf besar kecilnya."];
  if (status === 403)
    return ["Akun ini tidak aktif", "Hubungi admin sistem, ext. 104, untuk mengaktifkannya."];
  if (status === 429) return ["Terlalu banyak percobaan", "Tunggu 5 menit, lalu coba lagi."];
  if (isMockApi && status === 0) return ["Data contoh belum siap", error.message];
  return ["PIMIS tidak bisa dihubungi", "Periksa koneksi internetmu, lalu coba lagi."];
}

const roles: Role[] = ["manajer", "staf", "admin"];

function LoginPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const startSession = useStartSession();
  const form = useRef<HTMLFormElement>(null);
  const [remember, setRemember] = useState(false);
  const [errors, setErrors] = useState<{ username?: string; password?: string }>({});

  const open = (session: Session) => {
    startSession(session, remember);
    router.history.replace(safePath(search.redirect));
  };
  const login = useMutation({ mutationFn: actions.login, onSuccess: open });
  const demo = useMutation({ mutationFn: actions.demoLogin, onSuccess: open });
  const error = login.error ?? demo.error;
  const offline =
    error && (!(error instanceof ApiError) || ![401, 403, 429].includes(error.status));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const data = new FormData(form.current!);
    const username = String(data.get("username")).trim();
    const password = String(data.get("password"));
    const next = {
      username: username ? undefined : "Isi nama penggunamu.",
      password: password ? undefined : "Isi kata sandimu.",
    };
    setErrors(next);
    if (next.username || next.password) {
      form
        .current!.querySelector<HTMLInputElement>(
          `[name=${next.username ? "username" : "password"}]`,
        )
        ?.focus();
      return;
    }
    demo.reset();
    login.mutate({ username, password });
  };

  return (
    <AuthLayout title="Masuk ke akunmu" description="Pakai akun yang dibuat admin sistem.">
      {error ? (
        <div role="alert">
          <Banner tone="danger" title={explain(error)[0]}>
            {explain(error)[1]}
          </Banner>
        </div>
      ) : search.alasan === "sesi" ? (
        <Banner title="Sesimu sudah berakhir">Masuk lagi untuk melanjutkan.</Banner>
      ) : null}
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        className="grid gap-4 [@media(max-height:760px)]:gap-3"
      >
        <Field label="Nama pengguna" error={errors.username}>
          <Input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} />
        </Field>
        <Field label="Kata sandi" error={errors.password}>
          <PasswordInput name="password" autoComplete="current-password" />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <CheckField
            label="Tetap masuk di perangkat ini"
            checked={remember}
            onChange={setRemember}
          />
          <Link to="/lupa-kata-sandi" className={textLink}>
            Lupa kata sandi?
          </Link>
        </div>
        <Button type="submit" variant="primary" size="l" busy={login.isPending}>
          {login.isPending ? "Memeriksa akun" : offline ? "Coba masuk lagi" : "Masuk"}
        </Button>
      </form>
      <p className="type-label text-muted">Belum punya akun? Hubungi admin sistem, ext. 104.</p>
      {isMockApi ? (
        <div className="grid gap-3 border-t border-line pt-5 [@media(max-height:760px)]:pt-3">
          <div>
            <h2 className="type-small font-semibold">Coba dengan akun contoh</h2>
            <p className="type-label text-muted">
              Isinya data contoh, bukan catatan rumah sakit. Perubahanmu hanya tersimpan di browser
              ini.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {roles.map((role) => (
              <Button
                key={role}
                busy={demo.isPending && demo.variables === role}
                disabled={demo.isPending || login.isPending}
                onClick={() => {
                  login.reset();
                  demo.mutate(role);
                }}
                className="px-2"
              >
                {roleLabel[role].split(" ")[0]}
              </Button>
            ))}
          </div>
        </div>
      ) : null}
    </AuthLayout>
  );
}
