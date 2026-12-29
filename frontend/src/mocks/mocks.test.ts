import { setupServer } from "msw/node";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { actions } from "@/api/actions";
import { api, ApiError } from "@/api/client";
import { clearToken, setToken } from "@/api/session";
import type {
  Dashboard,
  MedicineDetail,
  PurchaseOrder,
  ReportFinance,
  ReportPrediction,
  ReportSummary,
  Suggestions,
} from "@/api/types";
import type { TransactionList, BatchList } from "@/api/queries";
import { shiftDay, today } from "@/domain/dates";
import { createDb, getDb, resetDb, saveDb } from "./db";
import { predictedOn } from "./demand";
import { handlers } from "./handlers";

const server = setupServer(...handlers);
const realFetch = globalThis.fetch;

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
  const mocked = globalThis.fetch;
  // Node butuh alamat lengkap, di browser cukup jalurnya.
  globalThis.fetch = (input, init) =>
    mocked(typeof input === "string" ? new URL(input, "http://localhost") : input, init);
});
afterAll(() => {
  server.close();
  globalThis.fetch = realFetch;
});
beforeEach(async () => {
  localStorage.clear();
  resetDb();
  await as("manajer");
});

const as = async (role: string) => setToken((await actions.demoLogin(role)).token, true);
const stock = async (id: string) =>
  (await api<MedicineDetail>(`/api/medicines/${id}`)).medicine.stock;
const po = (n: string) => `po-${today().slice(0, 4)}-${n}`;
const fails = async (run: Promise<unknown>): Promise<ApiError> => {
  try {
    await run;
  } catch (error) {
    if (error instanceof ApiError) return error;
    throw error;
  }
  throw new Error("Seharusnya ditolak");
};
const keluar = (medicineId: string, quantity: number, batchId?: string) =>
  actions.recordStock({
    type: "keluar",
    place: "ICU",
    day: today(),
    note: "",
    entries: [{ medicineId, quantity, batchId }],
  });

describe("data contoh", () => {
  it("cocok dengan angka di layar", async () => {
    const d = await api<Dashboard>("/api/dashboard");
    expect(d.medicineCount).toBe(96);
    expect(d.supplierCount).toBe(11);
    expect(d.counts).toEqual({ kritis: 3, menipis: 9, aman: 84 });
    expect(d.urgent.map((m) => m.daysLeft)).toEqual([1, 2, 4]);
    expect(d.demand.points.map((p) => p.quantity)).toEqual([
      128, 143, 117, 161, 179, 88, 77, 151, 168, 155, 193, 204, 107, 97,
    ]);
    expect(d.drafts).toHaveLength(2);
    expect(d.batches).toEqual({ expired: 1, soon: 5 });
    const batches = await api<BatchList>("/api/batches");
    expect(batches.activeCount).toBe(142);
    const trx = await api<TransactionList>("/api/transactions");
    expect(trx.total).toBe(206);
    expect(trx.days.map((x) => x.count)).toEqual([10, 11, 9, 33, 37, 35, 38, 33]);
  });

  it("riwayat stok nyambung dan tidak pernah minus", () => {
    const db = createDb();
    expect(Math.min(...db.transactions.map((t) => t.stockAfter))).toBeGreaterThanOrEqual(0);
    expect(db.transactions.every((t) => t.at <= `${today()}T23:59:59`)).toBe(true);
  });

  it("saran pesan dan prediksi sama dengan layar", async () => {
    const saran = await api<Suggestions>("/api/restock-suggestions");
    expect(saran.open.map((s) => [s.sku, s.suggested])).toEqual([
      ["MED-5190", 120],
      ["MED-1877", 100],
    ]);
    expect(saran.inDraft).toHaveLength(4);
    const items = predictedOn(getDb(), shiftDay(today(), 1));
    expect([...items.values()].reduce((a, b) => a + b, 0)).toBe(168);
    expect(items.size).toBe(36);
  });

  it("laporan dihitung dari catatan", async () => {
    const range = `?from=${shiftDay(today(), -28)}&to=${today()}`;
    const s = await api<ReportSummary>(`/api/reports/summary${range}`);
    expect(s.outgoing).toBe(3964);
    expect(s.topMedicines[0]).toEqual({ name: "Paracetamol 500 mg", quantity: 912 });
    expect(s.byCategory.reduce((a, c) => a + c.quantity, 0)).toBe(3964);
    const p = await api<ReportPrediction>(`/api/reports/predictions${range}`);
    expect(p.rows).toHaveLength(96);
    expect(p.daily.reduce((a, d) => a + d.actual, 0)).toBe(3964);
    const f = await api<ReportFinance>(`/api/reports/finance${range}`);
    expect(f.monthly).toHaveLength(12);
    expect(f.bySupplier.reduce((a, b) => a + b.amount, 0)).toBe(f.spend);
  });
});

describe("catat stok", () => {
  it("mengurangi batch yang paling cepat kedaluwarsa dulu", async () => {
    await keluar("med-4412", 8);
    const detail = await api<MedicineDetail>("/api/medicines/med-4412");
    expect(detail.medicine.stock).toBe(10);
    expect(detail.batches.map((b) => b.quantity)).toEqual([10]);
    expect(detail.transactions[0]).toMatchObject({ quantity: 8, stockAfter: 10, type: "keluar" });
  });

  it("menolak jumlah melebihi stok tanpa mengubah apa pun", async () => {
    const error = await fails(keluar("med-4412", 19));
    expect(error.status).toBe(422);
    expect(error.fields["entries.0.quantity"]).toContain("18");
    expect(await stock("med-4412")).toBe(18);
  });

  it("tidak menyimpan sebagian kalau satu baris gagal", async () => {
    await fails(
      actions.recordStock({
        type: "keluar",
        place: "ICU",
        day: today(),
        note: "",
        entries: [
          { medicineId: "med-1023", quantity: 5 },
          { medicineId: "med-4412", quantity: 999 },
        ],
      }),
    );
    expect(await stock("med-1023")).toBe(1284);
  });

  it("batch kedaluwarsa tidak bisa dipakai", async () => {
    expect((await fails(keluar("med-5190", 10))).status).toBe(422);
  });

  it("koreksi menambah catatan baru dan hanya bisa sekali", async () => {
    const { ids } = await keluar("med-1023", 40);
    await actions.correctTransaction({ id: ids[0]!, quantity: 4, reason: "Salah ketik" });
    expect(await stock("med-1023")).toBe(1280);
    const list = await api<TransactionList>("/api/transactions?medicineId=med-1023");
    expect(list.items.find((t) => t.id === ids[0])?.corrected).toBe(true);
    const again = actions.correctTransaction({ id: ids[0]!, quantity: 3, reason: "x" });
    expect((await fails(again)).status).toBe(409);
  });

  it("urungkan mengembalikan stok dan isi batch", async () => {
    const { ids } = await keluar("med-4412", 8);
    await actions.undoStock(ids);
    const detail = await api<MedicineDetail>("/api/medicines/med-4412");
    expect(detail.batches.map((b) => b.quantity)).toEqual([6, 12]);
  });

  it("hitung stok mencatat selisihnya saja", async () => {
    await as("staf");
    await actions.saveStockCount({
      shelf: "b",
      reason: "Salah catat",
      lines: [
        { medicineId: "med-1881", counted: 136 },
        { medicineId: "med-1040", counted: 96 },
      ],
    });
    expect(await stock("med-1881")).toBe(136);
    const total = (await api<TransactionList>("/api/transactions")).total;
    expect(total).toBe(207);
  });
});

describe("perbaikan dari tinjauan kode", () => {
  const input = (sku: string) => ({
    name: `Obat ${sku}`,
    sku,
    unitPrice: null,
    category: "Lainnya",
    unit: "tablet",
    safetyStock: 5,
    supplierId: getDb().suppliers.find((s) => s.active)!.id,
  });
  const batchesOf = (id: string) =>
    getDb()
      .batches.filter((b) => b.medicineId === id)
      .map((b) => [b.id, b.quantity]);

  it("koreksi ke nol mengembalikan isi tiap batch asalnya", async () => {
    const before = batchesOf("med-4412");
    const { ids } = await keluar("med-4412", 8);
    expect(getDb().transactions.find((t) => t.id === ids[0])!.batches.length).toBeGreaterThan(1);
    await actions.correctTransaction({ id: ids[0]!, quantity: 0, reason: "Salah catat" });
    expect(batchesOf("med-4412")).toEqual(before);
  });

  it("nomor batch lama dengan kedaluwarsa berbeda ditolak", async () => {
    const batch = getDb().batches.find((b) => b.medicineId === "med-1023")!;
    const run = actions.recordStock({
      type: "masuk",
      place: "Hibah",
      day: today(),
      note: "",
      entries: [
        {
          medicineId: "med-1023",
          quantity: 5,
          batchNumber: batch.number,
          expiresOn: shiftDay(batch.expiresOn, 30),
        },
      ],
    });
    expect((await fails(run)).message).toContain("sudah tercatat kedaluwarsa");
  });

  it("obat baru dengan SKU bekas tidak menimpa obat lama", async () => {
    const first = await actions.createMedicine(input("TES-1"));
    await actions.updateMedicine({ id: first.id, ...input("TES-2") });
    const second = await actions.createMedicine(input("TES-1"));
    expect(second.id).not.toBe(first.id);
  });

  it("menonaktifkan supplier ikut memindahkan PO yang belum dikirim", async () => {
    const draft = getDb().orders.find((o) => o.status.startsWith("draf"))!;
    const target = getDb().suppliers.find((s) => s.active && s.id !== draft.supplierId)!;
    await actions.deactivateSupplier({ id: draft.supplierId, moveTo: target.id });
    expect(getDb().orders.find((o) => o.id === draft.id)!.supplierId).toBe(target.id);
  });

  it("belanja bulan lalu sama dengan batang grafiknya", async () => {
    const end = shiftDay(`${today().slice(0, 7)}-01`, -1);
    const data = await api<ReportFinance>(
      `/api/reports/finance?from=${end.slice(0, 7)}-01&to=${end}`,
    );
    expect(data.spend).toBeCloseTo(data.monthly.at(-2)!.amount, 0);
    const parts = data.bySupplier.reduce((sum, s) => sum + s.amount, 0);
    expect(parts).toBeCloseTo(data.spend, 0);
  });

  it("tugas harian mulai lagi di hari berikutnya", async () => {
    await actions.saveStockCount({ shelf: "b", reason: "", lines: [] });
    expect(getDb().tasksDone.hitung).toBeDefined();
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 86_400_000 });
    try {
      expect(getDb().tasksDone.hitung).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("akun contoh yang dinonaktifkan admin tidak bisa masuk", async () => {
    await as("admin");
    await actions.updateUser({ id: "dimas-arya", active: false });
    expect((await fails(actions.demoLogin("staf"))).status).toBe(403);
  });
});

const send = (id: string) => actions.sendOrder({ id, subject: "PO", message: "" });

describe("purchase order", () => {
  it("manajer menyetujui, lalu mengirim", async () => {
    expect((await actions.approveOrder(po("0149"))).status).toBe("disetujui");
    const sent = await send(po("0149"));
    expect(sent.status).toBe("terkirim");
    expect(sent.arrivesOn).toBe(shiftDay(today(), 2));
  });

  it("staf ditolak menyetujui, menolak, dan mengirim", async () => {
    await as("staf");
    expect((await fails(actions.approveOrder(po("0149")))).status).toBe(403);
    const reject = actions.rejectOrder({ id: po("0149"), reason: "x", explanation: "" });
    expect((await fails(reject)).status).toBe(403);
    expect((await fails(send(po("0147")))).status).toBe(403);
    const sneak = actions.createOrder({
      supplierId: "kimia-farma",
      items: [{ medicineId: "med-1023", quantity: 10 }],
      note: "",
      approve: true,
    });
    expect((await fails(sneak)).status).toBe(403);
  });

  it("menolak urutan status yang salah", async () => {
    expect((await fails(actions.approveOrder(po("0141")))).status).toBe(409);
    expect((await fails(send(po("0149")))).status).toBe(409);
  });

  it("menerima sebagian, menunggu susulan, lalu selesai", async () => {
    const order = await api<PurchaseOrder>(`/api/purchase-orders/${po("0148")}`);
    const line = (medicineId: string, received: number) => ({
      medicineId,
      received,
      batchNumber: "BTH-27-001",
      expiresOn: shiftDay(today(), 400),
    });
    const lines = order.items.map((i) =>
      line(i.medicineId, i.medicineId === "med-1023" ? 900 : i.quantity),
    );
    const first = await actions.receiveOrder({ id: order.id, lines, shortage: "tunggu" });
    expect(first.order.status).toBe("menunggu-susulan");
    expect(await stock("med-1023")).toBe(1284 + 900);
    const over = actions.receiveOrder({
      id: order.id,
      lines: [line("med-1023", 101)],
      shortage: "tutup",
    });
    expect((await fails(over)).status).toBe(422);
    const second = await actions.receiveOrder({
      id: order.id,
      lines: [line("med-1023", 100)],
      shortage: "tutup",
    });
    expect(second.order.status).toBe("selesai");
  });

  it("saran yang sudah jadi draf tidak bisa dipesan dua kali", async () => {
    const items = [{ medicineId: "med-5190", quantity: 120 }];
    await actions.draftSuggestions({ items, note: "" });
    expect((await fails(actions.draftSuggestions({ items, note: "" }))).status).toBe(409);
  });
});

describe("akses dan sesi", () => {
  it("tanpa sesi dijawab 401, peran lain 403", async () => {
    await as("staf");
    expect((await fails(api("/api/suppliers/kimia-farma"))).status).toBe(403);
    expect((await fails(api("/api/reports/summary"))).status).toBe(403);
    clearToken();
    expect((await fails(api("/api/dashboard"))).status).toBe(401);
  });

  it("akun nonaktif tidak bisa masuk dan sesinya diputus", async () => {
    const login = (username: string) => actions.login({ username, password: "apa saja" });
    expect((await fails(login("bagas.wirawan"))).status).toBe(403);
    expect((await fails(login("tidak.ada"))).status).toBe(401);
    const session = await login("dimas.arya");
    await as("admin");
    await actions.updateUser({ id: "dimas-arya", active: false });
    setToken(session.token, true);
    expect((await fails(api("/api/dashboard"))).status).toBe(401);
  });

  it("admin tidak bisa mengunci akunnya sendiri", async () => {
    await as("admin");
    const self = actions.updateUser({ id: "wulan-sasmita", active: false });
    expect((await fails(self)).status).toBe(409);
  });

  it("supplier yang masih memasok obat butuh pengganti", async () => {
    expect((await fails(actions.deactivateSupplier({ id: "mahakam-beta" }))).status).toBe(422);
    await actions.deactivateSupplier({ id: "mahakam-beta", moveTo: "kimia-farma" });
    expect((await api<MedicineDetail>("/api/medicines/med-1330")).medicine.supplierName).toBe(
      "Kimia Farma",
    );
  });
});

describe("penyimpanan", () => {
  it("perubahan bertahan dan ikut bergeser ke hari berikutnya", async () => {
    await keluar("med-1023", 40);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 2 * 86_400_000 });
    try {
      const db = getDb();
      expect(db.baseDay).toBe(today());
      expect(db.transactions[0]!.at.slice(0, 10)).toBe(today());
      expect(db.batches.find((b) => b.number === "BTH-26-074")!.quantity).toBe(1244);
    } finally {
      vi.useRealTimers();
    }
  });

  it("data rusak di browser diganti data contoh baru", () => {
    localStorage.setItem("pimis:data-contoh", "{rusak");
    saveDb(createDb());
    expect(getDb().medicines).toHaveLength(96);
  });
});
