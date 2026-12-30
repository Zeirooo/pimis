import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  CalendarClock,
  ClipboardCheck,
  Plus,
  PackageOpen,
  Sparkles,
} from "lucide-react";
import { dashboardQuery } from "@/api/queries";
import type { Dashboard } from "@/api/types";
import { StockDonut } from "@/components/charts/donut";
import { PrintButton, type PrintContent, type PrintSection } from "@/components/print/print-dialog";
import { useUser } from "@/components/shell/use-user";
import { ButtonLink } from "@/components/ui/button";
import {
  Banner,
  Card,
  cardBody,
  CardHead,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
  WithAside,
} from "@/components/ui/layout";
import { DemandCard } from "@/features/demand/demand-card";
import { demandAverages, demandPrint } from "@/features/demand/series";
import { draftOf, incomingOf } from "@/features/medicine/on-order";
import { dayOf, formatDate, formatLongDate, formatTime, greeting, today } from "@/domain/dates";
import { firstName, formatNumber, joinNames, shortPoNumber } from "@/domain/format";
import { runOutLabel } from "@/domain/stock";
import { FirstUse } from "./first-use";
import { TasksCard } from "./tasks-card";
import { TodoCard, type Todo } from "./todo-card";
import { UrgentCard } from "./urgent-card";

const criticalTable = (data: Dashboard): PrintSection => ({
  label: "Stok kritis",
  blocks: [
    {
      type: "table",
      title: "Stok paling mendesak",
      columns: [
        { label: "Obat", width: 5 },
        { label: "Stok", width: 2, align: "right" },
        { label: "Batas", width: 2, align: "right" },
        { label: "Perkiraan habis", width: 3 },
      ],
      rows: data.urgent.map((m) => [
        m.name,
        `${formatNumber(m.stock)} ${m.unit}`,
        formatNumber(m.safetyStock),
        runOutLabel(m.daysLeft),
      ]),
      empty: "Tidak ada obat kritis.",
    },
  ],
});

function managerPrint(data: Dashboard): PrintContent {
  const { past } = demandAverages(data.demand);
  return {
    heading: "Cetak ringkasan stok",
    title: "Ringkasan stok",
    subtitle: formatLongDate(today()),
    fileName: `ringkasan-stok-${today()}`,
    sections: [
      {
        label: "Angka utama",
        blocks: [
          {
            type: "stats",
            items: [
              { label: "Kritis", value: formatNumber(data.counts.kritis), note: "jenis obat" },
              { label: "Menipis", value: formatNumber(data.counts.menipis), note: "jenis obat" },
              {
                label: "Rata-rata keluar",
                value: past ? formatNumber(past.average) : "-",
                note: "unit per hari",
              },
            ],
          },
        ],
      },
      criticalTable(data),
      { label: "Permintaan harian", blocks: [demandPrint(data.demand)] },
    ],
  };
}

const staffPrint = (data: Dashboard): PrintContent => ({
  heading: "Cetak daftar tugas",
  title: "Tugas hari ini",
  subtitle: formatLongDate(today()),
  fileName: `tugas-${today()}`,
  sections: [
    {
      label: "Daftar tugas",
      blocks: [
        {
          type: "table",
          title: "Daftar tugas",
          columns: [
            { label: "Tugas", width: 5 },
            { label: "Keterangan", width: 5 },
            { label: "Status", width: 2 },
          ],
          rows: data.tasks.map((t) => [t.title, t.detail, t.done ? "Selesai" : "Belum"]),
        },
      ],
    },
    criticalTable(data),
  ],
});

function summary(data: Dashboard, manager: boolean): string {
  const critical = data.counts.kritis;
  const unordered = data.urgent.filter(
    (m) => m.status === "kritis" && !draftOf(m) && !incomingOf(m).length,
  ).length;
  const stock = critical
    ? `${critical} obat kritis, ${unordered ? `${unordered} di antaranya belum dipesan` : "semuanya sudah dipesan"}.`
    : "Tidak ada obat kritis.";
  if (manager) {
    return data.drafts.length
      ? `${stock} ${data.drafts.length} draf PO menunggu persetujuanmu.`
      : stock;
  }
  const open = data.tasks.filter((t) => !t.done).length;
  return `${open ? `${open} tugas belum selesai.` : "Semua tugas hari ini selesai."} ${stock}`;
}

function todos(data: Dashboard): Todo[] {
  const list: Todo[] = [];
  if (data.drafts.length) {
    list.push({
      key: "draf",
      icon: <ClipboardCheck />,
      title: `Setujui ${data.drafts.length} draf PO`,
      detail: joinNames([...new Set(data.drafts.map((d) => d.supplierName))]),
      link: { to: "/purchase-order", search: { tab: "draf" } },
    });
  }
  for (const order of data.arriving) {
    list.push({
      key: order.id,
      icon: <PackageOpen />,
      title: `Terima kiriman ${shortPoNumber(order.number)}`,
      detail: `Tiba hari ini, ${order.itemCount} item`,
      link: { to: "/purchase-order/$id/terima", params: { id: order.id } },
    });
  }
  const { expired, soon } = data.batches;
  if (expired + soon) {
    list.push({
      key: "batch",
      icon: <CalendarClock />,
      title: `Cek ${expired + soon} batch`,
      detail: [expired ? `${expired} sudah kedaluwarsa` : "", soon ? `${soon} dalam 90 hari` : ""]
        .filter(Boolean)
        .join(", "),
      link: { to: "/batch" },
    });
  }
  return list;
}

export function PharmacyDashboard() {
  const user = useUser();
  const { data, error, refetch } = useQuery(dashboardQuery());
  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!data) return <PageSkeleton rows={4} />;
  if (data.medicineCount === 0 || data.demand.points.length === 0) return <FirstUse data={data} />;

  const manager = user.role === "manajer";
  const { open, inDraft } = data.suggestions;
  const predicted = data.demand.predictedAt;
  const predictedText = predicted
    ? `Prediksi diperbarui ${dayOf(predicted) === today() ? "hari ini" : formatDate(predicted)}, pukul ${formatTime(predicted)}.`
    : "";
  const donut = (
    <Card>
      <CardHead title="Kondisi stok" />
      <div className={cardBody}>
        <StockDonut counts={data.counts} />
      </div>
    </Card>
  );

  return (
    <>
      <PageHead
        title={`${greeting()}, ${firstName(user.name)}`}
        subtitle={summary(data, manager)}
        actions={
          manager ? (
            <>
              <PrintButton content={managerPrint(data)} />
              <ButtonLink to="/catat-stok" icon={<ArrowLeftRight aria-hidden />}>
                Catat stok
              </ButtonLink>
              <ButtonLink to="/purchase-order/buat" variant="primary" icon={<Plus aria-hidden />}>
                Buat PO
              </ButtonLink>
            </>
          ) : (
            <>
              <PrintButton content={staffPrint(data)} />
              <ButtonLink to="/catat-stok" variant="primary" icon={<ArrowLeftRight aria-hidden />}>
                Catat stok
              </ButtonLink>
            </>
          )
        }
      />
      <Stack>
        {manager ? (
          <>
            <WithAside
              main={<UrgentCard data={data} role={user.role} />}
              aside={<TodoCard items={todos(data)} />}
            />
            {open ? (
              <Banner
                tone="brand"
                icon={<Sparkles />}
                title={`${open} obat belum dipesan`}
                action={
                  <ButtonLink to="/purchase-order" search={{ tab: "saran" }}>
                    Tinjau saran
                  </ButtonLink>
                }
              >
                {inDraft ? `${inDraft} lainnya sudah ada di draf PO. ` : ""}
                {predictedText}
              </Banner>
            ) : null}
            <WithAside main={<DemandCard series={data.demand} />} aside={donut} />
          </>
        ) : (
          <>
            <WithAside
              main={<TasksCard title="Tugas hari ini" tasks={data.tasks} />}
              aside={donut}
            />
            <UrgentCard data={data} role={user.role} />
            <DemandCard series={data.demand} />
          </>
        )}
      </Stack>
    </>
  );
}
