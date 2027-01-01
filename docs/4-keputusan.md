# Keputusan

## Sudah diputuskan

- Satu sistem, subdomain terpisah untuk fashion dan skincare, domain sementara `airho.my.id`.
- Satu keranjang, satu checkout, satu pembayaran, satu struk lengkap, satu paket, satu resi.
- Satu rekening, catatan keuangan terpisah per toko.
- Tanpa minimum pembelian.
- Nomor pesanan dibuat saat checkout. Resi dibuat saat admin mencetaknya.
- Pengiriman lewat Biteship.
- Tanpa aplikasi Play Store atau App Store. Panel dibuka sebagai website.
- Notifikasi admin dan owner lewat Telegram. Pembeli lewat website dan email.
- Chat: FAQ, lalu AI, lalu admin. Satu tim admin untuk kedua toko.
- Owner punya akses penuh. Transfer manual dan refund disetujui owner; izin konfirmasi transfer bisa diberikan ke admin tertentu.
- Frontend memakai Astro dengan React, TypeScript, dan Tailwind CSS.
- Semua login memakai Google. Admin dan owner cukup didaftarkan emailnya, lalu akses aktif saat login pertama.
- Owner utama bisa menambah, mengubah, dan menonaktifkan owner. Owner lain hanya mengelola admin. Selalu ada minimal satu owner utama.
- Database PostgreSQL di Supabase.
- Harga grosir berlaku per produk, dan varian boleh dicampur.
- Batas bayar: QRIS 1 jam, transfer manual 24 jam.
- Chat kembali ke antrean setelah 5 menit tanpa balasan pertama, atau 15 menit setelah percakapan berjalan.

## Usulan, perlu disetujui

| Usulan | Kenapa |
|---|---|
| Bukti ditolak memberi waktu baru 24 jam | Pembeli sempat mengunggah ulang |
| Pembeli hanya bisa membatalkan sendiri sebelum membayar | Setelah itu menyangkut refund |
| Pesanan selesai otomatis 3 hari setelah paket sampai | Pesanan tidak menggantung |
| Pengingat Telegram kalau 2 hari belum dikemas | Tidak ada pesanan terlupa |

## Belum diputuskan

- Payment gateway yang dipakai.
- Tingkatan harga grosir dari client.
- Siapa yang menanggung ongkir kirim ulang.
