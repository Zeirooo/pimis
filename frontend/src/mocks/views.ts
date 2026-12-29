import type {
  Batch,
  Medicine,
  PurchaseOrder,
  Supplier,
  Suggestion,
  Suggestions,
  Transaction,
  User,
} from "@/api/types";
import { daysBetween, today } from "@/domain/dates";
import { firstName, formatNumber } from "@/domain/format";
import { isDraft, poTotal } from "@/domain/purchase-order";
import type { Role } from "@/domain/roles";
import {
  daysOfStock,
  runOutLabel,
  stockStatus,
  SUGGEST_WITHIN_DAYS,
  suggestedOrder,
} from "@/domain/stock";
import type { Db, DbMedicine, DbNotification, DbOrder, DbTransaction, DbUser } from "./db";
import { predictedAt } from "./demand";
import { HttpError } from "./server";

export const publicUser = (user: DbUser): User => {
  const { notifications: _n, devices: _d, ...rest } = user;
  return rest;
};

export function findOr404<T extends { id: string }>(list: T[], id: string, what: string): T {
  const found = list.find((item) => item.id === id);
  if (!found) throw new HttpError(404, `${what} tidak ditemukan.`);
  return found;
}

export function stockOf(db: Db, medicineId: string) {
  const day = today();
  let usable = 0;
  let expired = 0;
  for (const batch of db.batches) {
    if (batch.medicineId !== medicineId) continue;
    if (batch.expiresOn < day) expired += batch.quantity;
    else usable += batch.quantity;
  }
  return { usable, expired, physical: usable + expired };
}

const isOpenOrder = (order: DbOrder) =>
  isDraft(order.status) || ["disetujui", "terkirim", "menunggu-susulan"].includes(order.status);

export function onOrderFor(db: Db, medicineId: string): Medicine["onOrder"] {
  return db.orders.filter(isOpenOrder).flatMap((order) =>
    order.items
      .filter((item) => item.medicineId === medicineId && item.quantity > item.received)
      .map((item) => ({
        poId: order.id,
        poNumber: order.number,
        quantity: item.quantity - item.received,
        status: order.status,
        arrivesOn: order.arrivesOn,
      })),
  );
}

export function viewMedicine(db: Db, m: DbMedicine): Medicine {
  const { usable, expired } = stockOf(db, m.id);
  return {
    id: m.id,
    sku: m.sku,
    name: m.name,
    category: m.category,
    unit: m.unit,
    safetyStock: m.safetyStock,
    supplierId: m.supplierId,
    supplierName: db.suppliers.find((s) => s.id === m.supplierId)?.name ?? null,
    unitPrice: m.unitPrice,
    active: m.active,
    stock: usable,
    expiredStock: expired,
    status: stockStatus(usable, m.safetyStock),
    forecast30: m.forecast30,
    daysLeft: daysOfStock(usable, m.forecast30),
    onOrder: onOrderFor(db, m.id),
  };
}

export const activeMedicines = (db: Db) =>
  db.medicines.filter((m) => m.active).map((m) => viewMedicine(db, m));

export function viewBatch(db: Db, batch: Db["batches"][number]): Batch {
  const medicine = db.medicines.find((m) => m.id === batch.medicineId);
  return { ...batch, medicineName: medicine?.name ?? "-", unit: medicine?.unit ?? "" };
}

export function viewTransaction(db: Db, trx: DbTransaction): Transaction {
  const medicine = db.medicines.find((m) => m.id === trx.medicineId);
  return {
    id: trx.id,
    type: trx.type,
    at: trx.at,
    medicineId: trx.medicineId,
    medicineName: medicine?.name ?? "Obat dihapus",
    sku: medicine?.sku ?? "-",
    unit: medicine?.unit ?? "",
    quantity: trx.quantity,
    stockAfter: trx.stockAfter,
    place: trx.place,
    note: trx.note,
    userName: db.users.find((u) => u.id === trx.userId)?.name ?? "Sistem",
    correctionOf: trx.correctionOf,
    corrected: db.transactions.some((t) => t.correctionOf === trx.id),
  };
}

const inTransit = (order: DbOrder) =>
  ["disetujui", "terkirim", "menunggu-susulan"].includes(order.status);

export function incomingFor(db: Db, medicineId: string, exceptOrderId?: string): number {
  return db.orders
    .filter((o) => inTransit(o) && o.id !== exceptOrderId)
    .flatMap((o) => o.items)
    .filter((i) => i.medicineId === medicineId)
    .reduce((total, i) => total + Math.max(0, i.quantity - i.received), 0);
}

export function viewOrder(db: Db, order: DbOrder): PurchaseOrder {
  const supplier = db.suppliers.find((s) => s.id === order.supplierId);
  return {
    id: order.id,
    number: order.number,
    supplierId: order.supplierId,
    supplierName: supplier?.name ?? "-",
    supplierContact: supplier?.contact ?? null,
    supplierEmail: supplier?.email ?? null,
    status: order.status,
    createdAt: order.createdAt,
    createdBy: order.createdBy,
    arrivesOn: order.arrivesOn,
    note: order.note,
    rejection: order.rejection,
    events: order.events,
    total: poTotal(order.items),
    items: order.items.map((item) => {
      const medicine = db.medicines.find((m) => m.id === item.medicineId);
      const stock = stockOf(db, item.medicineId).usable;
      const incoming = incomingFor(db, item.medicineId, order.id);
      const forecast30 = medicine?.forecast30 ?? 0;
      return {
        ...item,
        medicineName: medicine?.name ?? "-",
        sku: medicine?.sku ?? "-",
        unit: medicine?.unit ?? "",
        stock,
        incoming,
        forecast30,
        coversDays: daysOfStock(stock + incoming + item.quantity - item.received, forecast30),
      };
    }),
  };
}

export function viewSupplier(db: Db, supplier: Db["suppliers"][number]): Supplier {
  const { history: _h, ...rest } = supplier;
  return {
    ...rest,
    medicineCount: db.medicines.filter((m) => m.active && m.supplierId === supplier.id).length,
  };
}

export function suggestions(db: Db): Suggestions {
  const open: Suggestion[] = [];
  const inDraft: Suggestions["inDraft"] = [];
  for (const medicine of activeMedicines(db)) {
    const supplier = db.suppliers.find((s) => s.id === medicine.supplierId && s.active);
    if (!supplier || medicine.daysLeft === null || medicine.daysLeft > SUGGEST_WITHIN_DAYS)
      continue;
    const drafts = medicine.onOrder.filter((o) => isDraft(o.status));
    const draftQuantity = drafts.reduce((total, d) => total + d.quantity, 0);
    const incoming = incomingFor(db, medicine.id);
    const base: Suggestion = {
      medicineId: medicine.id,
      medicineName: medicine.name,
      sku: medicine.sku,
      supplierId: supplier.id,
      supplierName: supplier.name,
      leadDays: supplier.leadDays,
      stock: medicine.stock,
      forecast30: medicine.forecast30,
      incoming,
      daysLeft: medicine.daysLeft,
      suggested: suggestedOrder({ ...medicine, incoming, inDraft: 0 }),
    };
    if (drafts[0]) {
      inDraft.push({
        ...base,
        draftQuantity,
        poId: drafts[0].poId,
        poNumber: drafts[0].poNumber,
      });
    } else if (base.suggested > 0) {
      open.push(base);
    }
  }
  open.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  inDraft.sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
  return { calculatedAt: predictedAt(db), open, inDraft };
}

export function notify(
  db: Db,
  roles: Role[],
  entry: Pick<DbNotification, "kind" | "topic" | "title" | "detail" | "to" | "at">,
): void {
  db.notifications.unshift({
    ...entry,
    id: `n${Date.now()}-${db.notifications.length}`,
    roles,
    readBy: [],
  });
}

/** Beri tahu begitu sebuah obat turun ke bawah batas aman. */
export function notifyIfCritical(db: Db, medicineId: string, before: number, at: string): void {
  const m = db.medicines.find((x) => x.id === medicineId)!;
  const after = stockOf(db, medicineId).usable;
  if (stockStatus(before, m.safetyStock) === "kritis") return;
  if (stockStatus(after, m.safetyStock) !== "kritis") return;
  const days = daysOfStock(after, m.forecast30);
  notify(db, ["manajer", "staf"], {
    kind: "kritis",
    topic: "kritis",
    title: `${m.name} kritis`,
    detail:
      days === null
        ? `Sisa ${formatNumber(after)} ${m.unit}`
        : `Sisa ${formatNumber(after)} ${m.unit}, habis ${runOutLabel(days).toLowerCase()}`,
    to: `/inventori/${m.id}`,
    at,
  });
}

export function logActivity(db: Db, user: DbUser, text: string, at: string): void {
  db.activity.unshift({ id: `a${Date.now()}-${db.activity.length}`, userId: user.id, text, at });
  db.activity = db.activity.slice(0, 30);
}

export const byLine = (name: string | null) => (name ? `dari ${firstName(name)}` : "saran sistem");
export const daysLeftOf = (day: string) => daysBetween(today(), day);
