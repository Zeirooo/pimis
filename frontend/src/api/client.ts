import { getToken } from "./session";

/** API tiruan menyala kecuali dimatikan lewat VITE_API_MOCK=false. */
export const isMockApi = import.meta.env.VITE_API_MOCK !== "false";

const baseUrl = isMockApi ? "" : (import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    /** 0 berarti server tidak terjangkau. */
    readonly status: number,
    message: string,
    /** Pesan per isian, kuncinya nama isian. */
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const fallback = "Ada gangguan di server. Coba lagi sebentar.";

/** Terima bentuk { message, fields } dan juga bentuk { detail } dari FastAPI. */
function readError(status: number, body: unknown): ApiError {
  const data = (body ?? {}) as {
    message?: unknown;
    fields?: Record<string, string>;
    detail?: unknown;
  };
  if (typeof data.message === "string" && status < 500) {
    return new ApiError(status, data.message, data.fields);
  }
  if (typeof data.detail === "string" && status < 500) return new ApiError(status, data.detail);
  if (Array.isArray(data.detail)) {
    const fields: Record<string, string> = {};
    for (const item of data.detail as { loc?: unknown[]; msg?: string }[]) {
      const name = item.loc?.filter((part) => part !== "body").join(".");
      if (name && item.msg) fields[name] = item.msg;
    }
    return new ApiError(status, "Periksa isian yang ditandai.", fields);
  }
  return new ApiError(status, fallback);
}

let onUnauthorized: () => void = () => {};
export const setUnauthorizedHandler = (handler: () => void) => {
  onUnauthorized = handler;
};

let prepare: () => Promise<void> = async () => {};
/** Dijalankan sebelum tiap permintaan, dipakai untuk menunggu API tiruan siap. */
export const setPrepare = (run: () => Promise<void>) => {
  prepare = run;
};

export async function api<T>(
  path: string,
  init: { method?: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";

  try {
    await prepare();
  } catch (error) {
    throw new ApiError(0, (error as Error).message);
  }
  let response: Response;
  try {
    response = await fetch(baseUrl + path, {
      method: init.method ?? "GET",
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError(0, "Tidak bisa terhubung ke server. Periksa jaringanmu, lalu coba lagi.");
  }
  const text = await response.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    // Misalnya halaman HTML dari proxy. Jangan dianggap data.
    throw new ApiError(response.ok ? 502 : response.status, fallback);
  }
  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/api/auth/login")) onUnauthorized();
    throw readError(response.status, body);
  }
  return body as T;
}

export const query = (params: Record<string, string | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const text = search.toString();
  return text ? `?${text}` : "";
};
