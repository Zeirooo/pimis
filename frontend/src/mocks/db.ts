import {
  dayOf,
  daysBetween,
  formatShortDate,
  now,
  shiftDay,
  today,
  toDateTime,
  type DayString,
  type LocalDateTime,
} from "@/domain/dates";
import type { PoStatus } from "@/domain/purchase-order";
import type { Role } from "@/domain/roles";
import type { Notification, NotificationSettings, PoEvent, TransactionType } from "@/api/types";
import * as seed from "./seed-data";

export interface DbMedicine {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  safetyStock: number;
  supplierId: string | null;
  unitPrice: number | null;
  active: boolean;
  forecast30: number;
  addedOn: DayString;
}
export interface DbBatch {
  id: string;
  number: string;
  medicineId: string;
  quantity: number;
  expiresOn: DayString;
}
export interface DbTransaction {
  id: string;
  type: TransactionType;
  at: LocalDateTime;
  medicineId: string;
  quantity: number;
  stockAfter: number;
  place: string;
  note: string;
  userId: string;
  correctionOf: string | null;
  /** Ikut dihitung sebagai permintaan. Koreksi catatan keluar juga ikut, pemisahan batch tidak. */
  demand: boolean;
  /** Tanggal permintaan yang dikoreksi, kalau berbeda dari tanggal koreksinya. */
  demandDay?: DayString;
  batches: { batchId: string; quantity: number }[];
}
export interface DbOrder {
  id: string;
  number: string;
  supplierId: string;
  status: PoStatus;
  createdAt: LocalDateTime;
  createdBy: string | null;
  arrivesOn: DayString | null;
  note: string;
  items: { medicineId: string; quantity: number; received: number; unitPrice: number }[];
  events: PoEvent[];
  rejection: { reason: string; explanation: string } | null;
  archived: boolean;
}
export interface DbSupplier {
  id: string;
  name: string;
  contact: string | null;
  email: string | null;
  phone: string | null;
  leadDays: number;
  active: boolean;
  history: { orders: number; onTime: number; deliveries: number; spend: number };
}
export interface DbUser {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: Role;
  active: boolean;
  lastLoginAt: LocalDateTime | null;
  passwordRequestedAt: LocalDateTime | null;
  photo: string | null;
  notifications: NotificationSettings;
  devices: { id: string; name: string; lastUsedAt: LocalDateTime }[];
}
export interface DbNotification extends Omit<Notification, "read"> {
  roles: Role[];
  topic: keyof NotificationSettings;
  readBy: string[];
}
export interface Db {
  version: number;
  baseDay: DayString;
  touched: boolean;
  /** Tanpa riwayat lama, untuk mencoba keadaan pertama kali. */
  blank: boolean;
  nextPo: number;
  medicines: DbMedicine[];
  batches: DbBatch[];
  transactions: DbTransaction[];
  orders: DbOrder[];
  suppliers: DbSupplier[];
  users: DbUser[];
  notifications: DbNotification[];
  sessions: { token: string; userId: string }[];
  tasksDone: Record<string, string>;
  activity: { id: string; userId: string; text: string; at: LocalDateTime }[];
  destroyed: {
    transactionId?: string;
    day: DayString;
    medicineId: string;
    quantity: number;
    value: number;
  }[];
}

const VERSION = 1;
const KEY = "pimis:data-contoh";

export const defaultNotifications = (): NotificationSettings => ({
  kritis: { app: true, email: true },
  menipis: { app: true, email: false },
  batch: { app: true, email: true },
  draf: { app: true, email: true },
  kiriman: { app: true, email: false },
  ditolak: { app: true, email: false },
});

const slug = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, "-");
/** Id dibuat dari nama atau kode yang bisa berubah, jadi yang sudah terpakai diberi nomor. */
export function freeId(list: { id: string }[], base: string): string {
  let id = base;
  for (let n = 2; list.some((item) => item.id === id); n++) id = `${base}-${n}`;
  return id;
}
export const medicineIdFor = (sku: string) => slug(sku);
export const userIdFor = (username: string) => username.replace(/\./g, "-");

/** Jam contoh hari ini tidak boleh di masa depan kalau situs dibuka pagi-pagi. */
function clock(day0: DayString, offset: number, time: string): LocalDateTime {
  const value = `${shiftDay(day0, offset)}T${time}:00`;
  if (offset !== 0 || value <= now()) return value;
  const [h = 0, m = 0] = time.split(":").map(Number);
  const current = new Date();
  const elapsed = current.getHours() * 60 + current.getMinutes();
  const minutes = Math.floor(((h * 60 + m) / (12 * 60)) * elapsed);
  const at = new Date(current);
  at.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return toDateTime(at);
}

function seedMedicines(day0: DayString): DbMedicine[] {
  return [...seed.namedMedicines, ...seed.otherMedicines].map((row, index) => {
    const [name, sku, category, unit, stock, safetyStock, days, supplierId, unitPrice] = row;
    return {
      id: medicineIdFor(sku),
      sku,
      name,
      category,
      unit,
      safetyStock,
      supplierId,
      unitPrice,
      active: true,
      forecast30: seed.knownForecast[sku] ?? Math.max(1, Math.round((stock * 30) / (days + 0.5))),
      addedOn: shiftDay(day0, index >= 92 ? -(index - 88) : -400),
    };
  });
}

const TOTAL_ACTIVE_BATCHES = 142;

function seedBatches(day0: DayString): DbBatch[] {
  const batches: DbBatch[] = seed.knownBatches.map(([sku, number, quantity, days]) => ({
    id: slug(number),
    number,
    medicineId: medicineIdFor(sku),
    quantity,
    expiresOn: shiftDay(day0, days),
  }));
  const known = new Set(seed.knownBatches.map(([sku]) => sku));
  const rest = [...seed.namedMedicines, ...seed.otherMedicines].filter(
    ([, sku]) => !known.has(sku),
  );
  const active = batches.filter((b) => b.expiresOn >= day0).length;
  const doubled = TOTAL_ACTIVE_BATCHES - active - rest.length;
  let serial = 200;
  rest.forEach(([, sku, , , stock], index) => {
    const parts =
      index < doubled ? [Math.floor(stock * 0.4), stock - Math.floor(stock * 0.4)] : [stock];
    parts.forEach((quantity, part) => {
      const number = `BTH-26-${serial++}`;
      batches.push({
        id: slug(number),
        number,
        medicineId: medicineIdFor(sku),
        quantity,
        expiresOn: shiftDay(day0, 150 + part * 190 + ((index * 37) % 170)),
      });
    });
  });
  return batches;
}

/** Bagi jumlah unit ke beberapa obat, masing-masing paling sedikit satu dan paling banyak `max`. */
function spread(total: number, count: number, max: number): number[] {
  const result = Array.from({ length: count }, () => 1);
  let left = total - count;
  for (let i = 0; left > 0; i = (i + 1) % count) {
    if (result[i]! < max || result.every((q) => q >= max)) {
      result[i]! += 1;
      left -= 1;
    }
  }
  return result;
}

function seedTransactions(day0: DayString, medicines: DbMedicine[], batches: DbBatch[]) {
  const dimas = "dimas-arya";
  const sekar = "sekar-ayu";
  type Draft = Omit<DbTransaction, "id" | "stockAfter">;
  const drafts: Draft[] = [];
  const add = (
    type: TransactionType,
    offset: number,
    time: string,
    sku: string,
    quantity: number,
    place: string,
    userId: string,
  ) =>
    drafts.push({
      type,
      at: clock(day0, offset, time),
      medicineId: medicineIdFor(sku),
      quantity,
      place,
      note: "",
      userId,
      correctionOf: null,
      demand: type === "keluar",
      batches: [],
    });

  for (const [offset, time, sku, quantity, place, who] of seed.recentOutgoing) {
    add("keluar", offset, time, sku, quantity, place, who === "Dimas Arya" ? dimas : sekar);
  }
  const byForecast = [...medicines].sort((a, b) => b.forecast30 - a.forecast30);
  for (const { offset, types, top } of seed.earlierDays) {
    const total = seed.dailyOut[28 + offset]!;
    const named = new Set(top.map(([sku]) => sku));
    const others = byForecast.filter((m) => !named.has(m.sku)).slice(0, types - top.length);
    const left = total - top.reduce((sum, [, quantity]) => sum + quantity, 0);
    const max = Math.max(1, Math.min(5, top[5]![1]));
    const lines: [string, number][] = [
      ...top,
      ...spread(left, others.length, max).map((q, i): [string, number] => [others[i]!.sku, q]),
    ];
    lines.forEach(([sku, quantity], index) => {
      const minutes = 16 * 60 + 3 - Math.round((index * 470) / lines.length);
      const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      const place = seed.places[(index + offset * -1) % seed.places.length]!;
      add("keluar", offset, time, sku, quantity, place, index % 2 ? dimas : sekar);
    });
  }
  for (const [offset, time, sku, quantity, place] of seed.recentIncoming) {
    add("masuk", offset, time, sku, quantity, place, sekar);
  }

  // Stok sesudahnya dihitung mundur dari stok sekarang, supaya riwayatnya nyambung.
  const running = new Map<string, number>();
  for (const batch of batches) {
    running.set(batch.medicineId, (running.get(batch.medicineId) ?? 0) + batch.quantity);
  }
  drafts.sort((a, b) => b.at.localeCompare(a.at));
  return drafts.map((draft, index): DbTransaction => {
    const after = running.get(draft.medicineId) ?? 0;
    running.set(
      draft.medicineId,
      draft.type === "keluar" ? after + draft.quantity : after - draft.quantity,
    );
    return { ...draft, id: `trx-${drafts.length - index}`, stockAfter: after };
  });
}

function seedOrders(day0: DayString, medicines: DbMedicine[]): DbOrder[] {
  const year = day0.slice(0, 4);
  const at = (offset: number, time: string) => clock(day0, offset, time);
  const R = "Ratna Pramesti";
  const D = "Dimas Arya";
  const S = "Sekar Ayu";
  const price = (sku: string) => medicines.find((m) => m.sku === sku)!.unitPrice!;
  const order = (
    serial: string,
    supplierId: string,
    status: PoStatus,
    createdBy: string | null,
    lines: [string, number][],
    events: PoEvent[],
    extra: Partial<DbOrder> = {},
  ): DbOrder => {
    const number = `PO-${year}-${serial}`;
    return {
      id: slug(number),
      number,
      supplierId,
      status,
      createdAt: events[0]!.at,
      createdBy,
      arrivesOn: null,
      note: "",
      items: lines.map(([sku, quantity]) => ({
        medicineId: medicineIdFor(sku),
        quantity,
        received: status === "selesai" ? quantity : 0,
        unitPrice: price(sku),
      })),
      events,
      rejection: null,
      archived: true,
      ...extra,
    };
  };
  const done = (
    created: number,
    arrived: number,
    times: [string, string, string, string],
    by: string,
    note = "semua sesuai",
  ): PoEvent[] => [
    { type: "dibuat", at: at(created, times[0]), by },
    { type: "disetujui", at: at(created, times[1]), by: R },
    { type: "terkirim", at: at(created, times[2]), by: null },
    { type: "diterima", at: at(arrived, times[3]), by, note },
  ];

  return [
    order(
      "0150",
      "kalbe-farma",
      "draf-sistem",
      null,
      [
        ["MED-2087", 60],
        ["MED-3105", 80],
      ],
      [{ type: "dibuat", at: at(0, "06:00"), by: null }],
    ),
    order(
      "0149",
      "kimia-farma",
      "draf-manual",
      D,
      [
        ["MED-4412", 500],
        ["MED-1023", 1000],
        ["MED-1040", 300],
      ],
      [{ type: "dibuat", at: at(0, "07:40"), by: D }],
    ),
    order(
      "0148",
      "kimia-farma",
      "terkirim",
      D,
      [
        ["MED-1023", 1000],
        ["MED-4412", 200],
        ["MED-3342", 300],
        ["MED-1877", 200],
      ],
      [
        { type: "dibuat", at: at(-2, "08:05"), by: D },
        { type: "disetujui", at: at(-2, "08:40"), by: R },
        { type: "terkirim", at: at(-2, "08:45"), by: null },
      ],
      { arrivesOn: day0 },
    ),
    order(
      "0147",
      "dexa-medica",
      "disetujui",
      D,
      [
        ["MED-2041", 2000],
        ["MED-4420", 150],
      ],
      [
        { type: "dibuat", at: at(-3, "09:20"), by: D },
        { type: "disetujui", at: at(-1, "08:30"), by: R },
      ],
    ),
    order(
      "0146",
      "sanbe-farma",
      "ditolak",
      S,
      [["MED-3318", 2000]],
      [
        { type: "dibuat", at: at(-8, "14:20"), by: S },
        { type: "ditolak", at: at(-7, "08:15"), by: R },
      ],
      {
        rejection: {
          reason: "Jumlah terlalu besar",
          explanation: "Pesan 2.000 tablet, sedangkan perkiraan 30 hari hanya 342 tablet.",
        },
      },
    ),
    order(
      "0141",
      "kimia-farma",
      "selesai",
      D,
      [
        ["MED-4412", 400],
        ["MED-2260", 2000],
        ["MED-6014", 2000],
      ],
      done(
        -11,
        -9,
        ["09:10", "11:00", "11:10", "10:25"],
        D,
        `susulan terakhir ${formatShortDate(shiftDay(day0, -5))}`,
      ),
    ),
    order(
      "0139",
      "kimia-farma",
      "selesai",
      D,
      [
        ["MED-1023", 3000],
        ["MED-1881", 1500],
        ["MED-1877", 1500],
        ["MED-2260", 1500],
        ["MED-1052", 1050],
      ],
      done(
        -14,
        -12,
        ["08:50", "11:00", "11:10", "11:05"],
        D,
        `susulan terakhir ${formatShortDate(shiftDay(day0, -5))}`,
      ),
    ),
    order(
      "0138",
      "kalbe-farma",
      "selesai",
      S,
      [
        ["MED-2091", 30],
        ["MED-5184", 900],
        ["MED-3351", 440],
      ],
      done(-22, -19, ["09:35", "10:20", "10:30", "13:40"], S),
    ),
    order(
      "0137",
      "sanbe-farma",
      "selesai",
      D,
      [
        ["MED-9003", 150],
        ["MED-9001", 120],
      ],
      done(-28, -24, ["08:25", "09:10", "09:20", "11:15"], D),
    ),
  ];
}

function seedNotifications(day0: DayString): DbNotification[] {
  const year = day0.slice(0, 4);
  const at = (offset: number, time: string) => clock(day0, offset, time);
  const po = (serial: string) => `/purchase-order/po-${year}-${serial}`;
  const all = ["ratna-pramesti", "hendra-gunawan", "dimas-arya"];
  const n = (
    id: string,
    kind: DbNotification["kind"],
    topic: DbNotification["topic"],
    title: string,
    detail: string,
    time: LocalDateTime,
    to: string,
    roles: Role[],
    readBy: string[],
  ): DbNotification => ({ id, kind, topic, title, detail, at: time, to, roles, readBy });
  return [
    n(
      "n1",
      "kritis",
      "kritis",
      "Amoxicillin 500 mg kritis",
      "Sisa 18 kapsul, habis besok",
      at(0, "08:42"),
      "/inventori/med-4412",
      ["manajer", "staf"],
      ["dimas-arya"],
    ),
    n(
      "n2",
      "draf",
      "draf",
      `PO-${year}-0149 menunggu persetujuan`,
      "Kimia Farma, Rp 868.000, dari Dimas",
      at(0, "07:40"),
      po("0149"),
      ["manajer"],
      [],
    ),
    n(
      "n3",
      "draf",
      "draf",
      `PO-${year}-0150 menunggu persetujuan`,
      "Kalbe Farma, Rp 8.470.000, saran sistem",
      at(0, "06:00"),
      po("0150"),
      ["manajer"],
      [],
    ),
    n(
      "n4",
      "kiriman",
      "kiriman",
      `PO-${year}-0148 tiba hari ini`,
      "Kimia Farma, 4 item",
      at(0, "05:30"),
      po("0148"),
      ["manajer", "staf"],
      ["ratna-pramesti", "hendra-gunawan"],
    ),
    n(
      "n5",
      "batch",
      "batch",
      "6 batch perlu dicek",
      "Kedaluwarsa dalam 90 hari",
      at(-1, "07:00"),
      "/batch",
      ["manajer", "staf"],
      all,
    ),
    n(
      "n6",
      "disetujui",
      "draf",
      `PO-${year}-0147 disetujui`,
      "Oleh Ratna Pramesti",
      at(-1, "08:30"),
      po("0147"),
      ["manajer", "staf"],
      all,
    ),
    n(
      "n7",
      "draf",
      "draf",
      "Sekar Ayu meminta kata sandi baru",
      "Kirim tautannya dari halaman akun",
      at(0, "08:20"),
      "/pengguna/sekar-ayu",
      ["admin"],
      [],
    ),
  ];
}

function seedUsers(day0: DayString): DbUser[] {
  return seed.users.map(([name, role, active, days, time, phone]) => {
    const username = name.toLowerCase().replace(" ", ".");
    return {
      id: userIdFor(username),
      name,
      username,
      email: `${username}@rumahsakit.example`,
      phone,
      role,
      active,
      lastLoginAt: clock(day0, -days, time),
      passwordRequestedAt: username === "sekar.ayu" ? clock(day0, 0, "08:20") : null,
      photo: null,
      notifications: defaultNotifications(),
      devices: [{ id: "hp", name: "Chrome di Android", lastUsedAt: clock(day0, -1, "19:24") }],
    };
  });
}

function seedSuppliers(): DbSupplier[] {
  return seed.suppliers.map(
    ([id, name, contact, phone, leadDays, active, orders, onTime, deliveries, spend]) => ({
      id,
      name,
      contact,
      phone,
      email: contact ? `${contact.toLowerCase().replace(" ", ".")}@supplier.example` : null,
      leadDays,
      active,
      history: { orders, onTime, deliveries, spend },
    }),
  );
}

export function createDb(day0: DayString = today()): Db {
  const medicines = seedMedicines(day0);
  const batches = seedBatches(day0);
  return {
    version: VERSION,
    baseDay: day0,
    touched: false,
    blank: false,
    nextPo: 151,
    medicines,
    batches,
    transactions: seedTransactions(day0, medicines, batches),
    orders: seedOrders(day0, medicines),
    suppliers: seedSuppliers(),
    users: seedUsers(day0),
    notifications: seedNotifications(day0),
    sessions: [],
    tasksDone: {
      keluar: "10 catatan, sampai pukul 08.42",
      batch: "1 batch Ibuprofen dipindah ke karantina",
      suhu: "4 derajat, pukul 07.10",
    },
    activity: [
      {
        id: "a1",
        userId: "dimas-arya",
        text: "mencatat obat keluar",
        at: clock(day0, 0, "08:42"),
      },
      {
        id: "a2",
        userId: "wulan-sasmita",
        text: "menambah supplier",
        at: clock(day0, -1, "10:05"),
      },
      {
        id: "a3",
        userId: "ratna-pramesti",
        text: "menyetujui PO-0147",
        at: clock(day0, -1, "08:30"),
      },
    ],
    destroyed: [{ day: shiftDay(day0, -1), medicineId: "med-1040", quantity: 480, value: 200_000 }],
  };
}

/** Akun tetap ada, tetapi belum ada obat, supplier, atau catatan. */
export function createBlankDb(day0: DayString = today()): Db {
  const full = createDb(day0);
  return {
    ...full,
    blank: true,
    touched: true,
    nextPo: 1,
    medicines: [],
    batches: [],
    transactions: [],
    orders: [],
    suppliers: [],
    notifications: [],
    tasksDone: {},
    activity: [],
    destroyed: [],
  };
}

const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2})?$/;

/** Geser semua tanggal supaya data contoh selalu terasa baru, termasuk catatan milik pengguna. */
export function shiftDb<T>(value: T, days: number): T {
  if (typeof value === "string") {
    return (DATE.test(value) ? shiftDay(dayOf(value), days) + value.slice(10) : value) as T;
  }
  if (Array.isArray(value)) return value.map((item) => shiftDb(item, days)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, shiftDb(item, days)]),
    ) as T;
  }
  return value;
}

let memory: Db | null = null;

function read(): Db | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Db;
    return parsed.version === VERSION ? parsed : null;
  } catch {
    return null;
  }
}

export function getDb(): Db {
  const stored = read() ?? memory;
  const day0 = today();
  if (stored && stored.baseDay === day0) return (memory = stored);
  if (stored?.touched) {
    memory = shiftDb(stored, daysBetween(stored.baseDay, day0));
    // Tugas harian mulai lagi setiap hari.
    memory.tasksDone = stored.blank ? {} : createDb(day0).tasksDone;
  } else {
    // Belum ada perubahan: buat ulang dari awal, sesi masuk tetap dipertahankan.
    memory = { ...createDb(day0), sessions: stored?.sessions ?? [] };
  }
  saveDb(memory);
  return memory;
}

export function saveDb(db: Db): void {
  memory = db;
  try {
    localStorage.setItem(KEY, JSON.stringify(db));
  } catch {
    // Penyimpanan penuh atau dimatikan: perubahan tetap berlaku sampai tab ditutup.
  }
}

export function resetDb(blank = false): Db {
  const sessions = getDb().sessions;
  const fresh = { ...(blank ? createBlankDb() : createDb()), sessions };
  saveDb(fresh);
  return fresh;
}
