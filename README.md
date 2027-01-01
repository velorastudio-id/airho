# airho

Project airho oleh Velora Studio. Toko online fashion dan skincare: dua katalog, satu keranjang, satu pembayaran, satu paket.

## Baca dulu, berurutan

1. [AGENTS.md](AGENTS.md): aturan kerja untuk orang dan AI
2. [docs/1-pembagian-tugas.md](docs/1-pembagian-tugas.md): siapa memegang folder apa
3. [docs/2-alur.md](docs/2-alur.md): alur dan status pesanan
4. [docs/3-halaman.md](docs/3-halaman.md): halaman pembeli, admin, dan owner
5. [docs/4-keputusan.md](docs/4-keputusan.md): yang sudah diputuskan dan yang belum

Frontend developer: lanjutkan ke [apps/web/PANDUAN.md](apps/web/PANDUAN.md).

## Folder

```text
airho/
├── apps/web/            Frontend: semua halaman
├── apps/api/            Backend: database, API, integrasi
├── packages/contract/   Kesepakatan bersama (Zod dan OpenAPI)
└── docs/                Rancangan
```

## Perintah

| Perintah | Fungsi |
|---|---|
| `npm install` | Pasang dependensi, butuh Node 24 |
| `npm run mock` | Jalankan API palsu di `http://localhost:4010` |
| `npm run api:lokal` | Jalankan API asli dengan produk contoh di `http://localhost:4000`, tanpa `.env` |
| `npm run api` | Jalankan API dengan Supabase, khusus backend karena butuh `.env` |
| `npm run api:test` | Uji backend |
| `npm run contract:build` | Perbarui `openapi.json` setelah schema berubah |
| `npm run contract:check` | Pastikan contract valid dan `openapi.json` terbaru |

Port lokal: web `3000`, API `4000`, mock `4010`.

## Endpoint yang sudah jadi

API asli baru berisi endpoint di bawah. Selain itu, pakai mock.

- `listCategories`, `listProducts`, `getProduct`
- `getMe`, `logout`, dan login Google lewat `GET /v1/auth/google?returnTo=<alamat halaman>`. Butuh `GOOGLE_CLIENT_ID`, jadi belum jalan di `api:lokal`.
