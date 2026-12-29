import { useQuery } from "@tanstack/react-query";
import { reportSummaryQuery } from "@/api/queries";
import type { ReportSummary } from "@/api/types";
import { BarChart, ChartFoot, Legend } from "@/components/charts/bar-chart";
import { HBars } from "@/components/charts/meters";
import type { PrintContent } from "@/components/print/print-dialog";
import { Card, cardBody, CardHead, LoadError, PageSkeleton, Stats } from "@/components/ui/layout";
import { formatDate, formatRange } from "@/domain/dates";
import { formatDecimal, formatNumber } from "@/domain/format";
import { changeText, nowText, perText, sumBuckets } from "./buckets";
import { EmptyReport, ReportFrame, type ReportProps } from "./frame";

function view(data: ReportSummary) {
  const chart = sumBuckets(data.from, data.to, data.daily, { out: (p) => p.quantity });
  const finished = data.daily.filter((p) => p.kind === "tercatat");
  const compared = formatRange(data.previous.from, data.previous.to);
  return {
    chart,
    average: finished.length
      ? finished.reduce((sum, p) => sum + p.quantity, 0) / finished.length
      : null,
    stats: [
      {
        label: "Unit masuk",
        value: formatNumber(data.incoming),
        note: changeText(data.incomingChange, compared),
      },
      {
        label: "Unit keluar",
        value: formatNumber(data.outgoing),
        note: changeText(data.outgoingChange, compared),
      },
      {
        label: "Obat kritis sekarang",
        value: formatNumber(data.criticalNow),
        note: "di bawah batas kritis hari ini",
      },
      {
        label: "Pernah kosong",
        value: `${data.stockouts.medicines} obat`,
        note: data.stockouts.days ? `total ${data.stockouts.days} hari` : "di periode ini",
      },
    ],
  };
}

function printContent(data: ReportSummary, v: ReturnType<typeof view>): PrintContent {
  return {
    heading: "Cetak laporan ringkasan",
    title: "Laporan ringkasan",
    subtitle: `Periode ${formatRange(data.from, data.to)}`,
    fileName: `laporan-ringkasan-${data.from}-${data.to}`,
    signature: "Diketahui oleh",
    sections: [
      { label: "Angka utama", blocks: [{ type: "stats", items: v.stats }] },
      {
        label: "Permintaan harian",
        blocks: [
          {
            type: "bars",
            title: `Permintaan ${perText[v.chart.size]}`,
            note: "Unit keluar, semua kategori",
            points: v.chart.buckets.map((b) => ({
              label: b.label,
              sub: b.sub,
              value: b.totals.out!,
              kind: b.kind,
            })),
          },
        ],
      },
      {
        label: "Kategori dan obat teratas",
        blocks: [
          {
            type: "ranks",
            columns: [
              { title: "Keluar per kategori", list: data.byCategory },
              { title: "Paling sering keluar", list: data.topMedicines },
            ].map(({ title, list }) => ({
              title,
              rows: list.map((r) => ({
                name: r.name,
                value: r.quantity,
                text: formatNumber(r.quantity),
              })),
            })),
          },
        ],
      },
    ],
  };
}

const csvRows = (data: ReportSummary) => [
  ["Tanggal", "Unit keluar"],
  ...data.daily.map((p) => [p.day, p.quantity]),
  [],
  ["Kategori", "Unit keluar"],
  ...data.byCategory.map((r) => [r.name, r.quantity]),
  [],
  ["Obat paling sering keluar", "Unit keluar"],
  ...data.topMedicines.map((r) => [r.name, r.quantity]),
];

export function SummaryReport(props: ReportProps) {
  const { period } = props;
  const { data, error, refetch } = useQuery(reportSummaryQuery(period.from, period.to));
  const v = data ? view(data) : null;
  const ready = data && v && !data.empty;
  return (
    <ReportFrame
      {...props}
      tab="ringkasan"
      subtitle={`Pergerakan stok, ${formatRange(period.from, period.to)}.`}
      csv={ready ? csvRows(data) : null}
      print={ready ? printContent(data, v) : null}
    >
      {error ? (
        <LoadError error={error} onRetry={refetch} />
      ) : !data || !v ? (
        <PageSkeleton stats rows={5} />
      ) : data.empty ? (
        <EmptyReport period={period} />
      ) : (
        <>
          <Stats items={v.stats} />
          <Card>
            <CardHead
              title={
                v.chart.size === "hari"
                  ? "Permintaan harian"
                  : `Permintaan ${perText[v.chart.size]}`
              }
              description={`Unit keluar, ${formatRange(data.from, data.to)}, semua kategori`}
              end={
                <Legend
                  items={[
                    { kind: "sage", label: "Tercatat" },
                    ...(v.chart.hasNow
                      ? [{ kind: "now" as const, label: nowText[v.chart.size] }]
                      : []),
                  ]}
                />
              }
            />
            <div className={cardBody}>
              <BarChart
                label="Grafik unit keluar"
                tone="sage"
                bars={v.chart.buckets.map((b) => ({
                  id: b.id,
                  label: b.label,
                  sub: b.sub,
                  short: b.short,
                  value: b.totals.out!,
                  kind: b.kind,
                  aria: `${b.long}, ${formatNumber(b.totals.out!)} unit`,
                }))}
              />
              <ChartFoot>
                <span>
                  {v.average === null
                    ? "Belum ada hari yang selesai"
                    : `Rata-rata ${formatDecimal(v.average)} unit per hari`}
                </span>
                {v.chart.hasNow ? (
                  <span>{formatDate(data.to)} belum selesai, tidak ikut dirata-rata</span>
                ) : null}
              </ChartFoot>
            </div>
          </Card>
          <div className="grid items-start gap-5 max-md:gap-4 lg:grid-cols-2">
            <Card>
              <CardHead title="Keluar per kategori" description="Unit" />
              <div className={cardBody}>
                <HBars rows={data.byCategory.map((r) => ({ name: r.name, value: r.quantity }))} />
              </div>
            </Card>
            <Card>
              <CardHead title="Paling sering keluar" description="Unit" />
              <div className={cardBody}>
                <HBars rows={data.topMedicines.map((r) => ({ name: r.name, value: r.quantity }))} />
              </div>
            </Card>
          </div>
        </>
      )}
    </ReportFrame>
  );
}
