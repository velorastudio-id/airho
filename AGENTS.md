# Aturan kerja Airho

Berlaku untuk semua orang dan semua AI di repo ini.

## Sebelum mengubah kode

1. Tanyakan peran pemberi tugas kalau belum jelas: **backend** atau **frontend**.
2. Baca `docs/1-pembagian-tugas.md` dan bagian terkait di `docs/2-alur.md` serta `docs/3-halaman.md`.
3. Cari endpoint di `packages/contract/src/endpoints.ts`. Jangan mengarang endpoint, field, status, atau kode error.

## Batas folder

| Peran | Boleh mengubah | Tidak boleh mengubah |
|---|---|---|
| Frontend | `apps/web` | `apps/api` |
| Backend (pemilik repo) | `apps/api`, `packages/contract`, `docs`, file di root | `apps/web` |

Kalau tugas membutuhkan perubahan di luar batas, berhenti dan laporkan apa yang dibutuhkan. Jangan mengerjakannya diam-diam.

## Mengubah contract

Contract diputuskan backend. Frontend yang butuh perubahan menyampaikannya ke backend, atau membuka PR dari branch `contract/<nama>`.

1. Ubah schema, lalu jalankan `npm run contract:build` dan `npm run contract:check`.
2. Buat commit terpisah yang hanya berisi contract dan docs.
3. Setelah masuk ke `main`, kabari frontend endpoint atau field apa yang berubah supaya ia pull.

`openapi.json` dibuat otomatis. Jangan diedit manual. Kalau konflik, jalankan ulang `npm run contract:build`.

## Aturan yang tidak boleh dilanggar

- Harga, ongkir, stok, total, dan hak akses dihitung dan diperiksa backend. Frontend hanya menampilkan.
- Uang selalu bilangan bulat rupiah. Waktu selalu ISO 8601 UTC dan ditampilkan dalam WIB.
- Catatan keuangan tidak diedit atau dihapus. Koreksi memakai catatan pembalik.
- Resi dibuat saat admin menekan **Cetak resi**, hanya untuk pesanan lunas, dan tidak boleh ganda.
- Harga modal hanya boleh dikirim ke owner.
- Kunci API dan kata sandi hanya ada di `.env`. Jangan masuk ke Git, log, atau chat AI.
- Pesan Telegram tidak berisi alamat, nomor HP, atau data pembayaran.

## Git

- Backend (pemilik repo) boleh commit dan push langsung ke `main`. Pull dulu sebelum push, dan jangan pernah force push.
- Frontend tidak bekerja langsung di `main`. Pakai branch `web/<fitur>`, lalu buka PR.
- Nama branch untuk PR: `web/<fitur>`, `api/<fitur>`, `contract/<nama>`.
- `setup/<nama>` hanya untuk pemilik backend, misalnya mengubah `.github`.
- GitHub memeriksa folder setiap PR. Kalau pemeriksaan **Batas folder** gagal, pindahkan perubahan ke branch yang benar. Jangan mengganti nama branch untuk meloloskannya.
- Satu PR untuk satu fitur, dan satu commit untuk satu hal. Ambil `main` terbaru sebelum mulai dan sebelum membuka PR.
- Dependensi dipasang dengan `-w`, misalnya `npm install <paket> -w apps/web`. Kalau `package-lock.json` konflik, ambil versi `main` lalu jalankan `npm install`.
