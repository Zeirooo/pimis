import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import { api, query } from "./client";
import type {
  AdminDashboard,
  Batch,
  Dashboard,
  DayDetail,
  Medicine,
  MedicineDetail,
  DeviceSession,
  Notification,
  NotificationSettings,
  PurchaseOrder,
  ReportFinance,
  ReportPrediction,
  ReportSummary,
  SearchResults,
  StockCountSheet,
  Suggestions,
  Supplier,
  SupplierDetail,
  Transaction,
  User,
} from "./types";

const get = <T>(key: readonly unknown[], path: string) =>
  queryOptions({ queryKey: key, queryFn: ({ signal }) => api<T>(path, { signal }) });

export interface TransactionFilter {
  q?: string;
  day?: string;
  type?: string;
  user?: string;
  place?: string;
  medicineId?: string;
}
export interface TransactionList {
  total: number;
  from: string | null;
  to: string | null;
  days: { day: string; count: number }[];
  users: string[];
  places: string[];
  items: Transaction[];
}
export interface BatchList {
  activeCount: number;
  medicineCount: number;
  batches: Batch[];
}

export const meQuery = () => ({ ...get<User>(["me"], "/api/auth/me"), staleTime: 5 * 60_000 });
export const dashboardQuery = () => get<Dashboard>(["dashboard"], "/api/dashboard");
export const adminDashboardQuery = () =>
  get<AdminDashboard>(["dashboard", "admin"], "/api/dashboard/admin");
export const dayQuery = (day: string) => get<DayDetail>(["demand", day], `/api/demand/${day}`);
export const medicinesQuery = (all = false) =>
  get<Medicine[]>(["medicines", { all }], `/api/medicines${all ? "?all=1" : ""}`);
export const medicineQuery = (id: string) =>
  get<MedicineDetail>(["medicines", id], `/api/medicines/${encodeURIComponent(id)}`);
export const batchesQuery = () => get<BatchList>(["batches"], "/api/batches");
export const transactionsQuery = (filter: TransactionFilter = {}) => ({
  ...get<TransactionList>(["transactions", filter], `/api/transactions${query({ ...filter })}`),
  placeholderData: keepPreviousData,
});
export const stockCountQuery = (shelf: string) =>
  get<StockCountSheet>(["stock-count", shelf], `/api/stock-counts/${encodeURIComponent(shelf)}`);
export const ordersQuery = () => get<PurchaseOrder[]>(["orders"], "/api/purchase-orders");
export const orderQuery = (id: string) =>
  get<PurchaseOrder>(["orders", id], `/api/purchase-orders/${encodeURIComponent(id)}`);
export const suggestionsQuery = () => get<Suggestions>(["suggestions"], "/api/restock-suggestions");
export const suppliersQuery = () => get<Supplier[]>(["suppliers"], "/api/suppliers");
export const supplierQuery = (id: string) =>
  get<SupplierDetail>(["suppliers", id], `/api/suppliers/${encodeURIComponent(id)}`);
export const reportSummaryQuery = (from: string, to: string) =>
  get<ReportSummary>(
    ["reports", "summary", from, to],
    `/api/reports/summary${query({ from, to })}`,
  );
export const reportPredictionQuery = (from: string, to: string) =>
  get<ReportPrediction>(
    ["reports", "predictions", from, to],
    `/api/reports/predictions${query({ from, to })}`,
  );
export const reportFinanceQuery = (from: string, to: string) =>
  get<ReportFinance>(
    ["reports", "finance", from, to],
    `/api/reports/finance${query({ from, to })}`,
  );
export const notificationsQuery = () =>
  get<Notification[]>(["notifications"], "/api/notifications");
export const searchQuery = (q: string) => ({
  ...get<SearchResults>(["search", q], `/api/search${query({ q })}`),
  placeholderData: keepPreviousData,
});
export const usersQuery = () => get<User[]>(["users"], "/api/users");
export const userQuery = (id: string) =>
  get<User>(["users", id], `/api/users/${encodeURIComponent(id)}`);
export const devicesQuery = () => get<DeviceSession[]>(["devices"], "/api/auth/devices");
export const notificationSettingsQuery = () =>
  get<NotificationSettings>(["notification-settings"], "/api/auth/notification-settings");
