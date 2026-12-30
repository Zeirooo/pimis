import { http, HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";
import { getDb, saveDb } from "./db";
import { routes } from "./routes";
import { dispatch } from "./server";

/** Untuk menguji keadaan gagal: isi kunci ini dengan potongan alamat yang harus gagal. */
const FAIL_KEY = "pimis:gagalkan";

const methods = { GET: http.get, POST: http.post, PATCH: http.patch, DELETE: http.delete };

export const handlers = routes.map((target) =>
  methods[target.method](`*${target.path}`, async ({ request, params }) => {
    if (import.meta.env.MODE !== "test") await delay(120);
    const url = new URL(request.url);
    const fail = localStorage.getItem(FAIL_KEY);
    if (fail && url.pathname.includes(fail)) {
      return HttpResponse.json({ message: "Server tidak menjawab." }, { status: 500 });
    }
    const text = target.method === "GET" ? "" : await request.text();
    const result = dispatch(target, {
      token: request.headers.get("authorization")?.replace(/^Bearer /, "") ?? null,
      params: params as Record<string, string>,
      query: url.searchParams,
      body: text ? JSON.parse(text) : {},
    });
    if (target.method !== "GET" && result.status === 200 && !isSessionOnly(target.path)) {
      const db = getDb();
      if (!db.touched && target.path !== "/api/demo/reset") saveDb({ ...db, touched: true });
    }
    return HttpResponse.json(result.body as never, { status: result.status });
  }),
);

/** Masuk dan keluar bukan perubahan data, jadi data contoh boleh dibuat ulang besok. */
const isSessionOnly = (path: string) =>
  ["/api/auth/login", "/api/auth/demo", "/api/auth/logout", "/api/notifications/read"].includes(
    path,
  );
