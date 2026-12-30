import { useState } from "react";
import type { DemandSeries } from "@/api/types";
import { BarChart, ChartFoot, Legend } from "@/components/charts/bar-chart";
import { Card, cardBody, CardHead } from "@/components/ui/layout";
import { formatNumber } from "@/domain/format";
import { DayDrawer } from "./day-drawer";
import { demandAverages, demandBars, todayLegend } from "./series";

/** Grafik permintaan. Setiap batang membuka daftar obat di tanggal itu. */
export function DemandCard({
  series,
  title = "Permintaan harian",
  description = "Unit keluar, semua kategori. Pilih batang untuk melihat rinciannya.",
  unit = "unit",
  detail = true,
}: {
  series: DemandSeries;
  title?: string;
  description?: string;
  unit?: string;
  /** Rincian per obat hanya masuk akal untuk grafik semua obat. */
  detail?: boolean;
}) {
  const [day, setDay] = useState<string | null>(null);
  const { past, next } = demandAverages(series);
  return (
    <Card>
      <CardHead
        title={title}
        description={description}
        end={
          <Legend
            items={[
              { kind: "past", label: "Tercatat" },
              { kind: "now", label: todayLegend(series) },
              { kind: "predicted", label: "Prediksi" },
            ]}
          />
        }
      />
      <div className={cardBody}>
        <BarChart
          label={`${title}, ${description}`}
          bars={demandBars(series.points, unit)}
          selected={day}
          onSelect={detail ? setDay : undefined}
        />
        <ChartFoot>
          {past ? (
            <span>
              Rata-rata {past.span}: {formatNumber(past.average)} {unit} per hari
            </span>
          ) : null}
          {next ? (
            <span>
              Prediksi {next.span}: {formatNumber(next.average)} {unit} per hari
            </span>
          ) : null}
        </ChartFoot>
      </div>
      {detail ? <DayDrawer day={day} onClose={() => setDay(null)} /> : null}
    </Card>
  );
}
