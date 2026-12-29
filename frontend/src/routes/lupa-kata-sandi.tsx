import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useState, type FormEvent } from "react";
import { actions } from "@/api/actions";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Banner, textLink } from "@/components/ui/layout";
import { AuthLayout } from "@/features/auth/auth-layout";

export const Route = createFileRoute("/lupa-kata-sandi")({
  head: () => ({ meta: [{ title: "Lupa kata sandi, PIMIS" }] }),
  component: ForgotPage,
});

function ForgotPage() {
  const [username, setUsername] = useState("");
  const [empty, setEmpty] = useState(false);
  const request = useMutation({ mutationFn: actions.forgotPassword });

  if (request.isSuccess) {
    return (
      <AuthLayout
        title="Permintaan terkirim"
        description="Kalau nama penggunanya terdaftar, admin sistem akan mengirim tautan untuk membuat kata sandi baru."
      >
        <Banner title="Perlu segera masuk?">
          Hubungi admin sistem, ext. 104. Sebutkan nama penggunamu: {request.variables}.
        </Banner>
        <ButtonLink to="/login" size="l" variant="primary">
          Kembali ke halaman masuk
        </ButtonLink>
      </AuthLayout>
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setEmpty(!username.trim());
    if (username.trim()) request.mutate(username.trim());
  };
  return (
    <AuthLayout
      title="Lupa kata sandi"
      description="Admin sistem akan mengirim tautan untuk membuat kata sandi baru."
    >
      {request.error ? (
        <div role="alert">
          <Banner tone="danger" title="Permintaan belum terkirim">
            {request.error.message}
          </Banner>
        </div>
      ) : null}
      <form noValidate onSubmit={submit} className="grid gap-4">
        <Field label="Nama pengguna" error={empty ? "Isi nama penggunamu." : undefined}>
          <Input
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="primary" size="l" busy={request.isPending}>
          Kirim permintaan
        </Button>
      </form>
      <Link to="/login" className={`${textLink} inline-flex min-h-11 items-center gap-2`}>
        <ArrowLeft className="size-[18px]" aria-hidden />
        Kembali ke halaman masuk
      </Link>
    </AuthLayout>
  );
}
