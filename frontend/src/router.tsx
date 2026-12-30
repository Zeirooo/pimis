import { QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { trackError } from "@/analytics";
import { ApiError, isMockApi, setPrepare, setUnauthorizedHandler } from "@/api/client";
import { clearToken } from "@/api/session";
import { NotFound, RouteError } from "@/components/shell/states";
import { PageSkeleton } from "@/components/ui/layout";
import { startMockApi } from "@/mocks/start";
import { routeTree } from "./routeTree.gen";

declare module "@tanstack/react-router" {
  interface StaticDataRouteOption {
    /** Tanpa menu, untuk pekerjaan beberapa langkah. */
    fullscreen?: boolean;
    /** Halaman rincian: di HP memakai bilah atas dengan panah kembali. */
    detail?: boolean;
  }
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}

export function getRouter() {
  const queryClient = new QueryClient({
    queryCache: new QueryCache({
      onError: (error) => {
        if (!(error instanceof ApiError) || error.status >= 500) trackError(error);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        // Tetap dicoba walaupun offline, supaya halaman menampilkan "Coba lagi", bukan menunggu terus.
        networkMode: "always",
        retry: (count, error) =>
          count < 1 && error instanceof ApiError && (error.status === 0 || error.status >= 500),
      },
      mutations: { networkMode: "always", retry: false },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
    defaultPendingMs: 300,
    defaultPendingComponent: () => <PageSkeleton />,
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: NotFound,
    Wrap: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  });

  if (typeof window !== "undefined") {
    if (isMockApi) setPrepare(startMockApi);
    setUnauthorizedHandler(() => {
      clearToken();
      const { pathname, href } = router.state.location;
      if (pathname === "/login") return;
      void router
        .navigate({ to: "/login", search: { redirect: href, alasan: "sesi" } })
        .then(() => queryClient.clear());
    });
  }

  return router;
}
