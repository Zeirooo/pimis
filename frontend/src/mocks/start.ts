let ready: Promise<void> | null = null;

/** Nyalakan API tiruan sebelum permintaan pertama. Tidak ikut terunduh kalau API asli dipakai. */
export function startMockApi(): Promise<void> {
  ready ??= (async () => {
    if (!("serviceWorker" in navigator)) {
      throw new Error(
        "Mode data contoh butuh localhost atau HTTPS, dan tidak jalan di jendela penyamaran Firefox.",
      );
    }
    try {
      const { worker } = await import("./browser");
      await worker.start({ quiet: true, onUnhandledFrame: "bypass" });
    } catch {
      throw new Error("Data contoh belum bisa disiapkan. Muat ulang halaman ini.");
    }
  })();
  ready.catch(() => {
    ready = null;
  });
  return ready;
}
