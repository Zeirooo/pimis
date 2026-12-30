const KEY = "pimis:sesi";

/** Token disimpan di browser kalau pengguna memilih tetap masuk, kalau tidak sampai tab ditutup. */
export function getToken(): string | null {
  try {
    return localStorage.getItem(KEY) ?? sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string, remember: boolean): void {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(KEY, token);
}

export function clearToken(): void {
  try {
    localStorage.removeItem(KEY);
    sessionStorage.removeItem(KEY);
  } catch {
    // Penyimpanan dimatikan: tidak ada yang perlu dihapus.
  }
}
