import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { track, setRole } from "@/analytics";
import { actions } from "@/api/actions";
import { meQuery } from "@/api/queries";
import { clearToken, setToken } from "@/api/session";
import type { Session } from "@/api/types";

export function useStartSession() {
  const client = useQueryClient();
  return (session: Session, remember: boolean) => {
    client.clear();
    setToken(session.token, remember);
    client.setQueryData(meQuery().queryKey, session.user);
    setRole(session.user.role);
    track("masuk");
  };
}

export function useLogout() {
  const client = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    track("keluar");
    // Kalau server tidak terjangkau, tetap keluar dari perangkat ini.
    await actions.logout().catch(() => null);
    clearToken();
    await navigate({ to: "/login" });
    client.clear();
    setRole(null);
  };
}
