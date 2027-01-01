# Halaman

Nama di kolom Endpoint merujuk ke `packages/contract/src/endpoints.ts`.

## Pembeli

| Alamat | Isi | Endpoint |
|---|---|---|
| `airho.my.id/` | Pilih toko, produk pilihan | `listProducts` |
| `fashion.airho.my.id/` | Katalog fashion | `listProducts`, `listCategories` |
| `skincare.airho.my.id/` | Katalog skincare | `listProducts`, `listCategories` |
| `<toko>.airho.my.id/produk/:slug` | Detail, varian, harga bertingkat | `getProduct`, `setCartItem` |
| `airho.my.id/keranjang` | Barang per toko, satu total | `getCart`, `setCartItem` |
| `airho.my.id/masuk` | Login Google | `getMe` |
| `airho.my.id/checkout` | Alamat, ongkir, cara bayar | `quoteCheckout`, `createOrder`, `listAddresses`, `createAddress`, `searchAreas` |
| `airho.my.id/pesanan` | Daftar pesanan | `listOrders`, `reorder` |
| `airho.my.id/pesanan/:nomor` | Bayar, struk lengkap, resi, pelacakan | `getOrder`, `createUpload`, `submitPaymentProof`, `cancelOrder`, `completeOrder` |
| `airho.my.id/akun` | Profil dan alamat | `getMe`, `updateAddress`, `deleteAddress`, `logout` |
| Jendela chat (tahap 2) | FAQ, chat, rating | `createChat`, `getChat`, `listMessages`, `sendMessage`, `requestAdmin`, `rateChat` |

## Admin toko

| Alamat | Isi | Endpoint |
|---|---|---|
| `admin.airho.my.id/pesanan` | Daftar, cetak banyak resi | `adminListOrders`, `printWaybills` |
| `admin.airho.my.id/pesanan/:nomor` | Detail, resi manual, kirim ulang, ajukan refund | `adminGetOrder`, `setManualWaybill`, `reshipOrder`, `requestRefund` |
| `admin.airho.my.id/produk` | Produk dan stok, tanpa ubah harga | `adminListProducts`, `createProduct`, `updateProduct`, `adjustStock` |
| `admin.airho.my.id/akun` | Hubungkan Telegram | `createTelegramLink` |
| `admin.airho.my.id/chat` (tahap 2) | Antrean dan chat saya | `adminListChats`, `adminListMessages`, `adminSendMessage`, `transferChat`, `closeChat`, `setPresence` |
| `admin.airho.my.id/nilai` (tahap 2) | Nilai saya | `getMyStats` |

## Owner

Owner juga bisa membuka semua halaman admin.

| Alamat | Isi | Endpoint |
|---|---|---|
| `admin.airho.my.id/owner` | Ringkasan keuangan dan yang perlu ditindak | `getFinanceSummary`, `listPendingPayments`, `listRefundRequests` |
| `admin.airho.my.id/owner/pembayaran` | Cek transfer manual; admin berizin juga bisa | `listPendingPayments`, `reviewPayment` |
| `admin.airho.my.id/owner/refund` | Setujui atau tolak | `listRefundRequests`, `reviewRefund` |
| `admin.airho.my.id/owner/keuangan` | Per toko, gabungan, uang keluar, koreksi | `getFinanceSummary`, `listLedger`, `createExpense`, `reverseEntry` |
| `admin.airho.my.id/owner/produk/:id` | Setujui, harga bertingkat, modal | `ownerGetProduct`, `setPricing`, `setProductStatus` |
| `admin.airho.my.id/owner/admin` | Kelola tim: daftarkan lewat email, nonaktifkan, beri izin. Pilihan owner hanya tampil untuk owner utama | `listStaff`, `addStaff`, `updateStaff` |
| `admin.airho.my.id/owner/nilai-admin` (tahap 2) | Nilai semua admin | `listAdminStats` |
| `admin.airho.my.id/owner/faq` (tahap 2) | Kelola FAQ | `listFaqs`, `createFaq`, `updateFaq` |
