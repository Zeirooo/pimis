import { useQuery } from "@tanstack/react-query";
import { useAction } from "@/api/actions";
import { notificationSettingsQuery } from "@/api/queries";
import type { NotificationChannel, NotificationTopic } from "@/api/types";
import { useUser } from "@/components/shell/use-user";
import { Switch } from "@/components/ui/choice";
import { Card, LoadError, PageSkeleton } from "@/components/ui/layout";
import { notifyDone, notifyError } from "@/components/ui/toast";

const groups: {
  title: string;
  topics: { id: NotificationTopic; label: string; when: string }[];
}[] = [
  {
    title: "Stok",
    topics: [
      { id: "kritis", label: "Obat kritis", when: "Segera, setiap kali terjadi" },
      { id: "menipis", label: "Obat menipis", when: "Ringkasan pukul 07.00" },
      { id: "batch", label: "Batch hampir kedaluwarsa", when: "Setiap Senin" },
    ],
  },
  {
    title: "Purchase order",
    topics: [
      { id: "draf", label: "Draf menunggu persetujuan", when: "Segera" },
      { id: "kiriman", label: "Kiriman tiba", when: "Pada hari kiriman" },
      { id: "ditolak", label: "PO ditolak", when: "Segera" },
    ],
  },
];
const channels: { id: NotificationChannel; label: string }[] = [
  { id: "app", label: "Di aplikasi" },
  { id: "email", label: "Email" },
];

export function NotificationsSettings() {
  const user = useUser();
  const { data, error, refetch } = useQuery(notificationSettingsQuery());
  const change = useAction("setNotification");
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={4} />;

  // Selama menyimpan, tampilkan pilihan yang baru. Kalau gagal, tampilan kembali sendiri.
  const shown = (topic: NotificationTopic, channel: NotificationChannel) => {
    const next = change.variables;
    return change.isPending && next?.topic === topic && next.channel === channel
      ? next.value
      : data[topic][channel];
  };

  return (
    <>
      <p className="type-small text-muted">
        Pilih lewat mana kamu diberi tahu. Email dikirim ke {user.email}. Perubahan langsung
        tersimpan.
      </p>
      {groups.map((group) => (
        <Card key={group.title}>
          <div className="grid grid-cols-[minmax(0,1fr)_84px_52px] items-end gap-x-3 px-5 pt-5 pb-3 max-md:px-4 max-md:pt-4">
            <h2 className="type-h3">{group.title}</h2>
            {channels.map((c) => (
              <span key={c.id} aria-hidden className="type-label text-center text-muted">
                {c.label}
              </span>
            ))}
          </div>
          <ul className="px-5 pb-2 max-md:px-4">
            {group.topics.map((topic) => (
              <li
                key={topic.id}
                className="grid min-h-16 grid-cols-[minmax(0,1fr)_84px_52px] items-center gap-x-3 border-t border-line py-2.5"
              >
                <div>
                  <p className="type-small font-semibold">{topic.label}</p>
                  <p className="type-label text-muted">{topic.when}</p>
                </div>
                {channels.map((c) => (
                  <span key={c.id} className="flex justify-center">
                    <Switch
                      aria-label={`${topic.label}, ${c.label.toLowerCase()}`}
                      checked={shown(topic.id, c.id)}
                      onCheckedChange={(value) =>
                        change.mutate(
                          { topic: topic.id, channel: c.id, value },
                          {
                            onSuccess: () => notifyDone("Pilihan notifikasi disimpan"),
                            onError: (e) => notifyError(e.message),
                          },
                        )
                      }
                    />
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </Card>
      ))}
    </>
  );
}
