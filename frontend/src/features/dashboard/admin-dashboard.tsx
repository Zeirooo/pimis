import { useQuery } from "@tanstack/react-query";
import { KeyRound, Truck, UserPlus, UserX } from "lucide-react";
import { adminDashboardQuery } from "@/api/queries";
import type { AdminDashboard as Data } from "@/api/types";
import { PrintButton, type PrintContent } from "@/components/print/print-dialog";
import { Avatar } from "@/components/shell/avatar";
import { useUser } from "@/components/shell/use-user";
import { ButtonLink } from "@/components/ui/button";
import {
  Card,
  CardHead,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
  Stats,
  WithAside,
} from "@/components/ui/layout";
import { DemandCard } from "@/features/demand/demand-card";
import {
  dayOf,
  formatLongDate,
  formatRelative,
  formatShortDate,
  formatTime,
  greeting,
  today,
} from "@/domain/dates";
import { firstName, formatNumber, joinNames, lowerFirst } from "@/domain/format";
import { TodoCard, type Todo } from "./todo-card";

const todos = (data: Data): Todo[] => [
  ...data.passwordRequests.map((r) => ({
    key: r.id,
    icon: <KeyRound />,
    title: `Kirim tautan kata sandi ${r.name}`,
    detail: `Diminta ${lowerFirst(formatRelative(r.requestedAt))}`,
    link: { to: "/pengguna/$id", params: { id: r.id } } as const,
  })),
  ...(data.inactiveUsers
    ? [
        {
          key: "nonaktif",
          icon: <UserX />,
          title: `Tinjau ${data.inactiveUsers} akun nonaktif`,
          detail: joinNames(data.inactiveUserNames),
          link: { to: "/pengguna", search: { tampil: "nonaktif" } } as const,
        },
      ]
    : []),
  ...data.suppliersWithoutContact.map((s) => ({
    key: s.id,
    icon: <Truck />,
    title: `Lengkapi kontak ${s.name}`,
    detail: "PO belum bisa dikirim lewat email",
    link: { to: "/supplier/$id/ubah", params: { id: s.id } } as const,
  })),
];

const printContent = (data: Data): PrintContent => ({
  heading: "Cetak ringkasan akun",
  title: "Ringkasan akun",
  subtitle: formatLongDate(today()),
  fileName: `ringkasan-akun-${today()}`,
  sections: [
    {
      label: "Angka utama",
      blocks: [
        {
          type: "stats",
          items: [
            {
              label: "Akun aktif",
              value: `${data.activeUsers}`,
              note: `${data.inactiveUsers} nonaktif`,
            },
            {
              label: "Supplier aktif",
              value: `${data.activeSuppliers}`,
              note: `${data.inactiveSuppliers} nonaktif`,
            },
            { label: "Obat terdaftar", value: `${data.medicineCount}` },
          ],
        },
      ],
    },
    {
      label: "Perlu tindakan",
      blocks: [
        {
          type: "table",
          title: "Perlu tindakan",
          columns: [
            { label: "Hal", width: 5 },
            { label: "Keterangan", width: 6 },
          ],
          rows: todos(data).map((t) => [t.title, t.detail]),
          empty: "Tidak ada yang menunggu.",
        },
      ],
    },
  ],
});

export function AdminDashboard() {
  const user = useUser();
  const { data, error, refetch } = useQuery(adminDashboardQuery());
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton stats rows={3} />;
  const requests = data.passwordRequests.length;
  return (
    <>
      <PageHead
        title={`${greeting()}, ${firstName(user.name)}`}
        subtitle={`${data.activeUsers} akun aktif. ${requests ? `${requests} permintaan kata sandi baru menunggu.` : "Tidak ada permintaan yang menunggu."}`}
        actions={
          <>
            <PrintButton content={printContent(data)} />
            <ButtonLink
              to="/pengguna"
              search={{ undang: true }}
              variant="primary"
              icon={<UserPlus aria-hidden />}
            >
              Undang pengguna
            </ButtonLink>
          </>
        }
      />
      <Stack>
        <Stats
          items={[
            {
              label: "Akun aktif",
              value: data.activeUsers,
              note: `${data.inactiveUsers} nonaktif`,
              link: { to: "/pengguna" },
            },
            {
              label: "Supplier aktif",
              value: data.activeSuppliers,
              note: `${data.inactiveSuppliers} nonaktif`,
              link: { to: "/supplier" },
            },
            {
              label: "Obat terdaftar",
              value: formatNumber(data.medicineCount),
              note: data.newMedicines
                ? `${data.newMedicines} baru bulan ini`
                : "belum ada yang baru",
              link: { to: "/inventori" },
            },
            {
              label: "Prediksi terakhir",
              value: data.predictedAt ? formatTime(data.predictedAt) : "Belum ada",
              note: data.predictedAt
                ? dayOf(data.predictedAt) === today()
                  ? "Hari ini, berhasil"
                  : formatShortDate(data.predictedAt)
                : "butuh catatan 14 hari",
            },
          ]}
        />
        <WithAside
          main={
            <Card>
              <CardHead title="Aktivitas terbaru" />
              {data.activity.length ? (
                <ul className="divide-y divide-line px-5 pt-1 pb-2 max-md:px-4">
                  {data.activity.map((a) => (
                    <li key={a.id} className="flex items-center gap-3 py-3">
                      <Avatar name={a.name} soft />
                      <span className="min-w-0">
                        <span className="type-small block">
                          <strong className="font-semibold">
                            {a.name === user.name ? "Kamu" : a.name}
                          </strong>{" "}
                          {a.text}
                        </span>
                        <span className="type-label block text-muted">{formatRelative(a.at)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="type-small px-5 pt-3 pb-5 text-muted max-md:px-4">
                  Belum ada aktivitas.
                </p>
              )}
            </Card>
          }
          aside={<TodoCard items={todos(data)} />}
        />
        {data.demand.points.length ? <DemandCard series={data.demand} /> : null}
      </Stack>
    </>
  );
}
