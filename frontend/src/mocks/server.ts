import type { Role } from "@/domain/roles";
import { getDb, saveDb, type Db, type DbUser } from "./db";

/** Kerangka kecil untuk API tiruan: alamat, siapa yang boleh, dan apa yang dilakukan. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export interface Context {
  db: Db;
  user: DbUser;
  token: string;
  params: Record<string, string>;
  query: URLSearchParams;
  // Isi permintaan diperiksa oleh tiap alamat.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
}

export interface Route {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  /** "umum" bisa dipanggil sebelum masuk. */
  access: Role[] | "umum" | "semua";
  run: (ctx: Context) => unknown;
}

export const route = (
  method: Route["method"],
  path: string,
  access: Route["access"],
  run: Route["run"],
): Route => ({ method, path, access, run });

export function dispatch(
  target: Route,
  request: {
    token: string | null;
    params: Record<string, string>;
    query: URLSearchParams;
    body: unknown;
  },
): { status: number; body: unknown } {
  const db = getDb();
  try {
    const session = db.sessions.find((s) => s.token === request.token);
    const user = db.users.find((u) => u.id === session?.userId && u.active);
    if (target.access !== "umum") {
      if (!user) throw new HttpError(401, "Sesi berakhir. Masuk lagi untuk melanjutkan.");
      if (target.access !== "semua" && !target.access.includes(user.role)) {
        throw new HttpError(403, "Kamu tidak punya akses untuk ini.");
      }
    }
    const work = target.method === "GET" ? db : structuredClone(db);
    const result = target.run({
      db: work,
      user: (work.users.find((u) => u.id === user?.id) ?? user) as DbUser,
      token: request.token ?? "",
      params: request.params,
      query: request.query,
      body: request.body ?? {},
    });
    // Perubahan disimpan sekaligus. Kalau ada yang gagal di tengah, tidak ada yang tersimpan.
    if (target.method !== "GET" && !(result instanceof Discard)) saveDb(work);
    return { status: 200, body: (result instanceof Discard ? result.value : result) ?? null };
  } catch (error) {
    if (error instanceof HttpError) {
      return { status: error.status, body: { message: error.message, fields: error.fields } };
    }
    throw error;
  }
}

/** Dipakai alamat yang mengganti seluruh basis data sendiri. */
export class Discard {
  constructor(readonly value: unknown = null) {}
}
