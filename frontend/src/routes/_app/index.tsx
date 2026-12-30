import { createFileRoute } from "@tanstack/react-router";
import { useUser } from "@/components/shell/use-user";
import { AdminDashboard } from "@/features/dashboard/admin-dashboard";
import { PharmacyDashboard } from "@/features/dashboard/pharmacy-dashboard";

export const Route = createFileRoute("/_app/")({
  head: () => ({ meta: [{ title: "Dashboard, PIMIS" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  return useUser().role === "admin" ? <AdminDashboard /> : <PharmacyDashboard />;
}
