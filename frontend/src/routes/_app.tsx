import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { setRole } from "@/analytics";
import { ApiError } from "@/api/client";
import { meQuery } from "@/api/queries";
import { clearToken, getToken } from "@/api/session";
import { Shell } from "@/components/shell/shell";
import { NoAccess } from "@/components/shell/states";
import { useUser } from "@/components/shell/use-user";
import { areaForPath, canOpen, roleLabel, rolesFor } from "@/domain/roles";

export const Route = createFileRoute("/_app")({
  beforeLoad: async ({ context, location }) => {
    const toLogin = () => redirect({ to: "/login", search: { redirect: location.href } });
    if (!getToken()) throw toLogin();
    try {
      const user = await context.queryClient.ensureQueryData(meQuery());
      setRole(user.role);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        clearToken();
        throw toLogin();
      }
      throw error;
    }
  },
  component: AppLayout,
});

function AppLayout() {
  const user = useUser();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const area = areaForPath(pathname);
  const allowed = !area || canOpen(user.role, area);
  const who = area
    ? rolesFor(area)
        .map((role) => (role === "manajer" ? "manajer" : roleLabel[role].toLowerCase()))
        .join(" dan ")
    : "";
  return <Shell>{allowed ? <Outlet /> : <NoAccess who={who} />}</Shell>;
}
