# Database Airho

PostgreSQL. Tabel ada di schema `airho`, bukan `public`, supaya tidak terbuka lewat Data API Supabase. Jangan menambahkan `airho` ke daftar schema yang dibuka di pengaturan Supabase.

Isi `DATABASE_URL` di `.env` dengan alamat **Session pooler** dari Supabase, lalu:

| Perintah | Fungsi |
|---|---|
| `npm run db:status -w @airho/api` | Lihat migrasi yang sudah dan belum dipasang |
| `npm run db:pasang -w @airho/api` | Pasang migrasi yang belum ada |
| `npm run db:owner -w @airho/api` | Buat owner utama pertama dari `OWNER_EMAIL` |

Produk contoh ditambahkan dengan `npm run db:contoh -w @airho/api` dan dibersihkan dengan `npm run db:contoh:hapus -w @airho/api`. Bersihkan sebelum toko dibuka.

Migrasi yang sudah dijalankan di server tidak diedit. Perubahan berikutnya memakai file baru, misalnya `0002_chat.sql`.

## Gambaran

```mermaid
erDiagram
  users ||--o{ orders : memesan
  users ||--o| carts : punya
  carts ||--o{ cart_items : berisi
  categories ||--o{ products : mengelompokkan
  products ||--|{ variants : punya
  products ||--o{ price_tiers : "harga bertingkat"
  variants ||--o{ stock_movements : "riwayat stok"
  orders ||--|{ order_items : berisi
  orders ||--o{ payments : dibayar
  orders ||--o{ payment_proofs : "bukti transfer"
  orders ||--o{ shipments : dikirim
  orders ||--o{ refunds : dikembalikan
  orders ||--o{ ledger_entries : dicatat
```

## Peran

| | Owner utama | Owner | Admin |
|---|---|---|---|
| Keuangan, harga, refund | ✅ | ✅ | |
| Menambah admin dan mengatur izinnya | ✅ | ✅ | |
| Menambah, mengubah, menonaktifkan owner | ✅ | | |
| Memindahkan atau membagi status owner utama | ✅ | | |

- Staf didaftarkan dengan **email saja**. Saat ia login Google dengan email itu, `google_sub` terisi dan aksesnya langsung aktif. Hanya terima email yang `email_verified` dari Google.
- Setelah `google_sub` terisi, login dicocokkan dengan `google_sub`, bukan email.
- Owner utama pertama dibuat dari `OWNER_EMAIL` dengan `db:owner` saat server disiapkan, bukan dari halaman web.
- Menonaktifkan staf juga menghapus baris `sessions` miliknya.
- Setiap perubahan peran dan izin ditulis ke `audit_logs`.

## Yang dijaga database

- Selalu ada minimal satu owner utama yang aktif.
- Stok hanya berubah lewat `stock_movements` dan tidak bisa minus.
- Status pesanan hanya bergerak sesuai `docs/2-alur.md`.
- Satu pesanan hanya lunas sekali, dan uang masuk per toko hanya tercatat sekali.
- Resi tidak bisa ganda. Baris `shipments` dibuat sebelum memanggil Biteship.
- Catatan uang, stok, dan tindakan tidak bisa diubah atau dihapus.

## Yang harus dijaga API

- Tingkat harga pertama `min_qty` 1, dan produk baru boleh tayang setelah punya harga.
- Harga dihitung dari jumlah semua varian produk yang sama.
- Membuat pesanan, menahan stok, dan mengosongkan keranjang dalam satu transaksi.
- Urutkan `variant_id` saat menahan stok supaya dua pesanan tidak saling mengunci.
- Jumlah refund tidak melebihi yang dibayar.
- QRIS yang lunas setelah pesanan batal tidak menghidupkan pesanan, tetapi masuk daftar refund.
