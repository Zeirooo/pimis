import type { Notification, SearchResults, Session } from "@/api/types";
import { now, today } from "@/domain/dates";
import { canOpen, rolesFor, type Role } from "@/domain/roles";
import { freeId, resetDb, userIdFor, defaultNotifications, type Db, type DbUser } from "./db";
import { Discard, HttpError, route } from "./server";
import { activeMedicines, findOr404, logActivity, notify, publicUser } from "./views";

const demoUsers: Record<Role, string> = {
  manajer: "ratna-pramesti",
  staf: "dimas-arya",
  admin: "wulan-sasmita",
};

function openSession(db: Db, user: DbUser): Session {
  const token = crypto.randomUUID();
  user.lastLoginAt = now();
  db.sessions = [{ token, userId: user.id }, ...db.sessions].slice(0, 20);
  return { token, user: publicUser(user) };
}

const visibleNotifications = (db: Db, user: DbUser): Notification[] =>
  db.notifications
    .filter(
      (n) =>
        n.roles.includes(user.role) &&
        // Permintaan kata sandi selalu sampai ke admin, tidak ikut pengaturan draf PO.
        (user.notifications[n.topic].app || n.to.startsWith("/pengguna/")) &&
        // Undangan kerja untuk orang lain tidak perlu dilihat pembuatnya sendiri.
        n.at <= now(),
    )
    .map(({ roles: _r, topic: _t, readBy, ...rest }) => ({
      ...rest,
      read: readBy.includes(user.id),
    }))
    .sort((a, b) => b.at.localeCompare(a.at));

/** Tebak kata yang mirip, misalnya "azitromisin" ke "Azithromycin". */
const sound = (value: string) =>
  value
    .toLowerCase()
    .replace(/th/g, "t")
    .replace(/ph/g, "f")
    .replace(/[yi]/g, "i")
    .replace(/[ckqs]/g, "s")
    .replace(/(.)\1+/g, "$1")
    .replace(/[^a-z]/g, "");

export function closestMedicine(db: Db, query: string): string | null {
  const wanted = sound(query.split(" ")[0] ?? "");
  if (wanted.length < 4) return null;
  let best: { name: string; score: number } | null = null;
  for (const m of db.medicines) {
    const word = sound(m.name.split(" ")[0] ?? "");
    let same = 0;
    while (same < Math.min(word.length, wanted.length) && word[same] === wanted[same]) same++;
    if (same >= 4 && (!best || same > best.score)) best = { name: m.name, score: same };
  }
  return best?.name ?? null;
}

const userAdmin = rolesFor("pengguna");

function checkIdentity(db: Db, rawUsername: unknown, rawEmail: unknown, selfId?: string) {
  const username = String(rawUsername ?? "")
    .trim()
    .toLowerCase();
  const email = String(rawEmail ?? "")
    .trim()
    .toLowerCase();
  const others = db.users.filter((u) => u.id !== selfId);
  const fields: Record<string, string> = {};
  if (!/^[a-z0-9._]{3,}$/.test(username))
    fields.username = "Paling sedikit 3 huruf kecil, angka, atau titik.";
  else if (others.some((u) => u.username === username))
    fields.username = "Nama pengguna ini sudah dipakai.";
  const owner = others.find((u) => u.email === email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fields.email = "Tulis alamat email lengkap.";
  else if (owner) fields.email = `Email ini sudah dipakai ${owner.name}. Pakai email lain.`;
  return { username, email, fields };
}

export const accountRoutes = [
  route("POST", "/api/auth/login", "umum", ({ db, body }) => {
    const username = String(body.username ?? "")
      .trim()
      .toLowerCase();
    const user = db.users.find((u) => u.username === username);
    // Mode contoh tidak menyimpan kata sandi, jadi hanya nama pengguna yang dicocokkan.
    if (!user || !body.password) throw new HttpError(401, "Nama pengguna atau kata sandi salah");
    if (!user.active) throw new HttpError(403, "Akun ini tidak aktif");
    return openSession(db, user);
  }),
  route("POST", "/api/auth/demo", "umum", ({ db, body }) => {
    const id = demoUsers[body.role as Role];
    if (!id) throw new HttpError(422, "Pilih salah satu akun contoh.");
    const user = findOr404(db.users, id, "Akun");
    if (!user.active) {
      throw new HttpError(
        403,
        "Akun contoh ini dinonaktifkan admin. Aktifkan lagi lewat akun Admin.",
      );
    }
    return openSession(db, user);
  }),
  route("POST", "/api/auth/logout", "semua", ({ db, token }) => {
    db.sessions = db.sessions.filter((s) => s.token !== token);
    return null;
  }),
  route("POST", "/api/auth/forgot-password", "umum", ({ db, body }) => {
    const user = db.users.find(
      (u) =>
        u.username ===
        String(body.username ?? "")
          .trim()
          .toLowerCase(),
    );
    // Jawabannya sama walaupun akunnya tidak ada, supaya nama pengguna tidak bisa ditebak.
    if (user?.active && !user.passwordRequestedAt) {
      user.passwordRequestedAt = now();
      notify(db, ["admin"], {
        kind: "draf",
        topic: "draf",
        title: `${user.name} meminta kata sandi baru`,
        detail: "Kirim tautannya dari halaman akun",
        to: `/pengguna/${user.id}`,
        at: now(),
      });
    }
    return null;
  }),
  route("GET", "/api/auth/me", "semua", ({ user }) => publicUser(user)),
  route("PATCH", "/api/auth/me", "semua", ({ db, user, body }) => {
    if (body.name !== undefined) {
      if (!String(body.name).trim()) throw new HttpError(422, "Isi nama.", { name: "Isi namamu." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(body.email))) {
        throw new HttpError(422, "Periksa email.", { email: "Tulis alamat email lengkap." });
      }
      if (db.users.some((u) => u.email === body.email && u.id !== user.id)) {
        throw new HttpError(422, "Email sudah dipakai.", { email: "Email ini sudah dipakai." });
      }
      Object.assign(user, {
        name: String(body.name).trim(),
        email: String(body.email).trim(),
        phone: String(body.phone ?? "").trim(),
      });
    }
    if (body.photo !== undefined) user.photo = body.photo;
    return publicUser(user);
  }),
  route("POST", "/api/auth/password", "semua", ({ body }) => {
    if (!body.current)
      throw new HttpError(422, "Isi kata sandi sekarang.", {
        current: "Isi kata sandimu sekarang.",
      });
    if (String(body.next ?? "").length < 12) {
      throw new HttpError(422, "Kata sandi terlalu pendek.", { next: "Minimal 12 karakter." });
    }
    return null;
  }),
  route("GET", "/api/auth/devices", "semua", ({ user }) => user.devices),
  route("DELETE", "/api/auth/devices/:id", "semua", ({ user, params }) => {
    user.devices = user.devices.filter((d) => d.id !== params.id);
    return null;
  }),
  route("GET", "/api/auth/notification-settings", "semua", ({ user }) => user.notifications),
  route("PATCH", "/api/auth/notification-settings", "semua", ({ user, body }) => {
    const topic = body.topic as keyof DbUser["notifications"];
    if (!user.notifications[topic]) throw new HttpError(422, "Pilihan tidak dikenal.");
    user.notifications[topic][body.channel as "app" | "email"] = Boolean(body.value);
    return user.notifications;
  }),

  route("GET", "/api/notifications", "semua", ({ db, user }) => visibleNotifications(db, user)),
  route("POST", "/api/notifications/read", "semua", ({ db, user, body }) => {
    const ids = body.ids as string[] | undefined;
    for (const n of db.notifications) {
      if ((!ids || ids.includes(n.id)) && !n.readBy.includes(user.id)) n.readBy.push(user.id);
    }
    return null;
  }),

  route("GET", "/api/search", "semua", ({ db, user, query }): SearchResults => {
    const q = (query.get("q") ?? "").trim().toLowerCase();
    const result: SearchResults = { medicines: [], orders: [], suppliers: [], hint: null };
    if (q.length < 2) return result;
    const medicines = activeMedicines(db).filter((m) =>
      `${m.name} ${m.sku}`.toLowerCase().includes(q),
    );
    result.medicines = medicines
      .slice(0, 5)
      .map(({ id, name, sku, status }) => ({ id, name, sku, status }));
    const names = new Map(medicines.map((m) => [m.id, m.name.split(" ")[0]!]));
    if (canOpen(user.role, "purchase-order")) {
      result.orders = db.orders
        .map((o) => ({
          id: o.id,
          number: o.number,
          status: o.status,
          supplierName: db.suppliers.find((s) => s.id === o.supplierId)?.name ?? "-",
          matched: o.items.map((i) => names.get(i.medicineId)).find(Boolean) ?? null,
        }))
        .filter((o) => o.matched || `${o.number} ${o.supplierName}`.toLowerCase().includes(q))
        .sort((a, b) => b.number.localeCompare(a.number))
        .slice(0, 4);
    }
    if (canOpen(user.role, "supplier")) {
      result.suppliers = db.suppliers
        .map((s) => ({
          id: s.id,
          name: s.name,
          matched: medicines.find((m) => m.supplierId === s.id)?.name.split(" ")[0] ?? null,
        }))
        .filter((s) => s.matched || s.name.toLowerCase().includes(q))
        .slice(0, 3);
    }
    if (!result.medicines.length && !result.orders.length && !result.suppliers.length) {
      result.hint = closestMedicine(db, q);
    }
    return result;
  }),

  route("GET", "/api/users", userAdmin, ({ db }) => db.users.map(publicUser)),
  route("GET", "/api/users/:id", userAdmin, ({ db, params }) =>
    publicUser(findOr404(db.users, params.id!, "Akun")),
  ),
  route("POST", "/api/users", userAdmin, ({ db, user, body }) => {
    const name = String(body.name ?? "").trim();
    const { username, email, fields } = checkIdentity(db, body.username, body.email);
    if (!name) fields.name = "Isi nama lengkap.";
    if (!["manajer", "staf", "admin"].includes(body.role)) fields.role = "Pilih peran.";
    if (Object.keys(fields).length) throw new HttpError(422, "Periksa isian undangan.", fields);
    const created: DbUser = {
      id: freeId(db.users, userIdFor(username)),
      name,
      username,
      email,
      phone: "",
      role: body.role,
      active: true,
      lastLoginAt: null,
      passwordRequestedAt: null,
      photo: null,
      notifications: defaultNotifications(),
      devices: [],
    };
    db.users.push(created);
    logActivity(db, user, "mengundang pengguna baru", now());
    return publicUser(created);
  }),
  route("PATCH", "/api/users/:id", userAdmin, ({ db, user, params, body }) => {
    const target = findOr404(db.users, params.id!, "Akun");
    const self = target.id === user.id;
    if (self && (body.active === false || (body.role && body.role !== "admin"))) {
      throw new HttpError(409, "Kamu tidak bisa menonaktifkan atau mengubah peran akunmu sendiri.");
    }
    if (body.username !== undefined || body.email !== undefined) {
      const { username, email, fields } = checkIdentity(
        db,
        body.username ?? target.username,
        body.email ?? target.email,
        target.id,
      );
      if (Object.keys(fields).length) throw new HttpError(422, "Periksa isian akun.", fields);
      Object.assign(target, { username, email });
    }
    if (body.role) target.role = body.role;
    if (body.active !== undefined) {
      target.active = Boolean(body.active);
      if (!target.active) db.sessions = db.sessions.filter((s) => s.userId !== target.id);
    }
    return publicUser(target);
  }),
  route("POST", "/api/users/:id/password-link", userAdmin, ({ db, params }) => {
    findOr404(db.users, params.id!, "Akun").passwordRequestedAt = null;
    db.notifications = db.notifications.filter((n) => n.to !== `/pengguna/${params.id}`);
    return null;
  }),

  route("POST", "/api/demo/reset", "semua", ({ body }) => {
    resetDb(Boolean(body.blank));
    return new Discard({ day: today() });
  }),
];
