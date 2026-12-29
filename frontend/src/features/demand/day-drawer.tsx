import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { dayQuery } from "@/api/queries";
import type { DayDetail } from "@/api/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/layout";
import { Drawer } from "@/components/ui/overlay";
import { PrintButton, type PrintContent } from "@/components/print/print-dialog";
import { formatDate, formatLongDate, formatTime } from "@/domain/dates";
import { formatNumber } from "@/domain/format";
import { CircleAlert } from "lucide-react";

const words = {
  tercatat: { badge: "Tercatat", total: "Unit keluar", heading: "Obat keluar" },
  "hari-ini": { badge: "Hari ini", total: "Unit keluar", heading: "Obat keluar" },
  prediksi: { badge: "Prediksi", total: "Perkiraan unit keluar", heading: "Perkiraan obat keluar" },
} as const;

const printContent = (data: DayDetail): PrintContent => {
  const word = words[data.kind];
  const day = formatDate(data.day);
  return {
    heading: `Cetak rincian ${day}`,
    title: `${word.heading} ${day}`,
    subtitle: formatLongDate(data.day),
    fileName: `rincian-${data.day}`,
    sections: [
      {
        label: "Angka utama",
        blocks: [
          {
            type: "stats",
            items: [
              { label: word.total, value: formatNumber(data.total) },
              { label: "Jenis obat", value: formatNumber(data.items.length) },
            ],
          },
        ],
      },
      {
        label: "Daftar obat",
        blocks: [
          {
            type: "table",
            title: "Daftar obat",
            columns: [
              { label: "Obat", width: 6 },
              { label: "Satuan", width: 2 },
              { label: "Jumlah", width: 2, align: "right" },
            ],
            rows: data.items.map((i) => [i.name, i.unit, formatNumber(i.quantity)]),
          },
        ],
      },
    ],
  };
};

const shown = 6;

/** Isi satu batang: obat apa saja yang keluar atau diperkirakan keluar pada tanggal itu. */
export function DayDrawer({ day, onClose }: { day: string | null; onClose: () => void }) {
  // Tanggal terakhir disimpan supaya isi panel tidak hilang selama panel menutup.
  const [last, setLast] = useState(day);
  if (day && day !== last) setLast(day);
  return last ? <DayPanel key={last} day={last} open={Boolean(day)} onClose={onClose} /> : null;
}

function DayPanel({ day, open, onClose }: { day: string; open: boolean; onClose: () => void }) {
  const { data, error, refetch } = useQuery({ ...dayQuery(day), enabled: open });
  const [all, setAll] = useState(false);
  const items = data ? (all ? data.items : data.items.slice(0, shown)) : [];
  const rest = data?.items.slice(shown) ?? [];

  return (
    <Drawer
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={formatLongDate(day)}
      footer={
        data?.items.length ? (
          <>
            {rest.length ? (
              <Button aria-expanded={all} onClick={() => setAll(!all)}>
                {all ? "Tampilkan lebih sedikit" : "Lihat semua jenis"}
              </Button>
            ) : null}
            <PrintButton content={printContent(data)} />
          </>
        ) : null
      }
    >
      {error ? (
        <EmptyState
          icon={<CircleAlert />}
          title="Rincian belum bisa dimuat"
          action={<Button onClick={() => refetch()}>Coba lagi</Button>}
        >
          {error.message}
        </EmptyState>
      ) : !data ? (
        <div role="status" aria-label="Memuat rincian" className="grid gap-4">
          <Skeleton className="h-20" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-4 rounded-lg bg-subtle p-4">
            <dl className="flex gap-8">
              <div>
                <dt className="type-label text-muted">{words[data.kind].total}</dt>
                <dd className="type-number tabular">{formatNumber(data.total)}</dd>
              </div>
              <div>
                <dt className="type-label text-muted">Jenis obat</dt>
                <dd className="type-number tabular">{formatNumber(data.items.length)}</dd>
              </div>
            </dl>
            <Badge tone={data.kind === "prediksi" ? "neutral" : "brand"}>
              {words[data.kind].badge}
            </Badge>
          </div>
          {data.kind === "hari-ini" && data.lastRecordedAt ? (
            <p className="type-label mt-3 text-muted">
              Catatan terakhir pukul {formatTime(data.lastRecordedAt)}.
            </p>
          ) : null}
          {data.kind === "prediksi" ? (
            <p className="type-label mt-3 text-muted">
              Ini perkiraan dari pola pemakaian, bukan catatan. Angkanya bisa berubah besok.
            </p>
          ) : null}
          {items.length ? (
            <ul className="mt-2 divide-y divide-line">
              {items.map((item) => (
                <li key={item.medicineId} className="flex items-center gap-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="type-small block font-semibold">{item.name}</span>
                    <span className="type-label block text-muted">
                      Stok sekarang {formatNumber(item.stock)} {item.unit}
                    </span>
                  </span>
                  <span className="type-small tabular text-right font-semibold">
                    {formatNumber(item.quantity)} {item.unit}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="type-small mt-6 text-center text-muted">
              Belum ada obat keluar di tanggal ini.
            </p>
          )}
          {!all && rest.length ? (
            <p className="type-label border-t border-line pt-3 text-muted">
              {formatNumber(rest.length)} jenis lainnya,{" "}
              {formatNumber(rest.reduce((sum, i) => sum + i.quantity, 0))} unit.
            </p>
          ) : null}
        </>
      )}
    </Drawer>
  );
}
