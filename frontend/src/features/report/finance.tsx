import { useQuery } from "@tanstack/react-query";
import { Coins } from "lucide-react";
import { reportFinanceQuery } from "@/api/queries";
import type { ReportFinance } from "@/api/types";
import { BarChart, ChartFoot, Legend } from "@/components/charts/bar-chart";
import { HBars } from "@/components/charts/meters";
import type { PrintContent } from "@/components/print/print-dialog";
import { ButtonLink } from "@/components/ui/button";
import {
  Card,
  cardBody,
  CardHead,
  EmptyState,
  LoadError,
  PageSkeleton,
  Stats,
} from "@/components/ui/layout";
import { formatDate, formatMonth, formatRange, today } from "@/domain/dates";
import { formatDecimal, formatRupiah, formatRupiahShort } from "@/domain/format";
import { ReportFrame, type ReportProps } from "./frame";

const million = (value: number) => formatDecimal(value / 1_000_000);
const shortMonth = (month: string) => formatDate(month).split(" ")[1]!;

/** Belanja hanya dibandingkan kalau periodenya memang bulan yang sedang berjalan. */
function spendNote(data: ReportFinance): string {
  const orders = `${data.orderCount} PO`;
  const wholeMonth = data.from === `${today().slice(0, 7)}-01` && data.to === today();
  if (!wholeMonth || !data.spendPrevious) return orders;
  // Bulan ini belum selesai, jadi angka bulan lalu ditampilkan apa adanya, bukan naik atau turun.
  return `${orders}, bulan lalu ${formatRupiahShort(data.spendPrevious)}`;
}

const statsOf = (data: ReportFinance) => [
  {
    label: "Nilai stok",
    value: formatRupiahShort(data.stockValue),
    note: `${data.medicineCount} jenis obat, per hari ini`,
  },
  { label: "Belanja", value: formatRupiahShort(data.spend), note: spendNote(data) },
  {
    label: "Hampir kedaluwarsa",
    value: formatRupiahShort(data.expiringValue),
    note: `${data.expiringBatches} batch dalam 90 hari`,
    tone: data.expiringBatches ? ("warning" as const) : undefined,
    link: { to: "/batch" as const },
  },
  {
    label: "Dimusnahkan",
    value: formatRupiahShort(data.destroyedValue),
    note: `${data.destroyedBatches} batch`,
  },
];

const printContent = (data: ReportFinance): PrintContent => ({
  heading: "Cetak laporan keuangan",
  title: "Laporan keuangan",
  subtitle: `Periode ${formatRange(data.from, data.to)}`,
  fileName: `laporan-keuangan-${data.from}-${data.to}`,
  signature: "Diketahui oleh",
  sections: [
    {
      label: "Angka utama",
      blocks: [
        {
          type: "stats",
          items: statsOf(data).map(({ label, value, note }) => ({ label, value, note })),
        },
      ],
    },
    {
      label: "Belanja per bulan",
      blocks: [
        {
          type: "bars",
          title: "Belanja per bulan",
          note: "Juta rupiah, dua belas bulan terakhir",
          format: million,
          points: data.monthly.map((m) => ({
            label: shortMonth(m.month),
            value: m.amount,
            kind: m.current ? "now" : "past",
          })),
        },
      ],
    },
    {
      label: "Belanja per supplier",
      blocks: [
        {
          type: "table",
          title: "Belanja per supplier",
          columns: [
            { label: "Supplier", width: 4 },
            { label: "Belanja", width: 2, align: "right" },
          ],
          rows: data.bySupplier.map((s) => [s.name, formatRupiah(s.amount)]),
          foot: ["Jumlah", formatRupiah(data.spend)],
          empty: "Tidak ada PO di periode ini.",
        },
        { type: "text", lines: ["Perkiraan dari harga satuan di PO, bukan angka faktur."] },
      ],
    },
  ],
});

const csvRows = (data: ReportFinance) => [
  ["Angka", "Rupiah"],
  ["Nilai stok", Math.round(data.stockValue)],
  ["Belanja", Math.round(data.spend)],
  ["Hampir kedaluwarsa", Math.round(data.expiringValue)],
  ["Dimusnahkan", Math.round(data.destroyedValue)],
  [],
  ["Bulan", "Belanja"],
  ...data.monthly.map((m) => [formatMonth(m.month), Math.round(m.amount)]),
  [],
  ["Supplier", "Belanja"],
  ...data.bySupplier.map((s) => [s.name, Math.round(s.amount)]),
];

export function FinanceReport(props: ReportProps) {
  const { period } = props;
  const { data, error, refetch } = useQuery(reportFinanceQuery(period.from, period.to));
  const ready = data?.available;
  return (
    <ReportFrame
      {...props}
      tab="keuangan"
      subtitle={`Perkiraan dari harga satuan di PO, ${formatRange(period.from, period.to)}.`}
      csv={ready ? csvRows(data) : null}
      print={ready ? printContent(data) : null}
    >
      {error ? (
        <LoadError error={error} onRetry={refetch} />
      ) : !data ? (
        <PageSkeleton stats rows={5} />
      ) : !data.available ? (
        <Card>
          <EmptyState
            icon={<Coins />}
            title="Laporan keuangan belum bisa dihitung"
            action={<ButtonLink to="/inventori">Buka Inventori</ButtonLink>}
          >
            Harga satuan obat belum tersedia. Nilai stok dan belanja muncul setelah harga diisi di
            data obat.
          </EmptyState>
        </Card>
      ) : (
        <>
          <Stats items={statsOf(data)} />
          <Card>
            <CardHead
              title="Belanja per bulan"
              description="Juta rupiah, dua belas bulan terakhir"
              end={
                <Legend
                  items={[
                    { kind: "sage", label: "Bulan selesai" },
                    { kind: "now", label: "Bulan ini, masih berjalan" },
                  ]}
                />
              }
            />
            <div className={cardBody}>
              <BarChart
                label="Grafik belanja per bulan"
                tone="sage"
                format={million}
                bars={data.monthly.map((m) => ({
                  id: m.month,
                  label: shortMonth(m.month),
                  value: m.amount,
                  kind: m.current ? "now" : "past",
                  aria: `${formatMonth(m.month)}, ${formatRupiahShort(m.amount)}`,
                }))}
              />
              <ChartFoot>
                <span>
                  Grafik ini menampilkan satu tahun sebagai pembanding, tidak mengikuti periode.
                </span>
              </ChartFoot>
            </div>
          </Card>
          <Card>
            <CardHead
              title="Belanja per supplier"
              description={`Juta rupiah, ${formatRange(data.from, data.to)}`}
            />
            <div className={cardBody}>
              {data.bySupplier.length ? (
                <HBars
                  format={million}
                  rows={data.bySupplier.map((s) => ({ name: s.name, value: s.amount }))}
                />
              ) : (
                <p className="type-small text-muted">Tidak ada PO di periode ini.</p>
              )}
            </div>
          </Card>
        </>
      )}
    </ReportFrame>
  );
}
