import type { PostHog } from "posthog-js";
import type { Role } from "@/domain/roles";

/**
 * PostHog mati sampai VITE_POSTHOG_KEY diisi. Yang dikirim hanya halaman yang dibuka,
 * nama tindakan, peran pengguna, dan jenis error. Nama orang, nama obat, jumlah stok, harga,
 * dan isi formulir tidak pernah dikirim.
 */
export type EventName =
  | "masuk"
  | "keluar"
  | "stok dicatat"
  | "catatan dikoreksi"
  | "hitung stok disimpan"
  | "batch dipisahkan"
  | "obat ditambah"
  | "obat diunggah"
  | "PO dibuat"
  | "PO dibuat dari saran"
  | "PO disetujui"
  | "PO ditolak"
  | "PO dikirim"
  | "barang diterima"
  | "supplier ditambah"
  | "pengguna diundang"
  | "laporan dicetak";

const key = import.meta.env.VITE_POSTHOG_KEY as string | undefined;
const host =
  (import.meta.env.VITE_POSTHOG_HOST as string | undefined) || "https://eu.i.posthog.com";

let client: PostHog | null = null;
let queue: ((posthog: PostHog) => void)[] = [];
let started = false;

/** Properti bawaan yang boleh ikut. Selain ini dibuang sebelum dikirim. */
const allowed = new Set([
  "token",
  "distinct_id",
  "$device_id",
  "$session_id",
  "$window_id",
  "$insert_id",
  "$time",
  "$lib",
  "$lib_version",
  "$browser",
  "$browser_version",
  "$os",
  "$device_type",
  "$screen_height",
  "$screen_width",
  "$process_person_profile",
  "$exception_level",
  "halaman",
  "peran",
  "jenis",
  "status",
]);

/** Buang semua yang tidak ada di daftar, termasuk alamat lengkap dan judul halaman. */
export function onlyAllowed(properties: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(properties).filter(([name]) => allowed.has(name)));
}

function withClient(run: (posthog: PostHog) => void): void {
  if (!key || typeof window === "undefined") return;
  if (client) run(client);
  else queue.push(run);
}

export async function startAnalytics(): Promise<void> {
  if (!key || started || typeof window === "undefined") return;
  started = true;
  try {
    const { posthog } = await import("posthog-js");
    posthog.init(key, {
      api_host: host,
      defaults: "2026-08-30",
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      capture_heatmaps: false,
      capture_dead_clicks: false,
      capture_exceptions: false,
      capture_performance: false,
      disable_session_recording: true,
      disable_surveys: true,
      advanced_disable_flags: true,
      disable_external_dependency_loading: true,
      person_profiles: "never",
      before_send: (event) =>
        event && {
          ...event,
          properties: onlyAllowed(event.properties) as typeof event.properties,
          $set: undefined,
          $set_once: undefined,
        },
    });
    client = posthog;
    for (const run of queue) run(posthog);
  } catch {
    // Diblokir pemblokir iklan atau jaringan: aplikasi tetap jalan seperti biasa.
  }
  queue = [];
}

/** `route` adalah pola alamat, misalnya "/inventori/$id", bukan alamat aslinya. */
export const trackPage = (route: string) =>
  withClient((p) => p.capture("halaman dibuka", { halaman: route }));

export const track = (event: EventName) => withClient((p) => p.capture(event));

export const setRole = (role: Role | null) =>
  withClient((p) => (role ? p.register({ peran: role }) : p.unregister("peran")));

/** Pesan error bisa memuat nama obat, jadi yang dikirim hanya jenis dan kodenya. */
export const trackError = (error: unknown) =>
  withClient((p) =>
    p.capture("error", {
      jenis: error instanceof Error ? error.name : "tidak dikenal",
      status: (error as { status?: number })?.status ?? null,
    }),
  );
