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
| Backend | `apps/api` | `apps/web` |
| Keduanya, lewat PR khusus | `packages/contract`, `docs`, file di root | |

Kalau tugas membutuhkan perubahan di luar batas, berhenti dan laporkan apa yang dibutuhkan. Jangan mengerjakannya diam-diam.

## Mengubah contract

1. Buat branch `contract/<nama>` yang hanya berisi perubahan contract dan docs.
2. Ubah schema, lalu jalankan `npm run contract:build` dan `npm run contract:check`.
3. PR harus disetujui kedua developer sebelum digabung.
4. Setelah digabung, barulah frontend dan backend memakai perubahan itu.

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

- Jangan bekerja langsung di `main`.
- Nama branch: `web/<fitur>`, `api/<fitur>`, `contract/<nama>`.
- `setup/<nama>` hanya untuk pemilik backend, misalnya mengubah `.github`.
- GitHub memeriksa folder setiap PR. Kalau pemeriksaan **Batas folder** gagal, pindahkan perubahan ke branch yang benar. Jangan mengganti nama branch untuk meloloskannya.
- Satu PR untuk satu fitur. Ambil `main` terbaru sebelum mulai dan sebelum membuka PR.
- Dependensi dipasang dengan `-w`, misalnya `npm install <paket> -w apps/web`. Kalau `package-lock.json` konflik, ambil versi `main` lalu jalankan `npm install`.
