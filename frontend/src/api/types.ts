import type { DayString, LocalDateTime } from "@/domain/dates";
import type { PoStatus, ShortageChoice } from "@/domain/purchase-order";
import type { Role } from "@/domain/roles";
import type { StockStatus } from "@/domain/stock";

export interface Session {
  token: string;
  user: User;
}

export interface User {
  id: string;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: Role;
  active: boolean;
  lastLoginAt: LocalDateTime | null;
  /** Diisi kalau pemilik akun meminta kata sandi baru. */
  passwordRequestedAt: LocalDateTime | null;
  photo: string | null;
}

export interface OnOrder {
  poId: string;
  poNumber: string;
  quantity: number;
  status: PoStatus;
  arrivesOn: DayString | null;
}

export interface Medicine {
  id: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  safetyStock: number;
  supplierId: string | null;
  supplierName: string | null;
  unitPrice: number | null;
  active: boolean;
  /** Stok yang masih boleh dipakai, tanpa batch kedaluwarsa. */
  stock: number;
  expiredStock: number;
  status: StockStatus;
  forecast30: number;
  daysLeft: number | null;
  onOrder: OnOrder[];
}

export interface Batch {
  id: string;
  number: string;
  medicineId: string;
  medicineName: string;
  unit: string;
  quantity: number;
  expiresOn: DayString;
}

export interface DemandPoint {
  day: DayString;
  kind: "tercatat" | "hari-ini" | "prediksi";
  quantity: number;
}

export interface DemandSeries {
  points: DemandPoint[];
  /** Waktu catatan keluar terakhir hari ini. */
  lastRecordedAt: LocalDateTime | null;
  predictedAt: LocalDateTime | null;
}

export type TransactionType = "masuk" | "keluar";

export interface Transaction {
  id: string;
  type: TransactionType;
  at: LocalDateTime;
  medicineId: string;
  medicineName: string;
  sku: string;
  unit: string;
  /** Selalu positif, arahnya dari `type`. */
  quantity: number;
  stockAfter: number;
  /** Tujuan untuk keluar, asal untuk masuk. */
  place: string;
  note: string;
  userName: string;
  correctionOf: string | null;
  corrected: boolean;
}

export interface MedicineDetail {
  medicine: Medicine;
  demand: DemandSeries;
  batches: Batch[];
  transactions: Transaction[];
}

export interface MedicineInput {
  name: string;
  sku: string;
  category: string;
  unit: string;
  safetyStock: number;
  supplierId: string;
  unitPrice?: number | null;
  firstStock?: { quantity: number; batchNumber: string; expiresOn: DayString } | null;
}

export interface ImportRow {
  name: string;
  sku: string;
  category: string;
  unit: string;
  stock: number;
  safetyStock: number;
  supplier: string;
}

export interface StockEntry {
  medicineId: string;
  quantity: number;
  /** Keluar: batch yang dipilih. Kosong berarti yang paling cepat kedaluwarsa. */
  batchId?: string;
  /** Masuk: batch baru. */
  batchNumber?: string;
  expiresOn?: DayString;
}

export interface StockRecordInput {
  type: TransactionType;
  place: string;
  day: DayString;
  note: string;
  entries: StockEntry[];
}

export interface PoItem {
  medicineId: string;
  medicineName: string;
  sku: string;
  unit: string;
  quantity: number;
  received: number;
  unitPrice: number;
  /** Keadaan saat ini, untuk menilai apakah jumlahnya masuk akal. */
  stock: number;
  incoming: number;
  forecast30: number;
  coversDays: number | null;
}

export interface PoEvent {
  type: "dibuat" | "disetujui" | "ditolak" | "terkirim" | "diterima";
  at: LocalDateTime;
  by: string | null;
  note?: string;
}

export interface PurchaseOrder {
  id: string;
  number: string;
  supplierId: string;
  supplierName: string;
  supplierContact: string | null;
  supplierEmail: string | null;
  status: PoStatus;
  createdAt: LocalDateTime;
  createdBy: string | null;
  arrivesOn: DayString | null;
  note: string;
  items: PoItem[];
  total: number;
  events: PoEvent[];
  rejection: { reason: string; explanation: string } | null;
}

export interface PoInput {
  supplierId: string;
  items: { medicineId: string; quantity: number }[];
  note: string;
  approve?: boolean;
}

export interface ReceiveInput {
  lines: { medicineId: string; received: number; batchNumber: string; expiresOn: DayString }[];
  shortage: ShortageChoice;
}

export interface ReceiveResult {
  order: PurchaseOrder;
  changes: { medicineId: string; name: string; unit: string; before: number; after: number }[];
}

export interface Suggestion {
  medicineId: string;
  medicineName: string;
  sku: string;
  supplierId: string;
  supplierName: string;
  leadDays: number;
  stock: number;
  forecast30: number;
  incoming: number;
  suggested: number;
  daysLeft: number | null;
}

export interface Suggestions {
  calculatedAt: LocalDateTime | null;
  open: Suggestion[];
  inDraft: (Suggestion & { draftQuantity: number; poId: string; poNumber: string })[];
}

export interface Supplier {
  id: string;
  name: string;
  contact: string | null;
  email: string | null;
  phone: string | null;
  leadDays: number;
  active: boolean;
  medicineCount: number;
}

export interface SupplierDetail {
  supplier: Supplier;
  ordersThisYear: number;
  ordersThisMonth: number;
  onTime: number;
  deliveries: number;
  spendThisYear: number;
  orders: {
    id: string;
    number: string;
    createdAt: LocalDateTime;
    total: number;
    status: PoStatus;
  }[];
  medicines: Medicine[];
}

export interface SupplierInput {
  name: string;
  contact: string;
  email: string;
  phone: string;
  leadDays: number;
  medicineIds?: string[];
}

export interface Task {
  id: string;
  title: string;
  detail: string;
  done: boolean;
  action: { label: string; to: string } | null;
}

export interface Dashboard {
  medicineCount: number;
  supplierCount: number;
  counts: Record<StockStatus, number>;
  urgent: Medicine[];
  demand: DemandSeries;
  drafts: { id: string; number: string; supplierName: string }[];
  arriving: { id: string; number: string; supplierName: string; itemCount: number }[];
  batches: { expired: number; soon: number };
  suggestions: { open: number; inDraft: number };
  tasks: Task[];
}

export interface AdminDashboard {
  activeUsers: number;
  inactiveUsers: number;
  activeSuppliers: number;
  inactiveSuppliers: number;
  medicineCount: number;
  newMedicines: number;
  predictedAt: LocalDateTime | null;
  passwordRequests: { id: string; name: string; requestedAt: LocalDateTime }[];
  inactiveUserNames: string[];
  suppliersWithoutContact: { id: string; name: string }[];
  activity: { id: string; name: string; text: string; at: LocalDateTime }[];
  demand: DemandSeries;
}

export interface DayDetail {
  day: DayString;
  kind: DemandPoint["kind"];
  total: number;
  lastRecordedAt: LocalDateTime | null;
  items: { medicineId: string; name: string; unit: string; stock: number; quantity: number }[];
}

export interface StockCountSheet {
  shelf: string;
  lines: { medicineId: string; name: string; sku: string; unit: string; recorded: number }[];
}

export interface ReportSummary {
  from: DayString;
  to: DayString;
  /** Periode pembanding: tanggal yang sama bulan sebelumnya. */
  previous: { from: DayString; to: DayString };
  empty: boolean;
  incoming: number;
  incomingChange: number | null;
  outgoing: number;
  outgoingChange: number | null;
  criticalNow: number;
  stockouts: { medicines: number; days: number };
  daily: DemandPoint[];
  byCategory: { name: string; quantity: number }[];
  topMedicines: { name: string; quantity: number }[];
}

export interface PredictionRow {
  medicineId: string;
  name: string;
  sku: string;
  predicted: number;
  actual: number;
  accuracy: number;
  confidence: number;
}

export interface ReportPrediction {
  from: DayString;
  to: DayString;
  empty: boolean;
  calculatedAt: LocalDateTime | null;
  accuracy: number;
  averageMiss: number;
  daily: { day: DayString; actual: number; predicted: number }[];
  rows: PredictionRow[];
}

export interface ReportFinance {
  from: DayString;
  to: DayString;
  available: boolean;
  stockValue: number;
  medicineCount: number;
  spend: number;
  orderCount: number;
  spendPrevious: number;
  expiringValue: number;
  expiringBatches: number;
  destroyedValue: number;
  destroyedBatches: number;
  monthly: { month: string; amount: number; current: boolean }[];
  bySupplier: { name: string; amount: number }[];
}

export interface Notification {
  id: string;
  kind: "kritis" | "draf" | "kiriman" | "batch" | "disetujui" | "ditolak";
  title: string;
  detail: string;
  at: LocalDateTime;
  read: boolean;
  to: string;
}

export interface SearchResults {
  medicines: { id: string; name: string; sku: string; status: StockStatus }[];
  orders: {
    id: string;
    number: string;
    supplierName: string;
    status: PoStatus;
    matched: string | null;
  }[];
  suppliers: { id: string; name: string; matched: string | null }[];
  hint: string | null;
}

export interface DeviceSession {
  id: string;
  name: string;
  current: boolean;
  lastUsedAt: LocalDateTime;
}

export type NotificationChannel = "app" | "email";
export type NotificationTopic = "kritis" | "menipis" | "batch" | "draf" | "kiriman" | "ditolak";
export type NotificationSettings = Record<NotificationTopic, Record<NotificationChannel, boolean>>;
