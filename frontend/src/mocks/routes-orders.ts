import type { PoInput, ReceiveInput, SupplierDetail, SupplierInput } from "@/api/types";
import { dayOf, now, shiftDay, today } from "@/domain/dates";
import { firstName, formatNumber, formatRupiah, shortPoNumber } from "@/domain/format";
import {
  isDraft,
  orderSpend,
  poTotal,
  roleMay,
  statusAfterReceiving,
  statusAllows,
  type PoAction,
} from "@/domain/purchase-order";
import { rolesFor } from "@/domain/roles";
import { freeId, medicineIdFor, type Db, type DbOrder, type DbUser } from "./db";
import { addToBatch, addTransaction } from "./routes-stock";
import { HttpError, route } from "./server";
import {
  activeMedicines,
  findOr404,
  logActivity,
  notify,
  stockOf,
  suggestions,
  viewOrder,
  viewSupplier,
} from "./views";

const poAccess = rolesFor("purchase-order");
const supplierAccess = rolesFor("supplier");

/** Peran diperiksa dulu, baru urutan status. */
function guard(user: DbUser, order: DbOrder, action: PoAction): void {
  if (!roleMay(user.role, action))
    throw new HttpError(403, "Hanya manajer farmasi yang bisa melakukan ini.");
  if (!statusAllows(order.status, action)) {
    throw new HttpError(409, "Status PO ini sudah berubah. Muat ulang untuk melihat yang terbaru.");
  }
}

function orderItems(db: Db, supplierId: string, items: PoInput["items"]): DbOrder["items"] {
  if (!items?.length) throw new HttpError(422, "Tambah paling sedikit satu obat.");
  return items.map(({ medicineId, quantity }) => {
    const medicine = findOr404(db.medicines, medicineId, "Obat");
    if (medicine.supplierId !== supplierId) {
      throw new HttpError(422, `${medicine.name} tidak dipasok supplier ini.`);
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new HttpError(422, `Periksa jumlah ${medicine.name}.`, {
        [medicineId]: "Jumlah harus lebih dari 0.",
      });
    }
    return { medicineId, quantity, received: 0, unitPrice: medicine.unitPrice ?? 0 };
  });
}

function createOrder(
  db: Db,
  input: { supplierId: string; items: PoInput["items"]; note: string },
  by: DbUser | null,
): DbOrder {
  const supplier = findOr404(db.suppliers, input.supplierId, "Supplier");
  if (!supplier.active) throw new HttpError(422, `${supplier.name} sedang nonaktif.`);
  const at = now();
  const number = `PO-${today().slice(0, 4)}-${String(db.nextPo++).padStart(4, "0")}`;
  const order: DbOrder = {
    id: number.toLowerCase(),
    number,
    supplierId: supplier.id,
    status: by ? "draf-manual" : "draf-sistem",
    createdAt: at,
    createdBy: by?.name ?? null,
    arrivesOn: null,
    note: input.note?.trim() ?? "",
    items: orderItems(db, supplier.id, input.items),
    events: [{ type: "dibuat", at, by: by?.name ?? null }],
    rejection: null,
    archived: false,
  };
  db.orders.unshift(order);
  notify(db, ["manajer"], {
    kind: "draf",
    topic: "draf",
    title: `${number} menunggu persetujuan`,
    detail: `${supplier.name}, ${formatRupiah(poTotal(order.items))}, ${by ? `dari ${firstName(by.name)}` : "saran sistem"}`,
    to: `/purchase-order/${order.id}`,
    at,
  });
  return order;
}

function approve(db: Db, user: DbUser, order: DbOrder): void {
  guard(user, order, "setujui");
  const at = now();
  order.status = "disetujui";
  order.events.push({ type: "disetujui", at, by: user.name });
  db.notifications = db.notifications.filter(
    (n) => !(n.kind === "draf" && n.to === `/purchase-order/${order.id}`),
  );
  notify(db, ["staf"], {
    kind: "disetujui",
    topic: "draf",
    title: `${order.number} disetujui`,
    detail: `Oleh ${user.name}`,
    to: `/purchase-order/${order.id}`,
    at,
  });
  logActivity(db, user, `menyetujui ${shortPoNumber(order.number)}`, at);
}

function supplierFields(db: Db, body: Partial<SupplierInput>, selfId?: string) {
  const fields: Record<string, string> = {};
  const name = body.name?.trim() ?? "";
  const contact = body.contact?.trim() ?? "";
  const email = body.email?.trim() ?? "";
  if (!name) fields.name = "Isi nama supplier.";
  else if (
    db.suppliers.some((s) => s.name.toLowerCase() === name.toLowerCase() && s.id !== selfId)
  ) {
    fields.name = "Supplier ini sudah ada.";
  }
  if (!contact) fields.contact = "Isi nama kontak.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fields.email = "Tulis alamat lengkap, contoh nama@supplier.id.";
  }
  const leadDays = Number(body.leadDays);
  if (!Number.isInteger(leadDays) || leadDays < 1) fields.leadDays = "Isi paling sedikit 1 hari.";
  if (Object.keys(fields).length) throw new HttpError(422, "Periksa isian supplier.", fields);
  return { name, contact, email, phone: body.phone?.trim() || null, leadDays };
}

export const orderRoutes = [
  route("GET", "/api/purchase-orders", poAccess, ({ db }) =>
    [...db.orders].sort((a, b) => b.number.localeCompare(a.number)).map((o) => viewOrder(db, o)),
  ),
  route("GET", "/api/purchase-orders/:id", poAccess, ({ db, params }) =>
    viewOrder(db, findOr404(db.orders, params.id!, "Purchase order")),
  ),
  route("POST", "/api/purchase-orders", poAccess, ({ db, user, body }) => {
    const input = body as PoInput;
    if (input.approve && user.role !== "manajer") {
      throw new HttpError(403, "Hanya manajer farmasi yang bisa menyetujui PO.");
    }
    const order = createOrder(db, input, user);
    if (input.approve) approve(db, user, order);
    return viewOrder(db, order);
  }),
  route("PATCH", "/api/purchase-orders/:id", poAccess, ({ db, user, params, body }) => {
    const order = findOr404(db.orders, params.id!, "Purchase order");
    guard(user, order, "ubah");
    order.items = orderItems(db, order.supplierId, body.items);
    logActivity(db, user, `mengubah ${shortPoNumber(order.number)}`, now());
    return viewOrder(db, order);
  }),
  route("POST", "/api/purchase-orders/:id/approve", poAccess, ({ db, user, params }) => {
    const order = findOr404(db.orders, params.id!, "Purchase order");
    approve(db, user, order);
    return viewOrder(db, order);
  }),
  route("POST", "/api/purchase-orders/:id/reject", poAccess, ({ db, user, params, body }) => {
    const order = findOr404(db.orders, params.id!, "Purchase order");
    guard(user, order, "tolak");
    if (!body.reason) throw new HttpError(422, "Pilih alasannya.", { reason: "Pilih alasannya." });
    const at = now();
    order.status = "ditolak";
    order.rejection = { reason: String(body.reason), explanation: String(body.explanation ?? "") };
    order.events.push({ type: "ditolak", at, by: user.name });
    db.notifications = db.notifications.filter(
      (n) => !(n.kind === "draf" && n.to === `/purchase-order/${order.id}`),
    );
    notify(db, ["staf"], {
      kind: "ditolak",
      topic: "ditolak",
      title: `${order.number} ditolak`,
      detail: order.rejection.reason,
      to: `/purchase-order/${order.id}`,
      at,
    });
    logActivity(db, user, `menolak ${shortPoNumber(order.number)}`, at);
    return viewOrder(db, order);
  }),
  route("POST", "/api/purchase-orders/:id/send", poAccess, ({ db, user, params }) => {
    const order = findOr404(db.orders, params.id!, "Purchase order");
    guard(user, order, "kirim");
    const supplier = findOr404(db.suppliers, order.supplierId, "Supplier");
    if (!supplier.email) throw new HttpError(422, `${supplier.name} belum punya kontak.`);
    order.status = "terkirim";
    order.arrivesOn = shiftDay(today(), supplier.leadDays);
    order.events.push({ type: "terkirim", at: now(), by: null });
    logActivity(db, user, `mengirim ${shortPoNumber(order.number)}`, now());
    return viewOrder(db, order);
  }),
  route("POST", "/api/purchase-orders/:id/receive", poAccess, ({ db, user, params, body }) => {
    const input = body as ReceiveInput;
    const order = findOr404(db.orders, params.id!, "Purchase order");
    guard(user, order, "terima");
    const at = now();
    const changes = [];
    const before = order.items.map((i) => i.quantity - i.received);
    for (const line of input.lines ?? []) {
      const item = order.items.find((i) => i.medicineId === line.medicineId);
      const medicine = findOr404(db.medicines, line.medicineId, "Obat");
      if (!item) throw new HttpError(422, `${medicine.name} tidak ada di PO ini.`);
      const open = item.quantity - item.received;
      if (!Number.isInteger(line.received) || line.received < 0 || line.received > open) {
        throw new HttpError(
          422,
          `Jumlah ${medicine.name} harus antara 0 dan ${formatNumber(open)}.`,
          {
            [line.medicineId]: `Paling banyak ${formatNumber(open)}.`,
          },
        );
      }
      if (line.received === 0) continue;
      if (!line.batchNumber?.trim() || !line.expiresOn) {
        throw new HttpError(422, `Isi nomor batch dan kedaluwarsa ${medicine.name}.`);
      }
      const stockBefore = stockOf(db, medicine.id).usable;
      const batchId = addToBatch(
        db,
        medicine.id,
        line.batchNumber.trim(),
        line.expiresOn,
        line.received,
      );
      item.received += line.received;
      addTransaction(db, {
        type: "masuk",
        at,
        medicineId: medicine.id,
        quantity: line.received,
        place: shortPoNumber(order.number),
        note: "",
        userId: user.id,
        correctionOf: null,
        demand: false,
        batches: [{ batchId, quantity: line.received }],
      });
      changes.push({
        medicineId: medicine.id,
        name: medicine.name,
        unit: medicine.unit,
        before: stockBefore,
        after: stockOf(db, medicine.id).usable,
      });
    }
    if (changes.length === 0) throw new HttpError(422, "Belum ada barang yang diterima.");
    order.status = statusAfterReceiving(
      order.items.map((i) => ({ ordered: i.quantity, received: i.received })),
      input.shortage,
    );
    const short = order.items
      .map((i, index) => ({ i, open: before[index]! }))
      .filter(({ i }) => i.received < i.quantity);
    const note = short.length
      ? short
          .map(({ i }) => {
            const name = db.medicines.find((m) => m.id === i.medicineId)?.name.split(" ")[0];
            return `${formatNumber(i.received)} dari ${formatNumber(i.quantity)} ${name}`;
          })
          .join(", ")
      : "semua sesuai";
    order.events.push({ type: "diterima", at, by: user.name, note });
    logActivity(db, user, `menerima barang ${shortPoNumber(order.number)}`, at);
    return { order: viewOrder(db, order), changes };
  }),

  route("GET", "/api/restock-suggestions", poAccess, ({ db }) => suggestions(db)),
  route("POST", "/api/restock-suggestions/drafts", poAccess, ({ db, user, body }) => {
    const wanted = (body.items ?? []) as { medicineId: string; quantity: number }[];
    const open = suggestions(db).open;
    const groups = new Map<string, PoInput["items"]>();
    for (const item of wanted) {
      const saran = open.find((s) => s.medicineId === item.medicineId);
      if (!saran) throw new HttpError(409, "Saran ini sudah masuk draf. Muat ulang daftarnya.");
      groups.set(saran.supplierId, [...(groups.get(saran.supplierId) ?? []), item]);
    }
    if (groups.size === 0) throw new HttpError(422, "Pilih paling sedikit satu obat.");
    // Draf dari saran tetap bertanda sistem kalau dibuat manajer. Ajuan staf tercatat atas namanya.
    const by = user.role === "staf" ? user : null;
    return [...groups].map(([supplierId, items]) =>
      viewOrder(db, createOrder(db, { supplierId, items, note: String(body.note ?? "") }, by)),
    );
  }),

  route("GET", "/api/suppliers", "semua", ({ db }) => db.suppliers.map((s) => viewSupplier(db, s))),
  route("GET", "/api/suppliers/:id", supplierAccess, ({ db, params }): SupplierDetail => {
    const supplier = findOr404(db.suppliers, params.id!, "Supplier");
    const orders = db.orders.filter((o) => o.supplierId === supplier.id);
    const added = orders.filter((o) => !o.archived);
    const committed = added.filter((o) => !isDraft(o.status) && o.status !== "ditolak");
    const received = added.filter((o) => o.events.some((e) => e.type === "diterima"));
    const onTime = received.filter(
      (o) => !o.arrivesOn || dayOf(o.events.find((e) => e.type === "diterima")!.at) <= o.arrivesOn,
    );
    return {
      supplier: viewSupplier(db, supplier),
      ordersThisYear: supplier.history.orders + added.length,
      ordersThisMonth: orders.filter((o) => o.createdAt.slice(0, 7) === today().slice(0, 7)).length,
      onTime: supplier.history.onTime + onTime.length,
      deliveries: supplier.history.deliveries + received.length,
      spendThisYear: supplier.history.spend + committed.reduce((sum, o) => sum + orderSpend(o), 0),
      orders: [...orders]
        .sort((a, b) => b.number.localeCompare(a.number))
        .map((o) => ({
          id: o.id,
          number: o.number,
          createdAt: o.createdAt,
          total: poTotal(o.items),
          status: o.status,
        })),
      medicines: activeMedicines(db)
        .filter((m) => m.supplierId === supplier.id)
        .sort((a, b) => {
          const rank = { kritis: 0, menipis: 1, aman: 2 };
          return rank[a.status] - rank[b.status] || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9);
        }),
    };
  }),
  route("POST", "/api/suppliers", supplierAccess, ({ db, user, body }) => {
    const input = body as SupplierInput;
    const fields = supplierFields(db, input);
    const id = freeId(db.suppliers, medicineIdFor(fields.name));
    db.suppliers.push({
      ...fields,
      id,
      active: true,
      history: { orders: 0, onTime: 0, deliveries: 0, spend: 0 },
    });
    for (const medicineId of input.medicineIds ?? []) {
      findOr404(db.medicines, medicineId, "Obat").supplierId = id;
    }
    logActivity(db, user, "menambah supplier", now());
    return viewSupplier(db, findOr404(db.suppliers, id, "Supplier"));
  }),
  route("PATCH", "/api/suppliers/:id", supplierAccess, ({ db, params, body }) => {
    const supplier = findOr404(db.suppliers, params.id!, "Supplier");
    const input = body as Partial<SupplierInput>;
    Object.assign(
      supplier,
      supplierFields(db, { ...supplier, ...input } as SupplierInput, supplier.id),
    );
    for (const medicineId of input.medicineIds ?? []) {
      findOr404(db.medicines, medicineId, "Obat").supplierId = supplier.id;
    }
    return viewSupplier(db, supplier);
  }),
  route("POST", "/api/suppliers/:id/deactivate", supplierAccess, ({ db, params, body }) => {
    const supplier = findOr404(db.suppliers, params.id!, "Supplier");
    const supplied = db.medicines.filter((m) => m.active && m.supplierId === supplier.id);
    // PO yang belum dikirim ikut pindah, supaya masih bisa diubah dan tidak terkirim ke supplier nonaktif.
    const unsent = db.orders.filter(
      (o) => o.supplierId === supplier.id && (isDraft(o.status) || o.status === "disetujui"),
    );
    if (supplied.length > 0 || unsent.length > 0) {
      const target = db.suppliers.find((s) => s.id === body.moveTo && s.active);
      if (!target || target.id === supplier.id) {
        throw new HttpError(422, "Pilih supplier pengganti dulu.", {
          moveTo: "Pilih supplier pengganti dulu.",
        });
      }
      for (const medicine of supplied) medicine.supplierId = target.id;
      for (const order of unsent) order.supplierId = target.id;
    }
    supplier.active = false;
    return viewSupplier(db, supplier);
  }),
  route("POST", "/api/suppliers/:id/activate", supplierAccess, ({ db, params }) => {
    const supplier = findOr404(db.suppliers, params.id!, "Supplier");
    supplier.active = true;
    return viewSupplier(db, supplier);
  }),
];
