# Frontend PIMIS

Aplikasi web untuk instalasi farmasi: stok, batch, prediksi, purchase order, supplier, dan laporan.
React 19, TypeScript, TanStack Start/Router/Query, Tailwind 4, Radix.

## Menjalankan

Butuh Node 22 atau lebih baru.

```bash
npm install
npm run dev
```

Buka http://localhost:8080, lalu pilih akun contoh Manajer, Staf, atau Admin.

Aplikasi menyala dengan **data contoh** di browser, tanpa backend. Perubahan tersimpan di browser itu
saja. Untuk mengembalikan atau mengosongkannya: Pengaturan > Tampilan. Pengaturan lain ada di
[`.env.example`](.env.example); kontrak untuk backend ada di [`docs/API-CONTRACT.md`](docs/API-CONTRACT.md).

> Situs yang dipasang tanpa `VITE_API_MOCK=false` memakai data contoh dan bisa dimasuki siapa saja.

## Perintah

| Perintah                            | Guna                                                                                           |
| ----------------------------------- | ---------------------------------------------------------------------------------------------- |
| `npm run dev`                       | Server pengembangan                                                                            |
| `npm run build`                     | Hasil build untuk Cloudflare Workers, di `dist/`                                               |
| `npm run preview`                   | Menjalankan hasil build di http://127.0.0.1:4173                                               |
| `npm run typecheck`, `npm run lint` | Periksa tipe dan gaya kode                                                                     |
| `npm test`                          | Tes aturan stok, PO, tanggal, dan API tiruan                                                   |
| `npm run test:e2e`                  | Tes alur utama dan aksesibilitas di browser. Sekali di awal: `npx playwright install chromium` |

Hentikan `npm run preview` sebelum `npm run build`, karena keduanya memakai folder `dist/`.

## Susunan

| Folder           | Isi                                                 |
| ---------------- | --------------------------------------------------- |
| `src/routes`     | Satu berkas per halaman                             |
| `src/features`   | Bagian halaman yang lebih besar, per bidang         |
| `src/components` | Tombol, isian, grafik, cetak PDF, dan kerangka menu |
| `src/domain`     | Aturan stok, PO, peran, dan tanggal, tanpa React    |
| `src/api`        | Semua permintaan ke server dan bentuk datanya       |
| `src/mocks`      | API tiruan dan data contoh                          |
| `src/analytics`  | PostHog, mati sampai kuncinya diisi                 |

## Data pemakaian

Kalau `VITE_POSTHOG_KEY` diisi, yang dikirim hanya pola halaman (`/inventori/$id`), nama tindakan,
peran, jenis perangkat, dan jenis error. Nama orang, nama obat, jumlah stok, harga, dan isi formulir
tidak dikirim, dan layar tidak direkam.
