# Backend Airho

Ikuti juga `AGENTS.md` di root. Hanya ubah folder ini.

- Validasi input dan bentuk respons memakai schema dari `@airho/contract`.
- Pasang endpoint lewat `pasang()` di `src/bersama/rute.ts`. Input diperiksa dan jawaban disaring otomatis sesuai contract.
- `pasang()` juga memeriksa login dan peran dari `access`. Kepemilikan data, misalnya pesanan milik siapa, diperiksa di endpoint lewat `akun`.
- Error dilempar dengan `Gagal` dari `src/bersama/error.ts`.
- Setiap fitur punya pengujian di `test/`, memakai database sementara dari `db/lokal.ts`, bukan Supabase.
- Setelah endpoint jadi, tambahkan ke daftar di `README.md` root.
- Setiap endpoint memeriksa `access` dan kepemilikan data di server.
- Pemotongan stok, pembuatan pesanan, dan catatan keuangan terkait berada dalam satu transaksi database.
- `createOrder`, `adjustStock`, dan `createExpense` menyimpan `Idempotency-Key` supaya percobaan ulang tidak menggandakan data.
- `printWaybills` mengunci pesanan sebelum memanggil Biteship dan mengembalikan resi lama kalau sudah ada.
- Webhook memeriksa tanda tangan atau kunci rahasia dan aman diterima berulang kali.
- Status lunas QRIS hanya berasal dari payment gateway, bukan dari frontend.

Susunan folder:

```text
src/
├── modul/        katalog, keranjang, pesanan, pembayaran, pengiriman, keuangan, admin, chat
├── integrasi/    payment gateway, Biteship, Telegram, email, AI
├── jadwal/       pembatalan otomatis, pelacakan, pengingat kemas
└── bersama/      database, login, hak akses, error
```

Rute yang tidak ada di contract karena tidak dipanggil lewat `fetch` oleh frontend:

- `GET /v1/auth/google?returnTo=...`: frontend membukanya sebagai link biasa. `returnTo` hanya boleh domain Airho. Kalau gagal, pengguna kembali ke halaman itu dengan `?login=dibatalkan`, `?login=gagal`, atau `?login=nonaktif`.
- `GET /v1/auth/google/callback`
- `POST /v1/webhooks/payment`, `/v1/webhooks/biteship`, `/v1/webhooks/telegram`
