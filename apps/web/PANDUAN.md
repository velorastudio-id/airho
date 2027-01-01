# Panduan frontend Airho

Untuk frontend developer. Ikuti dari atas ke bawah saat pertama kali.

## 1. Bagianmu

- Kamu mengerjakan `apps/web` saja. PR dari branch `web/...` yang mengubah folder lain akan ditolak.
- Kamu boleh membaca folder lain, terutama `docs` dan `packages/contract`.
- Kamu tidak menghitung harga, ongkir, atau total. Semua angka datang dari API.

Baca `AGENTS.md` di root, `apps/web/AGENTS.md`, `docs/2-alur.md`, lalu `docs/3-halaman.md`.

## 2. Mulai pertama kali

Butuh Node 24.

```bash
git clone https://github.com/velorastudio-id/airho.git
```
```bash
npm install
```
```bash
npm run mock
```

Mock berjalan di `http://localhost:4010`. Biarkan terminalnya terbuka. Backend asli nanti di `http://localhost:4000`.

### Teknologi

| Bagian | Pilihan |
|---|---|
| Bahasa | TypeScript, bukan JavaScript biasa |
| Framework | Astro, dengan React untuk bagian interaktif |
| Styling | Tailwind CSS |
| Data dan validasi | `@airho/contract` dan Zod |

Belum ada yang dipasang. Mulai dari prompt **Persiapan** di bagian 7.

### Astro atau React?

| Pakai `.astro` | Pakai React `.tsx` |
|---|---|
| Rute, kerangka halaman, beranda, katalog, isi detail produk | Pilih varian, keranjang, checkout, detail pesanan, chat |
| Yang hanya dibaca | Yang berubah saat diklik atau diisi, termasuk seluruh panel admin dan owner |

- Komponen React baru interaktif kalau dipasang dengan `client:load`, atau `client:visible` untuk bagian yang jauh di bawah.
- Satu halaman interaktif cukup satu komponen React besar. Komponen React yang terpisah tidak otomatis berbagi data.
- Data milik pengguna (keranjang, pesanan, panel) diambil dari browser di dalam React, karena cookie login ada di sana.
- Katalog diambil di file `.astro` supaya halaman langsung berisi dan mudah dibaca Google.

### Aturan styling

- Pakai kelas Tailwind. Jangan menambah Bootstrap, styled-components, atau library CSS lain.
- Warna, huruf, dan sudut ditulis sebagai variabel tema di satu file CSS, bukan kode warna di setiap komponen.
- Fashion dan skincare memakai komponen yang sama dengan tema berbeda, lewat `data-toko="fashion"` atau `data-toko="skincare"` di elemen terluar.
- Panel admin dan owner memakai satu tema netral.

## 3. Cara kerja setiap fitur

1. Ambil `main` terbaru: `git switch main && git pull`
2. Buat branch: `git switch -c web/katalog`
3. Baca fiturnya di `docs/1-pembagian-tugas.md` dan endpoint-nya di `docs/3-halaman.md`.
4. Minta AI membuat **rencana** dulu, baru kode. Satu prompt untuk satu halaman.
5. Coba di browser, ukuran HP dan laptop.
6. Periksa file yang berubah: `git status`. Semuanya harus di `apps/web`, kecuali `package-lock.json`.
7. Commit, lalu ambil `main` terbaru **sebelum push**:

   ```bash
   git pull --no-rebase origin main
   ```

   Kalau ada konflik di `apps/web`, selesaikan dulu. Kalau konfliknya di folder lain, tanya backend. Jalankan `npm install`, lalu coba lagi halamannya.
8. Push dengan `git push -u origin web/katalog`, lalu buka PR ke `main`.

## 4. Cara memanggil API

Selalu lewat `src/bersama/api/panggil.ts`. Nama endpoint, isi kiriman, dan jawabannya sudah diketahui TypeScript.

```ts
const panggil = buatPanggil(import.meta.env.PUBLIC_API_URL);

const katalog = await panggil("listProducts", { query: { store: "fashion" } });
const produk = await panggil("getProduct", { params: { slug: "kaos-polos" } });

try {
  await panggil("setCartItem", { params: { variantId }, body: { qty: 12 } });
} catch (e) {
  if (e instanceof GagalApi && e.code === "STOK_KURANG") tampilkanStokKurang(e.detail.stock);
  else throw e;
}
```

Untuk `createOrder`, `createExpense`, dan `adjustStock`, buat kunci dengan `crypto.randomUUID()` **sekali per aksi**. Kalau gagal karena jaringan, coba lagi dengan kunci yang sama supaya pesanan tidak ganda.

Tipe data diambil dari contract, jangan ditulis ulang:

```ts
import type { z } from "zod";
import type { Order } from "@airho/contract";
type Pesanan = z.output<typeof Order>;
```

## 5. Aturan menulis kode

- Satu folder untuk satu halaman. Pecah komponen kalau filenya mulai sulit dibaca.
- `pembeli`, `admin`, dan `owner` tidak saling mengimpor. Yang dipakai bersama masuk ke `bersama`.
- `src/pages` hanya berisi file `.astro` tipis yang memanggil halaman dari `pembeli`, `admin`, atau `owner`.
- Rupiah dan tanggal selalu lewat `bersama/format`.
- Setiap halaman punya keadaan memuat, kosong, dan gagal.
- Tombol aksi dinonaktifkan selama proses berjalan.
- Rancang untuk layar HP dulu. Admin juga bekerja dari HP.

## 6. Cara menulis prompt

Prompt yang baik menyebut lima hal: **peran, halaman, dokumen yang dibaca, batas folder, dan tanda selesai**.

Kurang baik:

> Buatkan halaman checkout.

Baik:

> Saya frontend developer. Baca AGENTS.md, apps/web/AGENTS.md, dan bagian checkout di docs/2-alur.md serta docs/3-halaman.md. Buat halaman checkout di apps/web/src/pembeli/checkout. Pakai hanya endpoint yang tertulis di sana lewat bersama/api/panggil.ts. Jangan ubah file di luar apps/web. Tulis rencana dan daftar file dulu, tunggu persetujuan saya.

Kalau AI bilang endpoint atau field yang dibutuhkan tidak ada, **jangan suruh AI mengarangnya**. Sampaikan ke backend, lalu ubah contract bersama.

## 7. Prompt siap salin

Jalankan satu per satu. Lanjut setelah yang sebelumnya selesai dan sudah dicoba.

### Persiapan

```text
Saya frontend developer Airho. Baca AGENTS.md, apps/web/AGENTS.md, apps/web/PANDUAN.md, dan apps/web/src/README.md.
Siapkan Astro di apps/web dengan TypeScript strict, React, dan Tailwind CSS. Jangan menghapus file yang sudah ada, dan jangan memakai pembuat proyek otomatis karena foldernya sudah berisi.

Langkah:
1. Buat apps/web/package.json bernama @airho/web dengan type module, dependensi @airho/contract versi 0.1.0, dan script dev, check, build.
2. Jalankan npm install di root lebih dulu supaya folder ini dikenali. Tanpa ini, langkah 3 tidak memasang apa pun dan tidak memberi error.
3. Pasang dengan -w @airho/web: astro @astrojs/react @astrojs/node react react-dom tailwindcss @tailwindcss/vite zod@4. Untuk pengembangan: @astrojs/check typescript@5 @types/react @types/react-dom.
4. Di astro.config.mjs: output server, adapter node standalone, integrasi React, plugin Tailwind lewat vite.plugins, server.port 3000, vite.ssr.noExternal berisi @airho/contract, dan security.allowedDomains berisi **.localhost, airho.my.id, dan **.airho.my.id. Tanpa allowedDomains, subdomain jalan saat dev tetapi tidak setelah build.
5. tsconfig.json memakai astro/tsconfigs/strict dengan jsx react-jsx.
6. Buat src/gaya/global.css untuk Tailwind dan variabel tema.
7. Buat .env berisi PUBLIC_API_URL=http://localhost:4010, dan .env.example dengan isi yang sama.
8. Buat src/middleware.ts yang mengarahkan subdomain ke folder rute: fashion dan skincare ke /toko/<nama>, admin ke /panel, sisanya ke halaman utama. Alamat di browser tidak berubah.

Selesai kalau npm run check dan npm run build berhasil, http://localhost:3000 menampilkan hasil listProducts dari mock, satu tombol React bisa diklik, dan http://fashion.localhost:3000 membuka toko fashion, baik saat dev maupun dari hasil build.
Tulis rencana dulu. Jangan ubah file di luar apps/web selain package-lock.json.
```

### Dasar tampilan

```text
Saya frontend developer Airho. Buat dasar tampilan di apps/web/src/bersama.
Isi format: rupiah, tanggal WIB, dan label status pesanan sesuai tabel di docs/2-alur.md.
Isi komponen: tombol, input, dialog, kartu, keadaan memuat, kosong, dan gagal.
Fashion dan skincare harus terasa sebagai dua toko berbeda, tetapi memakai komponen yang sama lewat tema Tailwind, sesuai Aturan styling di apps/web/PANDUAN.md.
Usulkan dua arah desain (warna, huruf, tata letak) dan tunggu saya memilih sebelum menulis kode.
```

### Setiap halaman

Ganti bagian dalam kurung siku.

```text
Saya frontend developer Airho. Baca AGENTS.md, apps/web/AGENTS.md, dan bagian [nama fitur] di docs/1-pembagian-tugas.md, docs/2-alur.md, dan docs/3-halaman.md.
Buat halaman [nama halaman] di apps/web/src/[pembeli|admin|owner]/[folder].
Pakai hanya endpoint yang tertulis untuk halaman itu, lewat bersama/api/panggil.ts, dan pakai ulang komponen di bersama.
Tangani keadaan memuat, kosong, gagal, dan setiap kode error milik endpoint itu.
Pakai .astro untuk bagian yang hanya dibaca dan React untuk bagian interaktif, sesuai PANDUAN.md. Buat rute tipisnya di src/pages.
Rancang untuk HP dulu.
Jangan ubah file di luar apps/web. Kalau contract kurang, berhenti dan jelaskan apa yang kurang.
Tulis rencana dan daftar file dulu, tunggu persetujuan saya.
```

Tambahan untuk halaman yang rumit:

| Halaman | Tambahkan ke prompt |
|---|---|
| Produk | Harga mengikuti jumlah semua varian produk itu. Tampilkan berapa lagi untuk mencapai harga berikutnya. Harga akhir tetap dari `getCart`. |
| Keranjang | Kelompokkan per toko, satu total, satu tombol checkout. Bisa dipakai sebelum login. |
| Checkout | Kirim total dari layar sebagai `expectedTotal`. Kalau `HARGA_BERUBAH`, muat ulang harga dan minta pembeli memeriksa lagi. |
| Detail pesanan | Tampilan berubah menurut status. Bedakan nomor pesanan dan nomor resi. Hitung mundur berhenti saat `menunggu_konfirmasi`. |
| Admin pesanan | Bisa memilih banyak pesanan lalu Cetak resi. Tampilkan hasil per pesanan, karena sebagian bisa gagal. |
| Owner keuangan | Tampilkan Fashion, Skincare, Bersama, dan Gabungan. Tidak ada tombol hapus, hanya koreksi. |

### Memeriksa sebelum PR

```text
Periksa perubahan di branch ini terhadap main. Jangan memperbaiki dulu, laporkan saja:
1. Apakah ada file di luar apps/web yang berubah, selain package-lock.json?
2. Apakah ada endpoint, field, atau status yang tidak ada di packages/contract?
3. Apakah ada harga atau total yang dihitung sendiri oleh frontend?
4. Apakah ada kode error atau keadaan memuat, kosong, dan gagal yang belum ditangani?
5. Apakah ada kunci rahasia atau alamat API yang tertulis langsung?
```

## 8. Kalau ada masalah

| Masalah | Yang dilakukan |
|---|---|
| Endpoint atau field kurang | Hubungi backend, ubah lewat branch `contract/...` |
| Mock menjawab 401 | Jalankan `document.cookie = "airho_session=mock"` di console browser |
| Paket tidak terpasang padahal tidak ada error | Jalankan `npm install` di root, lalu ulangi pemasangannya |
| Tombol React tidak bereaksi | Tambahkan `client:load` di tempat komponennya dipasang |
| Ingin mencoba error | Kirim header `Prefer: code=409, example=STOK_KURANG` ke mock |
| Pemeriksaan **Batas folder** gagal | Kembalikan file yang disebut di laporannya |
| `package-lock.json` konflik | Ambil versi `main`, lalu `npm install` |
| API asli berbeda dengan contract | Laporkan ke backend, jangan disiasati di frontend |
