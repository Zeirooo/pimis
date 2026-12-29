import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { TabButtons } from "@/components/ui/choice";
import { PageHead } from "@/components/ui/layout";
import { AppearanceSettings } from "@/features/settings/appearance";
import { NotificationsSettings } from "@/features/settings/notifications";
import { ProfileSettings } from "@/features/settings/profile";
import { SecuritySettings } from "@/features/settings/security";

const tabs = ["profil", "notifikasi", "keamanan", "tampilan"] as const;

export const Route = createFileRoute("/_app/pengaturan")({
  validateSearch: z.object({ tab: z.enum(tabs).optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Pengaturan, PIMIS" }] }),
  component: SettingsPage,
});

function SettingsPage() {
  const { tab = "profil" } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <>
      <PageHead title="Pengaturan" subtitle="Berlaku untuk akunmu saja." />
      <div className="mb-5">
        <TabButtons
          label="Bagian pengaturan"
          value={tab}
          onChange={(value) =>
            navigate({ search: { tab: value as (typeof tabs)[number] }, replace: true })
          }
          items={[
            { value: "profil", label: "Profil" },
            { value: "notifikasi", label: "Notifikasi" },
            { value: "keamanan", label: "Keamanan" },
            { value: "tampilan", label: "Tampilan" },
          ]}
        />
      </div>
      <div className="grid max-w-[608px] gap-5 max-md:gap-4">
        {tab === "profil" ? <ProfileSettings /> : null}
        {tab === "notifikasi" ? <NotificationsSettings /> : null}
        {tab === "keamanan" ? <SecuritySettings /> : null}
        {tab === "tampilan" ? <AppearanceSettings /> : null}
      </div>
    </>
  );
}
