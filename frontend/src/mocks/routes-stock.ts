import type {
  Dashboard,
  AdminDashboard,
  DayDetail,
  ImportRow,
  MedicineInput,
  StockRecordInput,
  Task,
} from "@/api/types";
import {
  dayOf,
  daysBetween,
  formatDate,
  formatTime,
  now,
  shiftDay,
  today,
  type LocalDateTime,
} from "@/domain/dates";
import { formatNumber, shortPoNumber } from "@/domain/format";
import { isDraft } from "@/domain/purchase-order";
import { rolesFor } from "@/domain/roles";
import { allocateOutgoing, expiryGroup, StockError, usableBatches } from "@/domain/stock";
import { freeId, medicineIdFor, type Db, type DbTransaction, type DbUser } from "./db";
import { demandSeries, lastOutgoingAt, outgoingOn, predictedAt, predictedOn } from "./demand";
import * as seed from "./seed-data";
import { HttpError, route } from "./server";
import {
  activeMedicines,
  findOr404,
  logActivity,
  notifyIfCritical,
  stockOf,
  suggestions,
  viewBatch,
  viewMedicine,
  viewTransaction,
} from "./views";

let counter = 0;
const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}-${counter++}`;

const requireText = (value: unknown, field: string, message: string): string => {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) throw new HttpError(422, message, { [field]: message });
  return text;
};

/** Cari batch dengan nomor yang sama, atau buat baru. */
export function addToBatch(
  db: Db,
  medicineId: string,
  number: string,
  expiresOn: string,
  quantity: number,
): string {
  const id = `${medicineId}-${number.toLowerCase()}`;
  const existing = db.batches.find(
    (b) => b.medicineId === medicineId && b.number.toLowerCase() === number.toLowerCase(),
  );
  if (existing) {
    if (existing.expiresOn !== expiresOn) {
      const text = `Batch ${existing.number} sudah tercatat kedaluwarsa ${formatDate(existing.expiresOn)}. Cek lagi kemasannya.`;
      throw new HttpError(422, text);
    }
    existing.quantity += quantity;
    return existing.id;
  }
  db.batches.push({ id, number, medicineId, quantity, expiresOn });
  return id;
}

export function addTransaction(
  db: Db,
  entry: Omit<DbTransaction, "id" | "stockAfter">,
): DbTransaction {
  const trx: DbTransaction = {
    ...entry,
    id: newId("trx"),
    stockAfter: stockOf(db, entry.medicineId).physical,
  };
  db.transactions.unshift(trx);
  db.transactions.sort((a, b) => b.at.localeCompare(a.at));
  return trx;
}

function medicineFields(db: Db, body: Partial<MedicineInput>, selfId?: string) {
  const name = requireText(body.name, "name", "Isi nama obat.");
  const sku = requireText(body.sku, "sku", "Isi kode SKU.").toUpperCase();
  const taken = db.medicines.find((m) => m.sku === sku && m.id !== selfId);
  if (taken) {
    throw new HttpError(422, "Kode SKU sudah dipakai.", { sku: `Sudah dipakai ${taken.name}.` });
  }
  const safetyStock = Number(body.safetyStock);
  if (!Number.isInteger(safetyStock) || safetyStock < 1) {
    throw new HttpError(422, "Periksa batas aman.", {
      safetyStock: "Batas aman paling sedikit 1.",
    });
  }
  const unitPrice = body.unitPrice ?? null;
  if (unitPrice !== null && (!Number.isInteger(unitPrice) || unitPrice < 0)) {
    throw new HttpError(422, "Periksa harga satuan.", { unitPrice: "Isi angka 0 atau lebih." });
  }
  return {
    name,
    sku,
    unitPrice,
    category: requireText(body.category, "category", "Pilih kategori."),
    unit: requireText(body.unit, "unit", "Pilih satuan."),
    safetyStock,
    supplierId: requireText(body.supplierId, "supplierId", "Pilih supplier."),
  };
}

function record(db: Db, user: DbUser, body: StockRecordInput) {
  if (body.type !== "masuk" && body.type !== "keluar")
    throw new HttpError(422, "Pilih jenis catatan.");
  const place = requireText(
    body.place,
    "place",
    body.type === "keluar" ? "Pilih tujuan." : "Isi asal barang.",
  );
  if (!body.entries?.length) throw new HttpError(422, "Pilih paling sedikit satu obat.");
  const day = body.day || today();
  if (day > today()) throw new HttpError(422, "Tanggal tidak boleh setelah hari ini.");
  const at: LocalDateTime = day === today() ? now() : `${day}T12:00:00`;

  return body.entries.map((entry, index) => {
    const medicine = findOr404(db.medicines, entry.medicineId, "Obat");
    const before = stockOf(db, medicine.id).usable;
    const quantity = Number(entry.quantity);
    const field = `entries.${index}.quantity`;
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new HttpError(422, "Periksa jumlahnya.", { [field]: "Jumlah harus lebih dari 0." });
    }
    let used: DbTransaction["batches"];
    if (body.type === "keluar") {
      try {
        used = allocateOutgoing(
          db.batches.filter((b) => b.medicineId === medicine.id),
          quantity,
          today(),
          entry.batchId,
        );
      } catch (error) {
        if (!(error instanceof StockError)) throw error;
        const text = `Tersisa ${formatNumber(error.available)} ${medicine.unit}.`;
        throw new HttpError(422, `${medicine.name}: ${text}`, { [field]: text });
      }
      for (const part of used)
        db.batches.find((b) => b.id === part.batchId)!.quantity -= part.quantity;
    } else {
      const number = requireText(
        entry.batchNumber,
        `entries.${index}.batchNumber`,
        "Isi nomor batch.",
      );
      const expiresOn = requireText(
        entry.expiresOn,
        `entries.${index}.expiresOn`,
        "Isi tanggal kedaluwarsa.",
      );
      used = [{ batchId: addToBatch(db, medicine.id, number, expiresOn, quantity), quantity }];
    }
    const trx = addTransaction(db, {
      type: body.type,
      at,
      medicineId: medicine.id,
      quantity,
      place,
      note: body.note?.trim() ?? "",
      userId: user.id,
      correctionOf: null,
      demand: body.type === "keluar",
      batches: used,
    });
    notifyIfCritical(db, medicine.id, before, at);
    return trx;
  });
}

/** Ubah isi batch sebesar `delta`. Dipakai saat membatalkan atau mengoreksi catatan. */
function adjustBatches(db: Db, trx: DbTransaction, delta: number): DbTransaction["batches"] {
  const medicine = db.medicines.find((m) => m.id === trx.medicineId);
  if (delta >= 0) {
    const returned: DbTransaction["batches"] = [];
    let left = delta;
    const give = (batchId: string, quantity: number) => {
      const batch = db.batches.find((b) => b.id === batchId);
      if (!batch || quantity <= 0) return;
      batch.quantity += quantity;
      left -= quantity;
      returned.push({ batchId, quantity });
    };
    // Kembalikan ke batch asalnya, mulai dari yang terakhir diambil.
    if (trx.type === "keluar") {
      for (const part of [...trx.batches].reverse()) {
        give(part.batchId, Math.min(part.quantity, left));
      }
    }
    const fallback =
      trx.batches[0]?.batchId ??
      usableBatches(
        db.batches
          .filter((b) => b.medicineId === trx.medicineId)
          .map((b) => ({ ...b, quantity: 1 })),
        today(),
      ).at(-1)?.id;
    if (fallback) give(fallback, left);
    if (left > 0) {
      throw new HttpError(
        409,
        `${medicine?.name ?? "Obat"} belum punya batch yang bisa dipakai. Catat lewat Stok masuk dulu.`,
      );
    }
    return returned;
  }
  try {
    const used = allocateOutgoing(
      db.batches.filter((b) => b.medicineId === trx.medicineId),
      -delta,
      today(),
      trx.batches[0]?.batchId,
    );
    for (const part of used)
      db.batches.find((b) => b.id === part.batchId)!.quantity -= part.quantity;
    return used;
  } catch (error) {
    if (!(error instanceof StockError)) throw error;
    throw new HttpError(
      409,
      `Stok ${medicine?.name ?? "obat"} tinggal ${formatNumber(error.available)}, tidak cukup untuk koreksi ini.`,
    );
  }
}

const shelfB = (db: Db) =>
  (seed.shelves.b ?? [])
    .map((sku) => db.medicines.find((m) => m.sku === sku && m.active))
    .filter((m) => m !== undefined);

function tasks(db: Db): Task[] {
  if (db.blank) return [];
  const arriving = db.orders.filter((o) => o.status === "terkirim" && o.arrivesOn === today());
  const received = db.orders.filter((o) =>
    o.events.some((e) => e.type === "diterima" && dayOf(e.at) === today()),
  );
  const list: Task[] = [
    ...arriving.map((o) => ({
      id: o.id,
      title: `Terima kiriman ${shortPoNumber(o.number)}`,
      detail: `${db.suppliers.find((s) => s.id === o.supplierId)?.name}, ${o.items.length} item, tiba hari ini`,
      done: false,
      action: { label: "Terima", to: `/purchase-order/${o.id}/terima` },
    })),
    ...received.map((o) => ({
      id: o.id,
      title: `Terima kiriman ${shortPoNumber(o.number)}`,
      detail: `${o.items.length} item, masuk stok pukul ${formatTime(o.events.at(-1)!.at)}`,
      done: true,
      action: null,
    })),
  ];
  const count = db.tasksDone.hitung;
  list.push({
    id: "hitung",
    title: "Hitung stok rak B",
    detail: count ?? `${shelfB(db).length} jenis obat`,
    done: Boolean(count),
    action: count ? null : { label: "Mulai", to: "/hitung-stok/b" },
  });
  const morning: [string, string][] = [
    ["keluar", "Catat obat keluar pagi"],
    ["batch", "Pisahkan batch kedaluwarsa"],
    ["suhu", "Cek suhu kulkas insulin"],
  ];
  for (const [id, title] of morning) {
    list.push({
      id,
      title,
      detail: db.tasksDone[id] ?? "",
      done: Boolean(db.tasksDone[id]),
      action: null,
    });
  }
  return list;
}

const stockAccess = rolesFor("catat-stok");
const editAccess = rolesFor("ubah-obat");

export const stockRoutes = [
  route("GET", "/api/dashboard", ["manajer", "staf"], ({ db }): Dashboard => {
    const medicines = activeMedicines(db);
    const byStatus = (status: string) => medicines.filter((m) => m.status === status);
    const saran = suggestions(db);
    const name = (id: string) => db.suppliers.find((s) => s.id === id)?.name ?? "-";
    const groups = db.batches
      .filter((b) => b.quantity > 0)
      .map((b) => expiryGroup(b.expiresOn, today()));
    return {
      medicineCount: medicines.length,
      supplierCount: db.suppliers.filter((s) => s.active).length,
      counts: {
        kritis: byStatus("kritis").length,
        menipis: byStatus("menipis").length,
        aman: byStatus("aman").length,
      },
      urgent: [...medicines]
        .filter((m) => m.status !== "aman")
        .sort(
          (a, b) =>
            Number(a.status !== "kritis") - Number(b.status !== "kritis") ||
            (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9),
        )
        .slice(0, Math.max(3, Math.min(5, byStatus("kritis").length))),
      demand: demandSeries(db),
      drafts: db.orders
        .filter((o) => isDraft(o.status))
        .map((o) => ({ id: o.id, number: o.number, supplierName: name(o.supplierId) }))
        .sort((a, b) => a.number.localeCompare(b.number)),
      arriving: db.orders
        .filter((o) => o.status === "terkirim" && o.arrivesOn !== null && o.arrivesOn <= today())
        .map((o) => ({
          id: o.id,
          number: o.number,
          supplierName: name(o.supplierId),
          itemCount: o.items.length,
        })),
      batches: {
        expired: groups.filter((g) => g === "kedaluwarsa").length,
        soon: groups.filter((g) => g === "30" || g === "90").length,
      },
      suggestions: { open: saran.open.length, inDraft: saran.inDraft.length },
      tasks: tasks(db),
    };
  }),

  route(
    "GET",
    "/api/dashboard/admin",
    ["admin"],
    ({ db }): AdminDashboard => ({
      activeUsers: db.users.filter((u) => u.active).length,
      inactiveUsers: db.users.filter((u) => !u.active).length,
      activeSuppliers: db.suppliers.filter((s) => s.active).length,
      inactiveSuppliers: db.suppliers.filter((s) => !s.active).length,
      medicineCount: db.medicines.filter((m) => m.active).length,
      newMedicines: db.medicines.filter((m) => daysBetween(m.addedOn, today()) < 30).length,
      predictedAt: predictedAt(db),
      passwordRequests: db.users
        .filter((u) => u.active && u.passwordRequestedAt)
        .map((u) => ({ id: u.id, name: u.name, requestedAt: u.passwordRequestedAt! })),
      inactiveUserNames: db.users.filter((u) => !u.active).map((u) => u.name),
      suppliersWithoutContact: db.suppliers
        .filter((s) => s.active && !s.contact)
        .map((s) => ({ id: s.id, name: s.name })),
      activity: db.activity.slice(0, 3).map((a) => ({
        id: a.id,
        name: db.users.find((u) => u.id === a.userId)?.name ?? "Sistem",
        text: a.text,
        at: a.at,
      })),
      demand: demandSeries(db),
    }),
  ),

  route("GET", "/api/demand/:day", "semua", ({ db, params }): DayDetail => {
    const day = params.day!;
    const kind = day > today() ? "prediksi" : day === today() ? "hari-ini" : "tercatat";
    const items = kind === "prediksi" ? predictedOn(db, day) : outgoingOn(db, day);
    const list = [...items].map(([medicineId, quantity]) => {
      const m = db.medicines.find((x) => x.id === medicineId);
      return {
        medicineId,
        name: m?.name ?? "Obat dihapus",
        unit: m?.unit ?? "",
        stock: stockOf(db, medicineId).usable,
        quantity,
      };
    });
    list.sort((a, b) => b.quantity - a.quantity || a.name.localeCompare(b.name));
    return {
      day,
      kind,
      total: list.reduce((sum, i) => sum + i.quantity, 0),
      lastRecordedAt: kind === "hari-ini" ? lastOutgoingAt(db, day) : null,
      items: list,
    };
  }),

  route("GET", "/api/medicines", "semua", ({ db, query }) => {
    const list =
      query.get("all") === "1" ? db.medicines.map((m) => viewMedicine(db, m)) : activeMedicines(db);
    return list.sort(
      (a, b) => (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9) || a.sku.localeCompare(b.sku),
    );
  }),

  route("GET", "/api/medicines/:id", "semua", ({ db, params }) => {
    const medicine = findOr404(db.medicines, params.id!, "Obat");
    return {
      medicine: viewMedicine(db, medicine),
      demand: {
        ...demandSeries(db, medicine.id),
        lastRecordedAt: lastOutgoingAt(db, today(), medicine.id),
      },
      batches: db.batches
        .filter((b) => b.medicineId === medicine.id && b.quantity > 0)
        .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn))
        .map((b) => viewBatch(db, b)),
      transactions: db.transactions
        .filter((t) => t.medicineId === medicine.id)
        .slice(0, 8)
        .map((t) => viewTransaction(db, t)),
    };
  }),

  route("POST", "/api/medicines", editAccess, ({ db, user, body }) => {
    const input = body as MedicineInput;
    const fields = medicineFields(db, input);
    const id = freeId(db.medicines, medicineIdFor(fields.sku));
    db.medicines.push({
      ...fields,
      id,
      active: true,
      forecast30: 0,
      addedOn: today(),
    });
    const first = input.firstStock;
    if (first && Number(first.quantity) !== 0) {
      record(db, user, {
        type: "masuk",
        place: "Stok pertama",
        day: today(),
        note: "",
        entries: [
          {
            medicineId: id,
            quantity: Number(first.quantity),
            batchNumber: first.batchNumber,
            expiresOn: first.expiresOn,
          },
        ],
      });
    }
    logActivity(db, user, `menambah obat ${fields.name}`, now());
    return viewMedicine(db, findOr404(db.medicines, id, "Obat"));
  }),

  route("POST", "/api/medicines/import", editAccess, ({ db, user, body }) => {
    const rows = (body.rows ?? []) as ImportRow[];
    let suppliersAdded = 0;
    for (const row of rows) {
      let supplier = db.suppliers.find((s) => s.name.toLowerCase() === row.supplier.toLowerCase());
      if (!supplier) {
        supplier = {
          id: freeId(db.suppliers, medicineIdFor(row.supplier)),
          name: row.supplier,
          contact: null,
          email: null,
          phone: null,
          leadDays: 3,
          active: true,
          history: { orders: 0, onTime: 0, deliveries: 0, spend: 0 },
        };
        db.suppliers.push(supplier);
        suppliersAdded++;
      } else if (!supplier.active) {
        throw new HttpError(
          422,
          `${supplier.name} sedang nonaktif. Aktifkan dulu atau ganti di file.`,
        );
      }
      const fields = medicineFields(db, { ...row, supplierId: supplier.id });
      const id = freeId(db.medicines, medicineIdFor(fields.sku));
      db.medicines.push({
        ...fields,
        id,
        active: true,
        forecast30: 0,
        addedOn: today(),
      });
      if (row.stock > 0) {
        const batchId = addToBatch(db, id, "STOK-AWAL", shiftDay(today(), 365), row.stock);
        addTransaction(db, {
          type: "masuk",
          at: now(),
          medicineId: id,
          quantity: row.stock,
          place: "Stok awal dari file",
          note: "",
          userId: user.id,
          correctionOf: null,
          demand: false,
          batches: [{ batchId, quantity: row.stock }],
        });
      }
    }
    logActivity(db, user, `memasukkan ${rows.length} obat dari file`, now());
    return { added: rows.length, suppliersAdded };
  }),

  route("PATCH", "/api/medicines/:id", editAccess, ({ db, params, body }) => {
    const medicine = findOr404(db.medicines, params.id!, "Obat");
    if (body.active !== undefined && Object.keys(body).length === 1) {
      medicine.active = Boolean(body.active);
      return viewMedicine(db, medicine);
    }
    Object.assign(medicine, medicineFields(db, body as MedicineInput, medicine.id));
    return viewMedicine(db, medicine);
  }),

  route("GET", "/api/batches", rolesFor("batch"), ({ db }) => ({
    activeCount: db.batches.filter((b) => b.quantity > 0 && b.expiresOn >= today()).length,
    medicineCount: db.medicines.filter((m) => m.active).length,
    batches: db.batches
      .filter((b) => b.quantity > 0)
      .sort((a, b) => a.expiresOn.localeCompare(b.expiresOn))
      .map((b) => viewBatch(db, b)),
  })),

  route("POST", "/api/batches/:id/quarantine", rolesFor("batch"), ({ db, user, params, body }) => {
    const batch = findOr404(db.batches, params.id!, "Batch");
    if (batch.quantity <= 0) throw new HttpError(409, "Batch ini sudah kosong.");
    const medicine = findOr404(db.medicines, batch.medicineId, "Obat");
    const before = stockOf(db, medicine.id).usable;
    const quantity = batch.quantity;
    batch.quantity = 0;
    const at = now();
    const trx = addTransaction(db, {
      type: "keluar",
      at,
      medicineId: medicine.id,
      quantity,
      place: requireText(body.place, "place", "Pilih tempatnya."),
      note: `Batch ${batch.number} dipisahkan. ${body.note ?? ""}`.trim(),
      userId: user.id,
      correctionOf: null,
      demand: false,
      batches: [{ batchId: batch.id, quantity }],
    });
    db.destroyed.push({
      transactionId: trx.id,
      day: today(),
      medicineId: medicine.id,
      quantity,
      value: quantity * (medicine.unitPrice ?? 0),
    });
    notifyIfCritical(db, medicine.id, before, at);
    return null;
  }),

  route("GET", "/api/transactions", stockAccess, ({ db, query }) => {
    const list = db.transactions.map((t) => viewTransaction(db, t));
    const q = query.get("q")?.toLowerCase().trim();
    const day = query.get("day");
    const type = query.get("type");
    const user = query.get("user");
    const place = query.get("place");
    const medicineId = query.get("medicineId");
    const items = list.filter(
      (t) =>
        (!q || `${t.medicineName} ${t.sku} ${t.place}`.toLowerCase().includes(q)) &&
        (!day || dayOf(t.at) === day) &&
        (!type || t.type === type) &&
        (!user || t.userName === user) &&
        (!place || t.place === place) &&
        (!medicineId || t.medicineId === medicineId),
    );
    const days = new Map<string, number>();
    for (const t of list) days.set(dayOf(t.at), (days.get(dayOf(t.at)) ?? 0) + 1);
    return {
      total: list.length,
      from: list.at(-1) ? dayOf(list.at(-1)!.at) : null,
      to: list[0] ? dayOf(list[0].at) : null,
      days: [...days].map(([d, count]) => ({ day: d, count })),
      users: [...new Set(list.map((t) => t.userName))].sort(),
      places: [...new Set(list.map((t) => t.place))].sort(),
      items,
    };
  }),

  route("POST", "/api/transactions", stockAccess, ({ db, user, body }) => {
    const created = record(db, user, body as StockRecordInput);
    logActivity(
      db,
      user,
      body.type === "keluar" ? "mencatat obat keluar" : "mencatat obat masuk",
      created[0]!.at,
    );
    return { ids: created.map((t) => t.id) };
  }),

  route("POST", "/api/transactions/undo", stockAccess, ({ db, user, body }) => {
    const ids = (body.ids ?? []) as string[];
    for (const id of ids) {
      const trx = findOr404(db.transactions, id, "Catatan");
      if (trx.userId !== user.id)
        throw new HttpError(403, "Hanya pencatatnya yang bisa mengurungkan.");
      if (db.transactions.some((t) => t.correctionOf === id)) {
        throw new HttpError(409, "Catatan ini sudah dikoreksi.");
      }
      if (trx.type === "keluar") {
        for (const part of trx.batches) {
          const batch = db.batches.find((b) => b.id === part.batchId);
          if (batch) batch.quantity += part.quantity;
        }
      } else {
        adjustBatches(db, trx, -trx.quantity);
      }
      db.transactions = db.transactions.filter((t) => t.id !== id);
      db.destroyed = db.destroyed.filter((d) => d.transactionId !== id);
    }
    return null;
  }),

  route("POST", "/api/transactions/:id/correct", stockAccess, ({ db, user, params, body }) => {
    const trx = findOr404(db.transactions, params.id!, "Catatan");
    if (trx.correctionOf) throw new HttpError(409, "Koreksi tidak bisa dikoreksi lagi.");
    if (db.transactions.some((t) => t.correctionOf === trx.id)) {
      throw new HttpError(409, "Catatan ini sudah pernah dikoreksi.");
    }
    const quantity = Number(body.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      throw new HttpError(422, "Periksa jumlahnya.", { quantity: "Isi angka 0 atau lebih." });
    }
    const difference = quantity - trx.quantity;
    if (difference === 0) {
      throw new HttpError(422, "Jumlahnya sama dengan catatan lama.", {
        quantity: "Jumlahnya sama dengan catatan lama.",
      });
    }
    const before = stockOf(db, trx.medicineId).usable;
    // Keluar lebih banyak berarti stok turun lagi, begitu juga masuk yang ternyata lebih sedikit.
    const stockDelta = trx.type === "keluar" ? -difference : difference;
    const batches = adjustBatches(db, trx, stockDelta);
    const destroyed = db.destroyed.find((d) => d.transactionId === trx.id);
    if (destroyed) {
      destroyed.value = Math.round((destroyed.value / destroyed.quantity) * quantity);
      destroyed.quantity = quantity;
      if (quantity === 0) db.destroyed = db.destroyed.filter((d) => d !== destroyed);
    }
    const at = now();
    addTransaction(db, {
      type: stockDelta < 0 ? "keluar" : "masuk",
      at,
      medicineId: trx.medicineId,
      quantity: Math.abs(difference),
      place: `Koreksi, ${String(body.reason ?? "salah ketik").toLowerCase()}`,
      note: "",
      userId: user.id,
      correctionOf: trx.id,
      demand: trx.demand,
      demandDay: dayOf(trx.at),
      batches,
    });
    notifyIfCritical(db, trx.medicineId, before, at);
    return null;
  }),

  route("GET", "/api/stock-counts/:shelf", stockAccess, ({ db, params }) => {
    if (params.shelf !== "b" || shelfB(db).length === 0) {
      throw new HttpError(404, "Rak tidak ditemukan.");
    }
    return {
      shelf: "B",
      lines: shelfB(db).map((m) => ({
        medicineId: m.id,
        name: m.name,
        sku: m.sku,
        unit: m.unit,
        recorded: stockOf(db, m.id).usable,
      })),
    };
  }),

  route("POST", "/api/stock-counts/:shelf", stockAccess, ({ db, user, body }) => {
    const lines = (body.lines ?? []) as { medicineId: string; counted: number }[];
    const at = now();
    let changed = 0;
    for (const line of lines) {
      const medicine = findOr404(db.medicines, line.medicineId, "Obat");
      const recorded = stockOf(db, medicine.id).usable;
      if (!Number.isInteger(line.counted) || line.counted < 0) {
        throw new HttpError(422, `Periksa hitungan ${medicine.name}.`);
      }
      const difference = line.counted - recorded;
      if (difference === 0) continue;
      changed++;
      const stub = {
        type: "masuk",
        medicineId: medicine.id,
        batches: [],
      } as unknown as DbTransaction;
      const batches = adjustBatches(db, stub, difference);
      addTransaction(db, {
        type: difference < 0 ? "keluar" : "masuk",
        at,
        medicineId: medicine.id,
        quantity: Math.abs(difference),
        place: "Hitung stok rak B",
        note: String(body.reason ?? ""),
        userId: user.id,
        correctionOf: null,
        demand: false,
        batches,
      });
      notifyIfCritical(db, medicine.id, recorded, at);
    }
    db.tasksDone.hitung = `${lines.length} jenis obat, ${changed ? `${changed} selisih` : "semua sama"}`;
    return null;
  }),
];
