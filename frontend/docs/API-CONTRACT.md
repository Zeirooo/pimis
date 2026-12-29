# Kontrak API PIMIS

Daftar permintaan yang dipanggil frontend. Selama backend belum mengikuti kontrak ini, frontend
memakai API tiruan di `src/mocks/` yang berperilaku sama. Bentuk data lengkapnya ada di
[`src/api/types.ts`](../src/api/types.ts); nama tipe di bawah merujuk ke sana.

Backend saat ini (`/api/transactions`, `/api/restocking`, `/api/predictions`) **belum** cocok
dengan kontrak ini, jadi `VITE_API_MOCK=false` baru berguna setelah backend disesuaikan.

## Aturan umum

- Isi permintaan dan jawaban berupa JSON. Nama isian memakai camelCase.
- Selain yang bertanda _umum_, setiap permintaan membawa `Authorization: Bearer <token>`.
- Tanggal: `YYYY-MM-DD`. Waktu: `YYYY-MM-DDTHH:mm:ss`, **waktu lokal rumah sakit tanpa zona**.
  Jangan mengirim UTC, karena transaksi dini hari bisa pindah tanggal.
- Uang: rupiah bulat. Jumlah stok: bilangan bulat, satuannya dari obatnya.
- Jawaban tanpa isi: `204`, atau `200` dengan `null`.
- Server wajib memeriksa peran di setiap permintaan. Menu yang disembunyikan di layar bukan pengaman.
- Nama pelaku (`createdBy`, `userName`) diambil server dari token, bukan dari isi permintaan.

### Bentuk kesalahan

```json
{ "message": "Kalimat yang boleh dibaca pengguna.", "fields": { "email": "Email sudah dipakai." } }
```

`fields` opsional, kuncinya nama isian (`entries.0.quantity` untuk baris). Bentuk bawaan FastAPI
(`{"detail": "..."}` dan `{"detail": [{"loc": [...], "msg": "..."}]}`) juga dibaca.

| Kode | Arti                                                           |
| ---- | -------------------------------------------------------------- |
| 401  | Belum masuk atau sesi habis. Pengguna dibawa ke halaman masuk. |
| 403  | Perannya tidak boleh.                                          |
| 404  | Datanya tidak ada.                                             |
| 409  | Keadaan sudah berubah, misalnya PO sudah disetujui orang lain. |
| 422  | Isian tidak benar.                                             |
| 500+ | Pesannya tidak ditampilkan; pengguna melihat kalimat umum.     |

## Akun

| Permintaan                              | Peran | Isi                                   | Jawaban                                                  |
| --------------------------------------- | ----- | ------------------------------------- | -------------------------------------------------------- |
| `POST /api/auth/login`                  | umum  | `{username, password}`                | `Session`                                                |
| `POST /api/auth/forgot-password`        | umum  | `{username}`                          | Selalu berhasil, supaya nama pengguna tidak bisa ditebak |
| `POST /api/auth/logout`                 | semua |                                       |                                                          |
| `GET /api/auth/me`                      | semua |                                       | `User`                                                   |
| `PATCH /api/auth/me`                    | semua | `{name?, email?, phone?, photo?}`     | `User`                                                   |
| `POST /api/auth/password`               | semua | `{current, next}`                     | Mengeluarkan perangkat lain                              |
| `GET /api/auth/devices`                 | semua |                                       | `DeviceSession[]`                                        |
| `DELETE /api/auth/devices/{id}`         | semua |                                       |                                                          |
| `GET /api/auth/notification-settings`   | semua |                                       | `NotificationSettings`                                   |
| `PATCH /api/auth/notification-settings` | semua | `{topic, channel, value}`             |                                                          |
| `GET /api/notifications`                | semua |                                       | `Notification[]`, sesuai peran                           |
| `POST /api/notifications/read`          | semua | `{ids?}`                              | Tanpa `ids` berarti semua                                |
| `GET /api/search?q=`                    | semua |                                       | `SearchResults`, sesuai peran                            |
| `GET /api/users`, `GET /api/users/{id}` | admin |                                       | `User[]`, `User`                                         |
| `POST /api/users`                       | admin | `{name, username, email, role}`       | `User`, mengirim undangan                                |
| `PATCH /api/users/{id}`                 | admin | `{role?, active?, username?, email?}` | `User`                                                   |
| `POST /api/users/{id}/password-link`    | admin |                                       | Mengirim tautan lewat email                              |

`photo` berupa data URL gambar kecil atau `null`. Jawaban `User` tidak pernah memuat kata sandi atau hash.

## Dashboard dan permintaan

| Permintaan                  | Peran         | Jawaban          |
| --------------------------- | ------------- | ---------------- |
| `GET /api/dashboard`        | manajer, staf | `Dashboard`      |
| `GET /api/dashboard/admin`  | admin         | `AdminDashboard` |
| `GET /api/demand/{tanggal}` | semua         | `DayDetail`      |

`DemandSeries.points` berisi 7 hari tercatat, hari ini, lalu 6 hari prediksi. Angka prediksi
selalu diberi `kind: "prediksi"`; jangan mengisi celah data dengan angka karangan.

## Obat, stok, dan batch

| Permintaan                            | Peran          | Isi                                        | Jawaban                                   |
| ------------------------------------- | -------------- | ------------------------------------------ | ----------------------------------------- |
| `GET /api/medicines`                  | semua          | `?all=1` ikut memuat yang nonaktif         | `Medicine[]`                              |
| `GET /api/medicines/{id}`             | semua          |                                            | `MedicineDetail`                          |
| `POST /api/medicines`                 | manajer, admin | `MedicineInput`                            | `Medicine`                                |
| `PATCH /api/medicines/{id}`           | manajer, admin | sebagian `MedicineInput`, `active?`        | `Medicine`                                |
| `POST /api/medicines/import`          | manajer, admin | `{rows: ImportRow[]}`                      | `{added, suppliersAdded}`                 |
| `GET /api/batches`                    | manajer, staf  |                                            | `{activeCount, medicineCount, batches}`   |
| `POST /api/batches/{id}/quarantine`   | manajer, staf  | `{place, note}`                            |                                           |
| `GET /api/transactions`               | manajer, staf  | `?q&day&type&user&place&medicineId`        | `TransactionList` di `src/api/queries.ts` |
| `POST /api/transactions`              | manajer, staf  | `StockRecordInput`                         | `{ids}`                                   |
| `POST /api/transactions/undo`         | manajer, staf  | `{ids}`                                    |                                           |
| `POST /api/transactions/{id}/correct` | manajer, staf  | `{quantity, reason}`                       |                                           |
| `GET /api/stock-counts/{rak}`         | manajer, staf  |                                            | `StockCountSheet`                         |
| `POST /api/stock-counts/{rak}`        | manajer, staf  | `{reason, lines: [{medicineId, counted}]}` |                                           |

- `stock` tidak menghitung batch kedaluwarsa. Status: **kritis** di bawah `safetyStock`,
  **menipis** sampai 20% di atasnya, selebihnya **aman**.
- `POST /api/transactions` menyimpan semua baris atau tidak sama sekali.
- Nomor batch yang sudah tercatat dengan tanggal kedaluwarsa lain ditolak dengan 422.
- Koreksi stok keluar mengembalikan jumlah ke batch asal tiap bagiannya.
- `id` obat, supplier, dan pengguna tidak pernah dipakai ulang walaupun SKU atau namanya berubah.
- Stok keluar tanpa `batchId` mengambil batch yang paling cepat kedaluwarsa. Batch kedaluwarsa
  tidak pernah dipakai, dan stok tidak boleh minus.
- Koreksi menambah catatan baru yang merujuk `correctionOf`. Catatan lama tidak diubah.

## Purchase order

| Permintaan                                                  | Peran         | Isi                     | Jawaban                              |
| ----------------------------------------------------------- | ------------- | ----------------------- | ------------------------------------ |
| `GET /api/purchase-orders`, `GET /api/purchase-orders/{id}` | manajer, staf |                         | `PurchaseOrder[]`, `PurchaseOrder`   |
| `POST /api/purchase-orders`                                 | manajer, staf | `PoInput`               | `PurchaseOrder`                      |
| `PATCH /api/purchase-orders/{id}`                           | manajer, staf | `{items}`               | `PurchaseOrder`                      |
| `POST /api/purchase-orders/{id}/approve`                    | manajer       |                         | `PurchaseOrder`                      |
| `POST /api/purchase-orders/{id}/reject`                     | manajer       | `{reason, explanation}` | `PurchaseOrder`                      |
| `POST /api/purchase-orders/{id}/send`                       | manajer       | `{subject, message}`    | `PurchaseOrder`                      |
| `POST /api/purchase-orders/{id}/receive`                    | manajer, staf | `ReceiveInput`          | `ReceiveResult`                      |
| `GET /api/restock-suggestions`                              | manajer, staf |                         | `Suggestions`                        |
| `POST /api/restock-suggestions/drafts`                      | manajer, staf | `{items, note}`         | `PurchaseOrder[]`, satu per supplier |

Urutan status: `draf-sistem` atau `draf-manual` → `disetujui` → `terkirim` → `selesai`, dengan
`menunggu-susulan` kalau barang kurang dan `shortage: "tunggu"`. Draf bisa menjadi `ditolak`.
Perpindahan di luar urutan ini dijawab 409.

- `approve: true` pada `PoInput` hanya berlaku untuk manajer.
- `unitPrice` di setiap item adalah harga saat PO dibuat, bukan harga obat sekarang.
- `send` mengirim email ke kontak supplier. Status baru berubah setelah emailnya diterima layanan email.
- `receive` menambah stok dan batch dalam satu transaksi database.
- Belanja untuk PO `selesai` dihitung dari jumlah yang diterima, bukan yang dipesan.

## Supplier

| Permintaan                                         | Peran          | Isi             | Jawaban                                                             |
| -------------------------------------------------- | -------------- | --------------- | ------------------------------------------------------------------- |
| `GET /api/suppliers`                               | semua          |                 | `Supplier[]`                                                        |
| `GET /api/suppliers/{id}`                          | manajer, admin |                 | `SupplierDetail`                                                    |
| `POST /api/suppliers`, `PATCH /api/suppliers/{id}` | manajer, admin | `SupplierInput` | `Supplier`                                                          |
| `POST /api/suppliers/{id}/deactivate`              | manajer, admin | `{moveTo?}`     | `Supplier`; `moveTo` pengganti untuk obat dan PO yang belum dikirim |
| `POST /api/suppliers/{id}/activate`                | manajer, admin |                 | `Supplier`                                                          |

## Laporan

Semua hanya untuk manajer, dengan `?from=YYYY-MM-DD&to=YYYY-MM-DD` (kedua ujung ikut dihitung).

| Permintaan                     | Jawaban            |
| ------------------------------ | ------------------ |
| `GET /api/reports/summary`     | `ReportSummary`    |
| `GET /api/reports/predictions` | `ReportPrediction` |
| `GET /api/reports/finance`     | `ReportFinance`    |

Kalau belum ada data, kirim `empty: true` (atau `available: false` untuk keuangan). Layar akan
menampilkan keadaan kosong, bukan angka nol yang menyesatkan.

## Hanya di API tiruan

`POST /api/auth/demo` dan `POST /api/demo/reset` tidak perlu dibuat di backend.
