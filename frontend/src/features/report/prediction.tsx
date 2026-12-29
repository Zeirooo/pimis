import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { useState } from "react";
import { reportPredictionQuery } from "@/api/queries";
import type { PredictionRow, ReportPrediction } from "@/api/types";
import { BarChart, ChartFoot, Legend } from "@/components/charts/bar-chart";
import type { PrintContent } from "@/components/print/print-dialog";
import { Badge } from "@/components/ui/badge";
import { Chips } from "@/components/ui/choice";
import {
  Banner,
  Card,
  cardBody,
  CardHead,
  LoadError,
  PageSkeleton,
  Stats,
} from "@/components/ui/layout";
import {
  Chevron,
  List,
  ListRow,
  Pager,
  paginate,
  RowLink,
  Table,
  Td,
  Th,
  ThAction,
  THead,
  Tr,
} from "@/components/ui/table";
import { formatRange, formatRelative } from "@/domain/dates";
import { formatDecimal, formatNumber, formatPercent, lowerFirst } from "@/domain/format";
import { nowText, perText, sumBuckets } from "./buckets";
import { EmptyReport, ReportFrame, type ReportProps } from "./frame";

const LOW = 70;
const PAGE = 8;
const isLow = (row: PredictionRow) => row.confidence < LOW;
const gap = (row: PredictionRow) => {
  const value = row.predicted - row.actual;
  return `${value > 0 ? "+" : ""}${formatNumber(value)}`;
};
const status = (row: PredictionRow) => (isLow(row) ? "Perlu dicek" : "Baik");
const StatusBadge = ({ row }: { row: PredictionRow }) => (
  <Badge tone={isLow(row) ? "warning" : "success"}>{status(row)}</Badge>
);

function view(data: ReportPrediction) {
  const low = data.rows.filter(isLow).length;
  return {
    low,
    chart: sumBuckets(data.from, data.to, data.daily, {
      actual: (p) => p.actual,
      predicted: (p) => p.predicted,
    }),
    actual: data.daily.reduce((sum, p) => sum + p.actual, 0),
    predicted: data.daily.reduce((sum, p) => sum + p.predicted, 0),
    stats: [
      {
        label: "Ketepatan",
        value: formatPercent(data.accuracy),
        note: `rata-rata ${data.rows.length} jenis obat`,
      },
      {
        label: "Meleset rata-rata",
        value: `${formatDecimal(data.averageMiss)} unit`,
        note: "per obat per hari",
      },
      {
        label: "Perlu dicek",
        value: `${low} obat`,
        note: `keyakinan di bawah ${LOW}%`,
        tone: low ? ("warning" as const) : undefined,
      },
    ],
  };
}

const printContent = (data: ReportPrediction, v: ReturnType<typeof view>): PrintContent => ({
  heading: "Cetak laporan prediksi",
  title: "Laporan prediksi",
  subtitle: `Periode ${formatRange(data.from, data.to)}`,
  fileName: `laporan-prediksi-${data.from}-${data.to}`,
  signature: "Diketahui oleh",
  sections: [
    { label: "Angka utama", blocks: [{ type: "stats", items: v.stats }] },
    {
      label: "Prediksi dan nyata",
      blocks: [
        {
          type: "table",
          title: `Prediksi dan nyata ${perText[v.chart.size]}`,
          columns: [
            { label: "Tanggal", width: 4 },
            { label: "Nyata", width: 2, align: "right" },
            { label: "Prediksi", width: 2, align: "right" },
          ],
          rows: v.chart.buckets.map((b) => [
            b.long,
            formatNumber(b.totals.actual!),
            formatNumber(b.totals.predicted!),
          ]),
          foot: ["Jumlah", formatNumber(v.actual), formatNumber(v.predicted)],
        },
      ],
    },
    {
      label: "Ketepatan per obat",
      blocks: [
        {
          type: "table",
          title: "Ketepatan per obat",
          columns: [
            { label: "Obat", width: 5 },
            { label: "Prediksi", width: 2, align: "right" },
            { label: "Nyata", width: 2, align: "right" },
            { label: "Ketepatan", width: 2, align: "right" },
            { label: "Keyakinan", width: 2, align: "right" },
            { label: "Status", width: 2 },
          ],
          rows: data.rows.map((r) => [
            r.name,
            formatNumber(r.predicted),
            formatNumber(r.actual),
            `${r.accuracy}%`,
            `${r.confidence}%`,
            status(r),
          ]),
        },
        { type: "text", lines: ["Prediksi adalah perkiraan, bukan kepastian."] },
      ],
    },
  ],
});

const csvRows = (data: ReportPrediction) => [
  ["Tanggal", "Nyata", "Prediksi"],
  ...data.daily.map((p) => [p.day, p.actual, p.predicted]),
  [],
  ["Obat", "SKU", "Prediksi", "Nyata", "Ketepatan (%)", "Keyakinan (%)", "Status"],
  ...data.rows.map((r) => [
    r.name,
    r.sku,
    r.predicted,
    r.actual,
    r.accuracy,
    r.confidence,
    status(r),
  ]),
];

export function PredictionReport(props: ReportProps) {
  const { period } = props;
  const { data, error, refetch } = useQuery(reportPredictionQuery(period.from, period.to));
  const v = data ? view(data) : null;
  const ready = data && v && !data.empty;
  return (
    <ReportFrame
      {...props}
      tab="prediksi"
      subtitle={`Seberapa dekat prediksi dengan kenyataan, ${formatRange(period.from, period.to)}.${data?.calculatedAt ? ` Dihitung ${lowerFirst(formatRelative(data.calculatedAt))}.` : ""}`}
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
          <Banner tone="info" icon={<Info />} title="Prediksi adalah perkiraan">
            {v.low
              ? `Cek ulang ${v.low} obat dengan keyakinan rendah sebelum membuat PO.`
              : "Tetap cocokkan dengan stok dan jadwal layanan sebelum membuat PO."}
          </Banner>
          <Card>
            <CardHead
              title={`Prediksi dan nyata ${perText[v.chart.size]}`}
              description="Unit keluar. Batang yang melewati garis putus-putus berarti permintaan lebih tinggi dari prediksi."
              end={
                <Legend
                  items={[
                    { kind: "sage", label: "Nyata" },
                    { kind: "predicted", label: "Prediksi" },
                    ...(v.chart.hasNow
                      ? [{ kind: "now" as const, label: nowText[v.chart.size] }]
                      : []),
                  ]}
                />
              }
            />
            <div className={cardBody}>
              <BarChart
                label="Grafik prediksi dan nyata"
                tone="sage"
                ghostRows={["Nyata", "Prediksi"]}
                bars={v.chart.buckets.map((b) => ({
                  id: b.id,
                  label: b.label,
                  sub: b.sub,
                  short: b.short,
                  value: b.totals.actual!,
                  ghost: b.totals.predicted!,
                  kind: b.kind,
                  aria: `${b.long}, nyata ${formatNumber(b.totals.actual!)} unit, prediksi ${formatNumber(b.totals.predicted!)} unit`,
                }))}
              />
              <ChartFoot>
                <span>Nyata {formatNumber(v.actual)} unit</span>
                <span>Prediksi {formatNumber(v.predicted)} unit</span>
              </ChartFoot>
            </div>
          </Card>
          <Accuracy rows={data.rows} low={v.low} />
        </>
      )}
    </ReportFrame>
  );
}

function Accuracy({ rows, low }: { rows: PredictionRow[]; low: number }) {
  const [filter, setFilter] = useState<"semua" | "dicek">("semua");
  const [wanted, setWanted] = useState(1);
  const list = filter === "dicek" ? rows.filter(isLow) : rows;
  const { page, items } = paginate(list, wanted, PAGE);
  return (
    <Card className="overflow-hidden">
      <CardHead
        title="Ketepatan per obat"
        description="Ketepatan: seberapa cocok prediksi dengan unit keluar. Keyakinan: seberapa yakin sistem pada prediksi berikutnya."
      />
      <div className="px-5 pt-3 pb-4 max-md:px-4">
        <Chips
          label="Saring obat"
          value={filter}
          onChange={(value) => {
            setFilter(value);
            setWanted(1);
          }}
          options={[
            { value: "semua", label: `Semua ${rows.length}` },
            { value: "dicek", label: `Perlu dicek ${low}` },
          ]}
        />
      </div>
      <Table label="Ketepatan per obat">
        <THead>
          <Th className="w-1/3">Obat</Th>
          <Th end>Prediksi</Th>
          <Th end>Nyata</Th>
          <Th end>Selisih</Th>
          <Th end>Ketepatan</Th>
          <Th end>Keyakinan</Th>
          <Th>Status</Th>
          <ThAction />
        </THead>
        <tbody>
          {items.map((r) => (
            <Tr key={r.medicineId}>
              <Td>
                <RowLink
                  to="/inventori/$id"
                  params={{ id: r.medicineId }}
                  title={r.name}
                  sku={r.sku}
                />
              </Td>
              <Td end>{formatNumber(r.predicted)}</Td>
              <Td end strong>
                {formatNumber(r.actual)}
              </Td>
              <Td end className="text-muted">
                {gap(r)}
              </Td>
              <Td end>{r.accuracy}%</Td>
              <Td end>{r.confidence}%</Td>
              <Td>
                <StatusBadge row={r} />
              </Td>
              <Td>
                <Chevron />
              </Td>
            </Tr>
          ))}
        </tbody>
      </Table>
      <List className="border-t border-line">
        {items.map((r) => (
          <ListRow
            key={r.medicineId}
            title={<RowLink to="/inventori/$id" params={{ id: r.medicineId }} title={r.name} />}
            detail={`Prediksi ${formatNumber(r.predicted)}, nyata ${formatNumber(r.actual)}, ketepatan ${r.accuracy}%`}
            end={<StatusBadge row={r} />}
          />
        ))}
      </List>
      <Pager page={page} pageSize={PAGE} total={list.length} noun="obat" onPage={setWanted} />
    </Card>
  );
}
