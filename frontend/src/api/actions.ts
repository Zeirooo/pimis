import { useMutation, useQueryClient } from "@tanstack/react-query";
import { track, type EventName } from "@/analytics";
import { api } from "./client";
import type {
  ImportRow,
  Medicine,
  MedicineInput,
  PoInput,
  PurchaseOrder,
  ReceiveInput,
  ReceiveResult,
  Session,
  StockRecordInput,
  Supplier,
  SupplierInput,
  User,
} from "./types";

const at = (base: string, id: string, rest = "") => `${base}/${encodeURIComponent(id)}${rest}`;
const post = <T>(path: string, body: unknown = {}) => api<T>(path, { method: "POST", body });
const patch = <T>(path: string, body: unknown) => api<T>(path, { method: "PATCH", body });

/** Semua permintaan yang mengubah data, dikumpulkan di satu tempat. */
export const actions = {
  login: (body: { username: string; password: string }) => post<Session>("/api/auth/login", body),
  demoLogin: (role: string) => post<Session>("/api/auth/demo", { role }),
  logout: () => post<null>("/api/auth/logout"),
  forgotPassword: (username: string) => post<null>("/api/auth/forgot-password", { username }),
  updateMe: (body: { name?: string; email?: string; phone?: string; photo?: string | null }) =>
    patch<User>("/api/auth/me", body),
  changePassword: (body: { current: string; next: string }) =>
    post<null>("/api/auth/password", body),
  removeDevice: (id: string) => api<null>(at("/api/auth/devices", id), { method: "DELETE" }),
  setNotification: (body: { topic: string; channel: string; value: boolean }) =>
    patch<null>("/api/auth/notification-settings", body),
  readNotifications: (ids?: string[]) => post<null>("/api/notifications/read", { ids }),

  createMedicine: (body: MedicineInput) => post<Medicine>("/api/medicines", body),
  updateMedicine: ({ id, ...body }: Partial<MedicineInput> & { id: string; active?: boolean }) =>
    patch<Medicine>(at("/api/medicines", id), body),
  importMedicines: (rows: ImportRow[]) =>
    post<{ added: number; suppliersAdded: number }>("/api/medicines/import", { rows }),
  quarantineBatch: ({ id, ...body }: { id: string; place: string; note: string }) =>
    post<null>(at("/api/batches", id, "/quarantine"), body),
  recordStock: (body: StockRecordInput) => post<{ ids: string[] }>("/api/transactions", body),
  undoStock: (ids: string[]) => post<null>("/api/transactions/undo", { ids }),
  correctTransaction: ({ id, ...body }: { id: string; quantity: number; reason: string }) =>
    post<null>(at("/api/transactions", id, "/correct"), body),
  saveStockCount: ({
    shelf,
    ...body
  }: {
    shelf: string;
    reason: string;
    lines: { medicineId: string; counted: number }[];
  }) => post<null>(at("/api/stock-counts", shelf), body),

  createOrder: (body: PoInput) => post<PurchaseOrder>("/api/purchase-orders", body),
  updateOrder: ({ id, items }: { id: string; items: PoInput["items"] }) =>
    patch<PurchaseOrder>(at("/api/purchase-orders", id), { items }),
  approveOrder: (id: string) => post<PurchaseOrder>(at("/api/purchase-orders", id, "/approve")),
  rejectOrder: ({ id, ...body }: { id: string; reason: string; explanation: string }) =>
    post<PurchaseOrder>(at("/api/purchase-orders", id, "/reject"), body),
  sendOrder: ({ id, ...body }: { id: string; subject: string; message: string }) =>
    post<PurchaseOrder>(at("/api/purchase-orders", id, "/send"), body),
  receiveOrder: ({ id, ...body }: ReceiveInput & { id: string }) =>
    post<ReceiveResult>(at("/api/purchase-orders", id, "/receive"), body),
  draftSuggestions: (body: { items: PoInput["items"]; note: string }) =>
    post<PurchaseOrder[]>("/api/restock-suggestions/drafts", body),

  createSupplier: (body: SupplierInput) => post<Supplier>("/api/suppliers", body),
  updateSupplier: ({ id, ...body }: Partial<SupplierInput> & { id: string }) =>
    patch<Supplier>(at("/api/suppliers", id), body),
  deactivateSupplier: ({ id, moveTo }: { id: string; moveTo?: string }) =>
    post<Supplier>(at("/api/suppliers", id, "/deactivate"), { moveTo }),
  activateSupplier: (id: string) => post<Supplier>(at("/api/suppliers", id, "/activate")),

  inviteUser: (body: { name: string; username: string; email: string; role: string }) =>
    post<User>("/api/users", body),
  updateUser: ({
    id,
    ...body
  }: {
    id: string;
    role?: string;
    active?: boolean;
    username?: string;
    email?: string;
  }) => patch<User>(at("/api/users", id), body),
  sendPasswordLink: (id: string) => post<null>(at("/api/users", id, "/password-link")),
  resetDemo: (blank: boolean) => post<null>("/api/demo/reset", { blank }),
};

/** Tindakan penting yang dihitung. Hanya nama kejadiannya, tanpa isi. */
const events: Partial<Record<keyof typeof actions, EventName>> = {
  recordStock: "stok dicatat",
  correctTransaction: "catatan dikoreksi",
  saveStockCount: "hitung stok disimpan",
  quarantineBatch: "batch dipisahkan",
  createMedicine: "obat ditambah",
  importMedicines: "obat diunggah",
  createOrder: "PO dibuat",
  draftSuggestions: "PO dibuat dari saran",
  approveOrder: "PO disetujui",
  rejectOrder: "PO ditolak",
  sendOrder: "PO dikirim",
  receiveOrder: "barang diterima",
  createSupplier: "supplier ditambah",
  inviteUser: "pengguna diundang",
};

type Actions = typeof actions;

/**
 * Jalankan satu tindakan lalu segarkan semua data yang sedang tampil. Stok, PO, dan laporan
 * saling terkait, jadi tidak ada layar yang boleh memakai angka lama.
 */
export function useAction<K extends keyof Actions>(name: K) {
  const client = useQueryClient();
  type Input = Parameters<Actions[K]>[0];
  type Output = Awaited<ReturnType<Actions[K]>>;
  return useMutation<Output, Error, Input>({
    mutationFn: (input) => (actions[name] as (value: Input) => Promise<Output>)(input),
    onSuccess: () => {
      const event = events[name];
      if (event) track(event);
      return client.invalidateQueries();
    },
  });
}
