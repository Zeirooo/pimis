import "@fontsource-variable/bricolage-grotesque/index.css";
import "@fontsource-variable/hanken-grotesk/index.css";
import "@fontsource/dm-mono/400.css";
import type { QueryClient } from "@tanstack/react-query";
import {
  ClientOnly,
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useRouter,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { startAnalytics, trackPage } from "@/analytics";
import { Toaster } from "@/components/ui/toast";
import { applyPreferences, themeScript, watchDeviceTheme } from "@/lib/preferences";
import styles from "../styles.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Semua isinya di balik halaman masuk, jadi cukup digambar di browser.
  ssr: false,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "PIMIS" },
      { name: "description", content: "Stok, prediksi, dan purchase order instalasi farmasi." },
      { name: "robots", content: "noindex" },
      { name: "theme-color", content: "#ffffff", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "#171e11", media: "(prefers-color-scheme: dark)" },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
    ],
  }),
  shellComponent: Document,
  component: App,
});

function Document({ children }: { children: ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        {/* Kerangka dari server kosong; isinya langsung digambar browser tanpa mencocokkan ulang. */}
        <ClientOnly>{children}</ClientOnly>
        <Scripts />
      </body>
    </html>
  );
}

/** Halaman terakhir yang dihitung, supaya satu kunjungan tidak tercatat berulang. */
let lastPage = "";

function App() {
  const router = useRouter();
  useEffect(() => {
    applyPreferences();
    void startAnalytics();
    const report = () => {
      const { pathname } = router.state.location;
      if (pathname === lastPage) return;
      lastPage = pathname;
      trackPage(router.state.matches.at(-1)?.fullPath ?? "tidak ditemukan");
    };
    report();
    const stopPages = router.subscribe("onResolved", ({ pathChanged }) => {
      if (pathChanged) report();
    });
    const stopTheme = watchDeviceTheme();
    return () => {
      stopPages();
      stopTheme();
    };
  }, [router]);
  return (
    <>
      <Outlet />
      <Toaster />
    </>
  );
}
