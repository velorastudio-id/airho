# Alur

## Belanja sampai diterima

```mermaid
flowchart TD
  A[Buka toko fashion atau skincare] --> B[Keranjang gabungan]
  B --> C[Login dan pilih alamat]
  C --> D[Lihat barang, ongkir, total]
  D --> E[Buat pesanan: nomor keluar, stok ditahan]
  E --> F{Cara bayar}
  F -->|QRIS| G[Lunas otomatis]
  F -->|Transfer manual| H[Unggah bukti]
  H --> I{Owner cek mutasi}
  I -->|Terima| G
  I -->|Tolak| H
  E -->|Lewat batas waktu tanpa bukti| X[Batal, stok kembali]
  G --> J[Telegram ke admin]
  J --> K[Admin mengemas]
  K --> L[Cetak resi: resi J&T, label, daftar barang]
  L --> M[Kurir memindai: dikirim]
  M --> N[Selesai]
  M --> O[Gagal diantar]
  O -->|Kirim ulang| K
  O -->|Refund| P[Pengajuan ke owner]
```

## Status pesanan

| Status | Yang dilihat pembeli | Berubah karena |
|---|---|---|
| `menunggu_pembayaran` | Menunggu pembayaran | Pesanan dibuat, atau bukti ditolak |
| `menunggu_konfirmasi` | Pembayaran sedang dicek | Bukti transfer diunggah |
| `dibayar` | Menunggu dikemas penjual | Gateway atau owner menyatakan lunas, atau kirim ulang |
| `siap_dikirim` | Menunggu diserahkan ke kurir | Admin mencetak resi |
| `dikirim` | Dalam pengiriman | Kurir memindai paket |
| `gagal_antar` | Paket gagal diantar | Laporan dari kurir |
| `selesai` | Selesai | Pembeli konfirmasi, atau otomatis setelah paket sampai |
| `dibatalkan` | Dibatalkan | Lewat batas waktu, dibatalkan sebelum bayar, atau refund penuh sebelum dikirim |

Hanya backend yang mengubah status. Batas waktu bayar berhenti selama `menunggu_konfirmasi`.

## Refund

Admin mengajukan → owner menyetujui atau menolak → owner mengirim uang → catatan toko asal barang dikoreksi. Barang lain dalam pesanan tetap dikirim.

## Keuangan

Satu pembayaran masuk ke satu rekening, lalu dicatat terpisah:

- Barang dicatat ke toko asalnya.
- Ongkir dibagi menurut berat.
- Biaya pembayaran dibagi menurut nilai belanja.
- Sisa pembulatan masuk ke toko dengan nilai belanja terbesar.
- Pengeluaran wajib berlabel Fashion, Skincare, atau Bersama.

## Chat (tahap 2)

```mermaid
flowchart LR
  A[Pembeli bertanya] --> B{FAQ tahu?}
  B -->|Ya| Z[Terjawab]
  B -->|Tidak| C{AI tahu?}
  C -->|Ya| Z
  C -->|Tidak| D[Antrean admin]
  A -->|Tombol Chat admin| D
  D --> E[Telegram ke admin online]
  E --> F[Admin pertama yang membalas menangani]
  F -->|Terlalu lama tidak dibalas| D
  F --> G[Selesai, rating, nilai admin]
```

AI baru ada di tahap 3. Sebelum itu, pertanyaan yang tidak dijawab FAQ langsung masuk ke antrean.
