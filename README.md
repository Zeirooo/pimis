# PIMIS (Pharmacy Inventory Management Information System)

Aplikasi web untuk instalasi farmasi rumah sakit: stok dan batch obat, catat stok, prediksi
permintaan, purchase order, supplier, pengguna, dan laporan.

| Bagian   | Teknologi                                                   | Dokumentasi                              |
| -------- | ----------------------------------------------------------- | ---------------------------------------- |
| Frontend | React 19, TypeScript, TanStack Start/Router/Query, Tailwind | [frontend/README.md](frontend/README.md) |
| Backend  | FastAPI, SQLAlchemy (async), Prophet, scikit-learn          | dokumentasi otomatis di `/docs`          |
| Database | MySQL 8.4                                                   |                                          |

> **Frontend belum tersambung ke backend.** Secara bawaan frontend memakai data contoh di browser.
> Backend yang ada belum menyediakan semua yang dibutuhkan frontend. Daftar lengkapnya ada di
> [frontend/docs/API-CONTRACT.md](frontend/docs/API-CONTRACT.md).

## Mencoba aplikasinya (tanpa backend)

Butuh Node 22 atau lebih baru. Perintah dijalankan di folder `frontend`, bukan di folder utama.

```bash
cd frontend
npm install
npm run dev
```

Buka http://localhost:8080, lalu pilih akun contoh:

| Akun    | Yang bisa dilakukan                                              |
| ------- | ---------------------------------------------------------------- |
| Manajer | Semua urusan stok, menyetujui dan mengirim PO, supplier, laporan |
| Staf    | Mencatat dan menghitung stok, mengajukan PO, menerima barang     |
| Admin   | Dashboard, inventori, supplier, pengguna, pengaturan             |

Perubahan hanya tersimpan di browser itu. Untuk mengembalikan atau mengosongkan data contoh, buka
Pengaturan > Tampilan.

## Menjalankan semua layanan dengan Docker

Butuh Docker dan Docker Compose. Perintah dijalankan di folder `backend`:

```bash
cd backend
docker compose up --build
```

| Layanan     | Alamat                     |
| ----------- | -------------------------- |
| Frontend    | http://localhost:8081      |
| Backend API | http://localhost:8000      |
| Swagger     | http://localhost:8000/docs |
| phpMyAdmin  | http://localhost:8082      |
| MySQL       | localhost:3306             |

Akun database untuk pengembangan ada di [backend/docker-compose.yml](backend/docker-compose.yml).
Frontend yang dijalankan lewat Docker juga memakai data contoh, karena `VITE_API_MOCK` tidak diatur
di sana.

```bash
docker compose logs -f backend   # lihat log satu layanan
docker compose down              # matikan semua
docker compose down -v           # matikan dan HAPUS isi database
```

## Menjalankan backend tanpa container

Database tetap lewat Docker. Butuh Python 3.12. Dari folder utama:

```bash
docker compose -f backend/docker-compose.yml up -d mysql
python -m venv .venv
.venv/Scripts/activate            # Linux/macOS: source .venv/bin/activate
pip install -r backend/requirements.txt
```

Lalu atur `DATABASE_URL` ke MySQL di `127.0.0.1:3306` (lihat nilainya di
`backend/run_backend.ps1`) dan jalankan:

```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Saat menyala, backend membuat tabel dan mengisi data awal sendiri. Cek dengan
http://localhost:8000/api/health.

## Sebelum dipasang online

- Atur `VITE_API_MOCK=false` dan `VITE_API_URL` ke alamat backend. Tanpa `VITE_API_MOCK=false`,
  siapa pun bisa masuk dengan akun contoh.
- Ganti semua kata sandi di `docker-compose.yml`. Berkas itu hanya untuk pengembangan.
- Atur `CORS_ALLOW_ORIGINS` di backend ke alamat situs.

## Susunan folder

```
pimis/
├── backend/
│   ├── main.py             titik masuk FastAPI
│   ├── routers/            alamat API
│   ├── database/           model dan sambungan database
│   ├── schemas/            bentuk data permintaan dan jawaban
│   ├── crud/               operasi database
│   ├── ml/                 prediksi permintaan
│   └── docker-compose.yml
└── frontend/
    ├── src/routes/         satu berkas per halaman
    ├── src/features/       bagian halaman per bidang
    ├── src/components/     komponen antarmuka
    ├── src/domain/         aturan stok, PO, peran, tanggal
    ├── src/api/            permintaan ke server
    ├── src/mocks/          API tiruan dan data contoh
    ├── docs/               kontrak API
    └── e2e/                tes di browser
```
