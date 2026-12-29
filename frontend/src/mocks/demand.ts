import { dayOf, daysBetween, eachDay, shiftDay, today, type DayString } from "@/domain/dates";
import type { DemandPoint, DemandSeries } from "@/api/types";
import type { Db } from "./db";
import * as seed from "./seed-data";

/** Transaksi rinci tersimpan delapan hari terakhir. Hari sebelumnya diringkas dari pola contoh. */
const DETAILED_FROM = -7;
const OLDEST = -365;
const BLOCK = 21;

type Items = Map<string, number>;
const archiveCache = new WeakMap<object, Map<number, Items>>();

function weightsFor(db: Db): { id: string; total: number }[] {
  const blockTotal = seed.dailyOut.slice(0, BLOCK).reduce((a, b) => a + b, 0);
  const known = new Map<string, number>();
  for (const [sku, monthTotal] of Object.entries(seed.monthTotals)) {
    const medicine = db.medicines.find((m) => m.sku === sku);
    if (!medicine) continue;
    const recent = [
      ...seed.recentOutgoing.filter((row) => row[2] === sku).map((row) => row[3]),
      ...seed.earlierDays.flatMap((d) => d.top.filter(([s]) => s === sku).map(([, q]) => q)),
    ].reduce((a, b) => a + b, 0);
    known.set(medicine.id, Math.max(0, monthTotal - recent));
  }
  const knownTotal = [...known.values()].reduce((a, b) => a + b, 0);
  const rest = db.medicines.filter((m) => !known.has(m.id) && m.addedOn <= db.baseDay);
  const restForecast = rest.reduce((a, m) => a + m.forecast30, 0) || 1;
  return [
    ...[...known].map(([id, total]) => ({ id, total })),
    ...rest.map((m) => ({
      id: m.id,
      total: ((blockTotal - knownTotal) * m.forecast30) / restForecast,
    })),
  ];
}

function archive(db: Db): Map<number, Items> {
  const key = db.medicines;
  const cached = archiveCache.get(key);
  if (cached) return cached;
  const result = new Map<number, Items>();
  const weights = weightsFor(db);
  const given = new Map<string, number>();
  const blockTotal = seed.dailyOut.slice(0, BLOCK).reduce((a, b) => a + b, 0);
  let cumulative = 0;
  // Tiap hari diisi oleh obat yang jatahnya paling tertinggal, sehingga totalnya pas.
  for (let i = 0; i < BLOCK && weights.length > 0; i++) {
    const total = seed.dailyOut[i]!;
    cumulative += total;
    const lag = weights.map((w) => ({
      id: w.id,
      value: (w.total * cumulative) / blockTotal - (given.get(w.id) ?? 0),
    }));
    const items: Items = new Map();
    let left = total;
    for (const { id, value } of lag) {
      const take = Math.min(left, Math.max(0, Math.floor(value)));
      if (take > 0) items.set(id, take);
      left -= take;
    }
    lag.sort((a, b) => b.value - Math.floor(b.value) - (a.value - Math.floor(a.value)));
    for (let j = 0; left > 0; j = (j + 1) % lag.length, left--) {
      const { id } = lag[j]!;
      items.set(id, (items.get(id) ?? 0) + 1);
    }
    for (const [id, quantity] of items) given.set(id, (given.get(id) ?? 0) + quantity);
    result.set(i - 28, items);
  }
  archiveCache.set(key, result);
  return result;
}

function archivedItems(db: Db, offset: number): Items {
  if (db.blank || offset < OLDEST || offset >= DETAILED_FROM) return new Map();
  const block = archive(db);
  if (offset >= -28) return block.get(offset) ?? new Map();
  // Bulan-bulan lama memakai pola yang sama, sedikit lebih ramai.
  const source = block.get(-28 + ((((offset + 28) % BLOCK) + BLOCK) % BLOCK)) ?? new Map();
  const items: Items = new Map(source);
  const total = [...items.values()].reduce((a, b) => a + b, 0);
  const extra = Math.round(total * 0.03);
  const first = db.medicines[0]?.id;
  if (first && extra) items.set(first, (items.get(first) ?? 0) + extra);
  return items;
}

const sum = (items: Items) => [...items.values()].reduce((a, b) => a + b, 0);

/** Unit keluar per obat pada satu tanggal. */
export function outgoingOn(db: Db, day: DayString): Items {
  const items = new Map(archivedItems(db, daysBetween(today(), day)));
  for (const trx of db.transactions) {
    if (!trx.demand || (trx.demandDay ?? dayOf(trx.at)) !== day) continue;
    const next = (items.get(trx.medicineId) ?? 0) + (trx.type === "keluar" ? 1 : -1) * trx.quantity;
    items.set(trx.medicineId, next);
  }
  for (const [id, quantity] of items) if (quantity <= 0) items.delete(id);
  return items;
}

export const outgoingTotal = (db: Db, day: DayString, medicineId?: string) => {
  const items = outgoingOn(db, day);
  return medicineId ? (items.get(medicineId) ?? 0) : sum(items);
};

export function incomingTotal(db: Db, from: DayString, to: DayString): number {
  const base = today();
  const archived = db.blank
    ? 0
    : eachDay(from, to).reduce((total, day) => {
        const offset = daysBetween(base, day);
        const month = offset < -28 ? ((offset + 28) % 30) - 1 : offset;
        const hit = seed.archivedIncoming.find(([o]) => o === month);
        return (
          total + (hit && offset >= OLDEST ? Math.round(hit[1] * (offset < -28 ? 1.1 : 1)) : 0)
        );
      }, 0);
  return (
    archived +
    db.transactions
      .filter((t) => !t.demand && dayOf(t.at) >= from && dayOf(t.at) <= to)
      .reduce((total, t) => {
        if (t.type === "masuk") return total + t.quantity;
        return t.correctionOf ? total - t.quantity : total;
      }, 0)
  );
}

export const hasRecords = (db: Db, from: DayString, to: DayString) =>
  db.transactions.some((t) => dayOf(t.at) >= from && dayOf(t.at) <= to) ||
  (!db.blank && to >= shiftDay(today(), OLDEST) && from < shiftDay(today(), DETAILED_FROM));

/** Prediksi per obat untuk satu hari ke depan. */
export function predictedOn(db: Db, day: DayString): Items {
  const index = daysBetween(today(), day) - 1;
  const target = db.blank ? undefined : seed.upcoming[index];
  const items: Items = new Map();
  if (!target) return items;
  const [total, types] = target;
  const active = db.medicines.filter((m) => m.active && m.forecast30 > 0);
  for (const medicine of active) {
    const known = seed.upcomingByMedicine[medicine.sku]?.[index];
    if (known) items.set(medicine.id, known);
  }
  const others = active
    .filter((m) => !items.has(m.id))
    .sort((a, b) => b.forecast30 - a.forecast30)
    .slice(0, Math.max(0, types - items.size));
  let left = total - sum(items) - others.length;
  others.forEach((m) => items.set(m.id, 1));
  const weight = others.reduce((a, m) => a + m.forecast30, 0) || 1;
  const pool = Math.max(0, left);
  for (const m of others) {
    const add = Math.min(left, Math.floor((pool * m.forecast30) / weight));
    items.set(m.id, 1 + Math.max(0, add));
    left -= Math.max(0, add);
  }
  for (let i = 0; left > 0 && others.length > 0; i = (i + 1) % others.length, left--) {
    items.set(others[i]!.id, items.get(others[i]!.id)! + 1);
  }
  return items;
}

/** Prediksi yang dulu dibuat untuk hari yang sudah lewat. */
export function pastPrediction(db: Db, day: DayString): number {
  if (db.blank) return 0;
  const offset = daysBetween(today(), day);
  if (offset > 0) return 0;
  if (offset >= -28) return seed.dailyPredicted[28 + offset]!;
  return Math.round(outgoingTotal(db, day) * (0.94 + (Math.abs(offset * 7) % 13) / 100));
}

export function lastOutgoingAt(db: Db, day: DayString, medicineId?: string) {
  return db.transactions
    .filter(
      (t) =>
        t.type === "keluar" &&
        t.demand &&
        !t.correctionOf &&
        dayOf(t.at) === day &&
        (!medicineId || t.medicineId === medicineId),
    )
    .reduce<string | null>((latest, t) => (!latest || t.at > latest ? t.at : latest), null);
}

export const predictedAt = (db: Db) => (db.blank ? null : `${today()}T06:00:00`);

export function demandSeries(db: Db, medicineId?: string, back = 7, ahead = 6): DemandSeries {
  const base = today();
  const points = eachDay(shiftDay(base, -back), base).map(
    (day): DemandPoint => ({
      day,
      kind: day === base ? "hari-ini" : "tercatat",
      quantity: outgoingTotal(db, day, medicineId),
    }),
  );
  if (!db.blank) {
    for (const day of eachDay(shiftDay(base, 1), shiftDay(base, ahead))) {
      const items = predictedOn(db, day);
      const quantity = medicineId ? (items.get(medicineId) ?? 0) : sum(items);
      points.push({ day, kind: "prediksi", quantity });
    }
  }
  const empty = points.every((p) => p.quantity === 0);
  return {
    points: empty ? [] : points,
    lastRecordedAt: lastOutgoingAt(db, base),
    predictedAt: predictedAt(db),
  };
}
