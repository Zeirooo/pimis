import { CalendarX, Download } from "lucide-react";
import type { ReactNode } from "react";
import { PrintButton, type PrintContent } from "@/components/print/print-dialog";
import { Button } from "@/components/ui/button";
import { TabButtons } from "@/components/ui/choice";
import { Card, EmptyState, PageHead, Stack } from "@/components/ui/layout";
import { PeriodPicker, type Period } from "@/components/ui/period-picker";
import { notifyDone } from "@/components/ui/toast";
import { formatRange } from "@/domain/dates";
import { downloadCsv } from "@/lib/csv";

export type ReportTab = "ringkasan" | "prediksi" | "keuangan";

export interface ReportProps {
  period: Period;
  onPeriod: (period: Period) => void;
  onTab: (tab: ReportTab) => void;
}

/** Kepala halaman yang sama untuk ketiga laporan. */
export function ReportFrame({
  tab,
  subtitle,
  period,
  onPeriod,
  onTab,
  csv,
  print,
  children,
}: ReportProps & {
  tab: ReportTab;
  subtitle: string;
  /** Null selama datanya belum ada, jadi tombolnya mati. */
  csv: (string | number)[][] | null;
  print: PrintContent | null;
  children: ReactNode;
}) {
  const picker = <PeriodPicker value={period} onChange={onPeriod} />;
  return (
    <>
      <PageHead
        title="Laporan"
        subtitle={subtitle}
        actions={
          <>
            {picker}
            <Button
              icon={<Download />}
              disabled={!csv}
              onClick={() => {
                if (!csv) return;
                downloadCsv(`laporan-${tab}-${period.from}-${period.to}`, csv);
                notifyDone("Laporan diunduh");
              }}
            >
              Unduh CSV
            </Button>
            <PrintButton
              disabled={!print}
              content={
                print ?? { heading: "", title: "", subtitle: "", fileName: "", sections: [] }
              }
              controls={
                <div className="grid gap-1.5">
                  <span className="type-label font-semibold">Periode</span>
                  {picker}
                </div>
              }
            />
          </>
        }
      />
      <div className="mb-5">
        <TabButtons
          label="Jenis laporan"
          value={tab}
          onChange={(value) => onTab(value as ReportTab)}
          items={[
            { value: "ringkasan", label: "Ringkasan" },
            { value: "prediksi", label: "Prediksi" },
            { value: "keuangan", label: "Keuangan" },
          ]}
        />
      </div>
      <Stack>{children}</Stack>
    </>
  );
}

export const EmptyReport = ({ period }: { period: Period }) => (
  <Card>
    <EmptyState icon={<CalendarX />} title="Belum ada catatan di periode ini">
      Tidak ada stok masuk atau keluar pada {formatRange(period.from, period.to)}. Pilih periode
      lain di atas untuk melihat laporan.
    </EmptyState>
  </Card>
);
