# Frontend Airho

Ikuti juga `AGENTS.md` di root. Hanya ubah folder ini.

- Semua data berasal dari endpoint di `packages/contract`. Selama API belum siap, pakai `npm run mock`.
- Astro dengan TypeScript. React untuk bagian interaktif, `.astro` untuk yang hanya dibaca. Styling Tailwind CSS. Warna diambil dari variabel tema, tidak ditulis langsung di komponen.
- Alamat API dan domain diambil dari environment, tidak ditulis langsung di kode.
- Kirim cookie di setiap permintaan (`credentials: "include"`).
- Baca `error.code` untuk menentukan tampilan, bukan `error.message`.
- Kirim `Idempotency-Key` baru per aksi, dan pakai kunci yang sama saat mencoba ulang aksi itu.
- Menyembunyikan menu bukan pengamanan. Tangani `TIDAK_BERHAK` di setiap halaman admin dan owner.
- Setiap halaman punya keadaan memuat, kosong, dan gagal, serta nyaman dipakai di layar HP.

Susunan folder dan alamat halamannya ada di `src/README.md`. Cara kerja dan contoh kode ada di `PANDUAN.md`. API hanya dipanggil lewat `src/bersama/api/panggil.ts`.

`pembeli`, `admin`, dan `owner` tidak saling mengimpor. Yang dipakai bersama masuk ke `bersama`.

## Memakai mock

- Halaman yang butuh login: jalankan `document.cookie = "airho_session=mock"` sekali di console browser pada `localhost`.
- Mencoba error: kirim header `Prefer: code=409, example=STOK_KURANG`.
- Mock hanya menjamin bentuk data. Isinya contoh seperti `"string"` dan `0`, dan perubahan tidak disimpan.
