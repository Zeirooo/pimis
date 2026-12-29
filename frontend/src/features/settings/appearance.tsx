import { useState } from "react";
import { useAction } from "@/api/actions";
import { isMockApi } from "@/api/client";
import { Button } from "@/components/ui/button";
import { RadioCard, RadioGroup, Switch } from "@/components/ui/choice";
import { Card, cardBody, CardHead } from "@/components/ui/layout";
import { Confirm } from "@/components/ui/overlay";
import { notifyDone } from "@/components/ui/toast";
import { setPreferences, usePreferences, type Theme } from "@/lib/preferences";

export function AppearanceSettings() {
  const { theme, reduceMotion } = usePreferences();
  return (
    <>
      <Card>
        <CardHead title={<span id="judul-tema">Tema</span>} />
        <div className={cardBody}>
          <RadioGroup
            aria-labelledby="judul-tema"
            value={theme}
            onValueChange={(value) => setPreferences({ theme: value as Theme })}
            className="grid gap-3"
          >
            <RadioCard value="terang" title="Terang" description="Latar putih" />
            <RadioCard value="gelap" title="Gelap" description="Nyaman untuk shift malam" />
            <RadioCard value="perangkat" title="Ikuti perangkat" description="Berganti otomatis" />
          </RadioGroup>
        </div>
      </Card>
      <Card>
        <CardHead title="Gerakan" />
        <div className={`${cardBody} flex items-center justify-between gap-4`}>
          <label htmlFor="kurangi-animasi" className="cursor-pointer">
            <span className="type-small block font-semibold">Kurangi animasi</span>
            <span className="type-label block text-muted">
              Tanpa gerakan geser, halaman hanya memudar
            </span>
          </label>
          <Switch
            id="kurangi-animasi"
            checked={reduceMotion}
            onCheckedChange={(value) => {
              setPreferences({ reduceMotion: value });
              notifyDone(value ? "Animasi dikurangi" : "Animasi dinyalakan lagi");
            }}
          />
        </div>
      </Card>
      {isMockApi ? <DemoData /> : null}
    </>
  );
}

/** Hanya ada selama aplikasi memakai data contoh. */
function DemoData() {
  const reset = useAction("resetDemo");
  const [ask, setAsk] = useState<"contoh" | "kosong" | null>(null);
  const blank = ask === "kosong";
  return (
    <Card>
      <CardHead
        title="Data contoh"
        description="Semua angka di aplikasi ini contoh dan hanya tersimpan di browser ini. Tanggalnya ikut bergeser setiap hari supaya selalu terasa baru."
      />
      <div className={`${cardBody} flex flex-wrap gap-2.5`}>
        <Button onClick={() => setAsk("contoh")}>Kembalikan data contoh</Button>
        <Button onClick={() => setAsk("kosong")}>Mulai dengan data kosong</Button>
      </div>
      <Confirm
        open={ask !== null}
        onOpenChange={(open) => !open && setAsk(null)}
        title={blank ? "Mulai dengan data kosong?" : "Kembalikan data contoh?"}
        description="Semua perubahan yang kamu buat di browser ini hilang."
        confirmLabel={blank ? "Kosongkan" : "Kembalikan"}
        tone="danger"
        busy={reset.isPending}
        error={reset.error?.message}
        onConfirm={() =>
          reset.mutate(blank, {
            onSuccess: () => {
              setAsk(null);
              notifyDone(blank ? "Data dikosongkan" : "Data contoh dikembalikan");
            },
          })
        }
      />
    </Card>
  );
}
