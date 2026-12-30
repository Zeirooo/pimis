import type { Medicine, PoItem } from "@/api/types";
import { parseQuantity } from "@/components/ui/field";
import { shiftDay, today } from "@/domain/dates";
import { formatRupiah } from "@/domain/format";
import { isDraft } from "@/domain/purchase-order";
import { daysOfStock } from "@/domain/stock";

/** Satu baris PO yang sedang disusun. Jumlahnya masih berupa ketikan. */
export interface DraftLine {
  medicineId: string;
  text: string;
}

export interface LineView {
  medicineId: string;
  name: string;
  sku: string;
  unit: string;
  stock: number;
  incoming: number;
  forecast30: number;
  /** NaN kalau ketikannya belum benar. */
  quantity: number;
  unitPrice: number;
  coversDays: number | null;
}

export const fromItem = (item: PoItem): LineView => ({ ...item, name: item.medicineName });

export function fromMedicine(m: Medicine, quantity: number): LineView {
  const incoming = m.onOrder
    .filter((o) => !isDraft(o.status))
    .reduce((sum, o) => sum + o.quantity, 0);
  return {
    medicineId: m.id,
    name: m.name,
    sku: m.sku,
    unit: m.unit,
    stock: m.stock,
    incoming,
    forecast30: m.forecast30,
    quantity,
    unitPrice: m.unitPrice ?? 0,
    coversDays: daysOfStock(m.stock + incoming + (quantity || 0), m.forecast30),
  };
}

export const viewLines = (lines: DraftLine[], medicines: Medicine[]): LineView[] =>
  lines.flatMap((line) => {
    const medicine = medicines.find((m) => m.id === line.medicineId);
    return medicine ? [fromMedicine(medicine, parseQuantity(line.text))] : [];
  });

export const toItems = (lines: DraftLine[]) =>
  lines.map((l) => ({ medicineId: l.medicineId, quantity: parseQuantity(l.text) }));

export const linesValid = (lines: DraftLine[]) =>
  lines.length > 0 && lines.every((l) => parseQuantity(l.text) > 0);

/** Lebih dari tiga bulan biasanya kebanyakan, dan sebagian bisa keburu kedaluwarsa. */
export const TOO_LONG_DAYS = 90;
export const coversUntil = (days: number) => shiftDay(today(), days);

export const subtotalText = (line: Pick<LineView, "quantity" | "unitPrice">) =>
  line.unitPrice ? formatRupiah((line.quantity || 0) * line.unitPrice) : "Belum ada harga";
export const totalOf = (lines: Pick<LineView, "quantity" | "unitPrice">[]) =>
  lines.reduce((sum, l) => sum + (l.quantity || 0) * l.unitPrice, 0);
