# Pembagian tugas

## Pemilik

| Bagian | Backend (full stack) | Frontend |
|---|---|---|
| Database, API, login, hak akses | ✅ | |
| Harga, stok, ongkir, total, keuangan | ✅ | |
| Payment gateway, Biteship, Telegram, email, AI | ✅ | |
| PDF label dan daftar barang | ✅ | |
| Server, domain, rilis | ✅ | |
| Halaman pembeli, admin, dan owner | | ✅ |
| Tampilan HP, memuat, kosong, dan error | | ✅ |
| Contract dan docs | Disetujui berdua | Disetujui berdua |

## Tahap 1: bisa jualan

Kerjakan per fitur, dari atas ke bawah. Kolom terakhir adalah tanda fitur selesai.

| # | Fitur | Backend | Frontend | Selesai kalau |
|---|---|---|---|---|
| 1 | Katalog | Produk, kategori, harga bertingkat | Halaman depan, dua toko, detail produk | Produk tampil di toko yang benar |
| 2 | Login dan alamat | Google, sesi, area Biteship | Masuk, akun, alamat | Login berlaku di semua subdomain |
| 3 | Keranjang | Keranjang tamu dan akun | Keranjang per toko | Barang dua toko tampil bersama dan tetap ada setelah login |
| 4 | Checkout | Hitung ongkir, tahan stok, nomor pesanan | Checkout | Dua pembeli tidak bisa membeli stok terakhir yang sama |
| 5 | Pembayaran | QRIS, bukti transfer, batas waktu | Halaman bayar, cek transfer | Notifikasi ganda tidak mencatat uang dua kali |
| 6 | Pesanan dan resi | Biteship, label, pelacakan | Pesanan pembeli dan admin | Cetak ulang memakai resi yang sama |
| 7 | Produk dan stok | Persetujuan, harga, riwayat stok | Panel produk | Admin tidak bisa melihat harga modal |
| 8 | Refund dan keuangan | Pembagian per toko, koreksi | Panel keuangan dan refund | Jumlah Fashion, Skincare, dan Bersama sama dengan Gabungan |
| 9 | Notifikasi | Telegram dan email | Hubungkan Telegram | Pesan tidak memuat data pribadi |

## Tahap 2: bisa melayani

Chat, FAQ, antrean admin, rating, dan nilai admin. Endpoint-nya sudah ada sebagai draf dan harus disepakati ulang sebelum dikerjakan.

## Tahap 3

AI chat, laporan lanjutan, dan promo.

## Di luar cakupan

Aplikasi Play Store atau App Store, WhatsApp, komisi admin, dan gudang lebih dari satu.

## Cara mengerjakan satu fitur

1. Berdua membaca endpoint fitur itu dan menyepakati contract.
2. Frontend memakai mock, backend membuat API asli secara bersamaan.
3. Frontend mengganti alamat mock ke API asli.
4. Uji bersama memakai kolom "Selesai kalau", lalu gabungkan.
