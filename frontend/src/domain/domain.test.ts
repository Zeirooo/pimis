import { describe, expect, it } from "vitest";
import { formatRange, formatRelative, shiftDay } from "./dates";
import { formatRupiah, formatRupiahShort, shortPoNumber } from "./format";
import { canDo, poTotal, statusAfterReceiving } from "./purchase-order";
import { areaForPath, canOpen } from "./roles";
import {
  allocateOutgoing,
  daysOfStock,
  expiryGroup,
  runOutLabel,
  stockLevel,
  stockStatus,
  StockError,
  suggestedOrder,
} from "./stock";

const TODAY = "2026-12-29";

describe("status stok", () => {
  it.each([
    [18, 60, "kritis"],
    [59, 60, "kritis"],
    [60, 60, "menipis"],
    [72, 60, "menipis"],
    [73, 60, "aman"],
    [36, 30, "menipis"],
    [0, 0, "menipis"],
  ])("%i dengan batas %i adalah %s", (stock, safety, expected) => {
    expect(stockStatus(stock, safety)).toBe(expected);
  });

  it("garis batas aman ada di dua pertiga batang", () => {
    expect(stockLevel(60, 60)).toBeCloseTo(2 / 3);
    expect(stockLevel(1000, 60)).toBe(1);
  });

  it("menghitung perkiraan habis", () => {
    expect(daysOfStock(18, 430)).toBe(1);
    expect(daysOfStock(9, 95)).toBe(2);
    expect(daysOfStock(10, 0)).toBeNull();
    expect(runOutLabel(1)).toBe("Besok");
    expect(runOutLabel(0)).toBe("Hari ini");
  });
});

describe("saran pesan", () => {
  it("mengurangi stok, kiriman, dan draf", () => {
    expect(
      suggestedOrder({ stock: 9, safetyStock: 40, forecast30: 95, incoming: 0, inDraft: 0 }),
    ).toBe(120);
    expect(
      suggestedOrder({ stock: 236, safetyStock: 220, forecast30: 420, incoming: 200, inDraft: 0 }),
    ).toBe(100);
    expect(
      suggestedOrder({ stock: 18, safetyStock: 60, forecast30: 430, incoming: 200, inDraft: 500 }),
    ).toBe(0);
  });
});

describe("stok keluar", () => {
  const batches = [
    { id: "b", quantity: 4, expiresOn: "2027-09-01" },
    { id: "a", quantity: 3, expiresOn: "2027-01-19" },
    { id: "lama", quantity: 9, expiresOn: "2026-12-21" },
  ];

  it("memakai batch yang paling cepat kedaluwarsa dulu, tanpa yang sudah lewat", () => {
    expect(allocateOutgoing(batches, 5, TODAY)).toEqual([
      { batchId: "a", quantity: 3 },
      { batchId: "b", quantity: 2 },
    ]);
  });

  it("mendahulukan batch pilihan", () => {
    expect(allocateOutgoing(batches, 5, TODAY, "b")[0]).toEqual({ batchId: "b", quantity: 4 });
  });

  it("menolak jumlah yang melebihi stok atau tidak masuk akal", () => {
    expect(() => allocateOutgoing(batches, 8, TODAY)).toThrow(StockError);
    expect(() => allocateOutgoing(batches, 0, TODAY)).toThrow(StockError);
    expect(() => allocateOutgoing(batches, 1.5, TODAY)).toThrow(StockError);
  });
});

describe("kedaluwarsa", () => {
  it.each([
    ["2026-12-28", "kedaluwarsa"],
    [TODAY, "30"],
    [shiftDay(TODAY, 29), "30"],
    [shiftDay(TODAY, 30), "90"],
    [shiftDay(TODAY, 90), "90"],
    [shiftDay(TODAY, 91), "aman"],
  ])("%s masuk kelompok %s", (day, expected) => {
    expect(expiryGroup(day, TODAY)).toBe(expected);
  });
});

describe("purchase order", () => {
  it("hanya manajer yang menyetujui, menolak, dan mengirim", () => {
    expect(canDo("manajer", "draf-manual", "setujui")).toBe(true);
    expect(canDo("staf", "draf-manual", "setujui")).toBe(false);
    expect(canDo("staf", "draf-manual", "tolak")).toBe(false);
    expect(canDo("staf", "disetujui", "kirim")).toBe(false);
    expect(canDo("staf", "draf-manual", "ubah")).toBe(true);
    expect(canDo("staf", "terkirim", "terima")).toBe(true);
    expect(canDo("admin", "terkirim", "terima")).toBe(false);
  });

  it("menolak urutan status yang tidak sah", () => {
    expect(canDo("manajer", "terkirim", "tolak")).toBe(false);
    expect(canDo("manajer", "selesai", "terima")).toBe(false);
    expect(canDo("manajer", "ditolak", "setujui")).toBe(false);
  });

  it("menentukan status setelah barang diterima", () => {
    const short = [{ ordered: 300, received: 280 }];
    expect(statusAfterReceiving(short, "tunggu")).toBe("menunggu-susulan");
    expect(statusAfterReceiving(short, "tutup")).toBe("selesai");
    expect(statusAfterReceiving([{ ordered: 3, received: 3 }], "tunggu")).toBe("selesai");
  });

  it("menjumlah total", () => {
    expect(
      poTotal([
        { quantity: 500, unitPrice: 850 },
        { quantity: 1000, unitPrice: 320 },
        { quantity: 300, unitPrice: 410 },
      ]),
    ).toBe(868_000);
  });
});

describe("hak akses", () => {
  it("mengikuti peran", () => {
    expect(canOpen("staf", "laporan")).toBe(false);
    expect(canOpen("staf", "supplier")).toBe(false);
    expect(canOpen("manajer", "laporan")).toBe(true);
    expect(canOpen("manajer", "pengguna")).toBe(false);
    expect(canOpen("admin", "purchase-order")).toBe(false);
  });

  it("mengenali alamat", () => {
    expect(areaForPath("/Laporan")).toBe("laporan");
    expect(areaForPath("/laporan/")).toBe("laporan");
    expect(areaForPath("/inventori/tambah")).toBe("ubah-obat");
    expect(areaForPath("/inventori/med-4412")).toBe("inventori");
    expect(areaForPath("/bantuan")).toBeNull();
  });
});

describe("format", () => {
  it("memakai gaya Indonesia", () => {
    expect(formatRupiah(868000)).toBe("Rp 868.000");
    expect(formatRupiahShort(186_300_000)).toBe("Rp 186,3 jt");
    expect(formatRupiahShort(200_000)).toBe("Rp 200 ribu");
    expect(shortPoNumber("PO-2026-0149")).toBe("PO-0149");
    expect(formatRange("2026-12-01", "2026-12-29")).toBe("1-29 Des 2026");
    expect(formatRange("2026-12-22", "2027-01-04")).toBe("22 Des 2026-4 Jan 2027");
    expect(formatRelative("2026-12-28T16:20:00", TODAY)).toBe("Kemarin, 16.20");
  });
});
