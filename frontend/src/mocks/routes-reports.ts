import type { PredictionRow, ReportFinance, ReportPrediction, ReportSummary } from "@/api/types";
import { dayOf, daysBetween, eachDay, shiftDay, today, type DayString } from "@/domain/dates";
import { isDraft, orderSpend } from "@/domain/purchase-order";
import { rolesFor } from "@/domain/roles";
import { expiryGroup } from "@/domain/stock";
import type { Db } from "./db";
import {
  hasRecords,
  incomingTotal,
  outgoingOn,
  outgoingTotal,
  pastPrediction,
  predictedAt,
} from "./demand";
import * as seed from "./seed-data";
import { HttpError, route } from "./server";
import { activeMedicines } from "./views";

const access = rolesFor("laporan");

function period(query: URLSearchParams): { from: DayString; to: DayString } {
  const from = query.get("from") ?? `${today().slice(0, 8)}01`;
  const to = query.get("to") ?? today();
  if (from > to) throw new HttpError(422, "Tanggal awal harus sebelum tanggal akhir.");
  if (daysBetween(from, to) > 366)
    throw new HttpError(422, "Pilih periode paling lama satu tahun.");
  const clamp = (day: DayString) => (day > today() ? today() : day);
  return { from: clamp(from), to: clamp(to) };
}

/** Periode pembanding: tanggal yang sama bulan sebelumnya. */
function previousMonth(day: DayString): DayString {
  const [y = 0, m = 0, d = 0] = day.split("-").map(Number);
  const last = new Date(y, m - 1, 0).getDate();
  const month = m === 1 ? 12 : m - 1;
  const year = m === 1 ? y - 1 : y;
  return `${year}-${String(month).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

const monthEnd = (month: string): DayString => {
  const [y = 0, m = 0] = month.split("-").map(Number);
  return `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
};
/** Rata-rata nilai satu PO lama, untuk memperkirakan jumlahnya di data contoh. */
const ARCHIVED_ORDER_VALUE = 3_600_000;

const sumOut = (db: Db, from: DayString, to: DayString) =>
  eachDay(from, to).reduce((total, day) => total + outgoingTotal(db, day), 0);

const change = (current: number, previous: number) =>
  previous > 0 ? Math.round(((current - previous) / previous) * 100) : null;

function outgoingByMedicine(db: Db, from: DayString, to: DayString): Map<string, number> {
  const totals = new Map<string, number>();
  for (const day of eachDay(from, to)) {
    for (const [id, quantity] of outgoingOn(db, day)) {
      totals.set(id, (totals.get(id) ?? 0) + quantity);
    }
  }
  return totals;
}

/** Selisih prediksi per obat. Obat tanpa angka khusus diberi selisih kecil yang tetap. */
function quality(sku: string): [number, number] {
  const known = seed.predictionQuality[sku];
  if (known) return known;
  const n = Number(sku.replace(/\D/g, ""));
  const miss = 0.05 + ((n * 13) % 12) / 100;
  return [n % 2 ? 1 + miss : 1 - miss, 74 + (n % 22)];
}

export const reportRoutes = [
  route("GET", "/api/reports/summary", access, ({ db, query }): ReportSummary => {
    const { from, to } = period(query);
    const totals = outgoingByMedicine(db, from, to);
    const previous = { from: previousMonth(from), to: previousMonth(to) };
    const outgoing = [...totals.values()].reduce((a, b) => a + b, 0);
    const incoming = incomingTotal(db, from, to);
    const categories = new Map<string, number>();
    for (const [id, quantity] of totals) {
      const category = db.medicines.find((m) => m.id === id)?.category ?? "Lainnya";
      categories.set(category, (categories.get(category) ?? 0) + quantity);
    }
    const sorted = [...categories]
      .filter(([name]) => name !== "Lainnya")
      .sort((a, b) => b[1] - a[1]);
    const rest =
      sorted.slice(5).reduce((sum, [, q]) => sum + q, 0) + (categories.get("Lainnya") ?? 0);
    // Kosong dari riwayat lama, ditambah catatan yang membuat stok habis di periode ini.
    const outs = new Set<string>();
    if (!db.blank) {
      for (const [offset, sku] of seed.stockouts) {
        const day = shiftDay(today(), offset);
        const id = db.medicines.find((m) => m.sku === sku)?.id;
        if (id && day >= from && day <= to) outs.add(`${id}|${day}`);
      }
    }
    for (const t of db.transactions) {
      const day = dayOf(t.at);
      if (t.stockAfter === 0 && day >= from && day <= to) outs.add(`${t.medicineId}|${day}`);
    }
    return {
      from,
      to,
      previous,
      empty: !hasRecords(db, from, to),
      incoming,
      incomingChange: change(incoming, incomingTotal(db, previous.from, previous.to)),
      outgoing,
      outgoingChange: change(outgoing, sumOut(db, previous.from, previous.to)),
      criticalNow: activeMedicines(db).filter((m) => m.status === "kritis").length,
      stockouts: {
        medicines: new Set([...outs].map((key) => key.split("|")[0])).size,
        days: outs.size,
      },
      daily: eachDay(from, to).map((day) => ({
        day,
        kind: day === today() ? "hari-ini" : "tercatat",
        quantity: outgoingTotal(db, day),
      })),
      byCategory: [
        ...sorted.slice(0, 5).map(([name, quantity]) => ({ name, quantity })),
        ...(rest > 0 ? [{ name: "Lainnya", quantity: rest }] : []),
      ],
      topMedicines: [...totals]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([id, quantity]) => ({
          name: db.medicines.find((m) => m.id === id)?.name ?? "Obat dihapus",
          quantity,
        })),
    };
  }),

  route("GET", "/api/reports/predictions", access, ({ db, query }): ReportPrediction => {
    const { from, to } = period(query);
    const totals = outgoingByMedicine(db, from, to);
    const days = daysBetween(from, to) + 1;
    const rows = db.medicines
      .filter((m) => m.active && m.forecast30 > 0)
      .map((m): PredictionRow => {
        const [ratio, confidence] = quality(m.sku);
        const actual = totals.get(m.id) ?? 0;
        const predicted = Math.round(actual * ratio);
        const accuracy = actual
          ? Math.max(0, Math.round((1 - Math.abs(predicted - actual) / actual) * 100))
          : predicted === 0
            ? 100
            : 0;
        return {
          medicineId: m.id,
          name: m.name,
          sku: m.sku,
          predicted,
          actual,
          accuracy,
          confidence,
        };
      })
      .sort((a, b) => a.confidence - b.confidence || a.name.localeCompare(b.name));
    const count = rows.length || 1;
    return {
      from,
      to,
      empty: !hasRecords(db, from, to) || rows.length === 0,
      calculatedAt: predictedAt(db),
      accuracy: rows.reduce((sum, r) => sum + r.accuracy, 0) / count,
      averageMiss:
        rows.reduce((sum, r) => sum + Math.abs(r.predicted - r.actual), 0) / count / days,
      daily: eachDay(from, to).map((day) => ({
        day,
        actual: outgoingTotal(db, day),
        predicted: pastPrediction(db, day),
      })),
      rows,
    };
  }),

  route("GET", "/api/reports/finance", access, ({ db, query }): ReportFinance => {
    const { from, to } = period(query);
    const price = (id: string) => db.medicines.find((m) => m.id === id)?.unitPrice ?? 0;
    const inStock = db.batches.filter((b) => b.quantity > 0 && b.expiresOn >= today());
    const expiring = inStock.filter((b) => expiryGroup(b.expiresOn, today()) !== "aman");
    const committed = db.orders.filter((o) => !isDraft(o.status) && o.status !== "ditolak");
    const month = today().slice(0, 7);
    const within = (a: DayString, b: DayString) =>
      committed.filter((o) => dayOf(o.createdAt) >= a && dayOf(o.createdAt) <= b);
    const inPeriod = within(from, to);
    const destroyed = db.destroyed.filter((d) => d.day >= from && d.day <= to);
    const monthly: ReportFinance["monthly"] = [];
    const archived = { spend: 0, count: 0 };
    let cursor = month;
    for (let i = 0; i < 12; i++) {
      const own = committed
        .filter((o) => o.createdAt.slice(0, 7) === cursor)
        .reduce((sum, o) => sum + orderSpend(o), 0);
      const history = i === 0 || db.blank ? 0 : (seed.monthlySpend.at(-i) ?? 0) * 1_000_000;
      monthly.unshift({ month: `${cursor}-01`, amount: Math.max(own, history), current: i === 0 });
      // PO lama hanya tersimpan sebagai jumlah per bulan. Ambil bagian yang masuk periode ini.
      const length = daysBetween(`${cursor}-01`, monthEnd(cursor)) + 1;
      const start = from > `${cursor}-01` ? from : `${cursor}-01`;
      const end = to < monthEnd(cursor) ? to : monthEnd(cursor);
      const share = Math.max(0, daysBetween(start, end) + 1) / length;
      const missing = Math.max(0, history - own) * share;
      archived.spend += missing;
      archived.count += Math.round(missing / ARCHIVED_ORDER_VALUE);
      cursor = previousMonth(`${cursor}-01`).slice(0, 7);
    }
    const suppliers = new Map<string, number>();
    if (archived.spend > 0) {
      for (const [id, part] of seed.spendShare) suppliers.set(id, archived.spend * part);
    }
    for (const o of inPeriod) {
      suppliers.set(o.supplierId, (suppliers.get(o.supplierId) ?? 0) + orderSpend(o));
    }
    return {
      from,
      to,
      available: db.medicines.some((m) => m.unitPrice),
      stockValue: inStock.reduce((sum, b) => sum + b.quantity * price(b.medicineId), 0),
      medicineCount: db.medicines.filter((m) => m.active).length,
      spend: archived.spend + inPeriod.reduce((sum, o) => sum + orderSpend(o), 0),
      orderCount: archived.count + inPeriod.length,
      spendPrevious: monthly.at(-2)?.amount ?? 0,
      expiringValue: expiring.reduce((sum, b) => sum + b.quantity * price(b.medicineId), 0),
      expiringBatches: expiring.length,
      destroyedValue: destroyed.reduce((sum, d) => sum + d.value, 0),
      destroyedBatches: destroyed.length,
      monthly,
      bySupplier: [...suppliers]
        .map(([id, amount]) => ({
          name: db.suppliers.find((s) => s.id === id)?.name ?? "-",
          amount,
        }))
        .sort((a, b) => b.amount - a.amount),
    };
  }),
];
