import { z } from "zod";
import * as c from "./common.ts";
import * as s from "./shop.ts";
import * as t from "./staff.ts";
import * as h from "./chat.ts";

/** owner selalu boleh memakai endpoint admin. Pembeli hanya boleh melihat datanya sendiri. */
export type Access = "publik" | "pembeli" | "admin" | "izin_konfirmasi" | "owner";
export type Endpoint = {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  access: Access;
  stage: 1 | 2;
  summary: string;
  query?: z.ZodObject;
  body?: z.ZodType;
  response: z.ZodType;
  status?: 200 | 201;
  errors?: z.infer<typeof c.ErrorCode>[];
  idempotencyKey?: true;
};

const list = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item) });

export const endpoints = {
  // Publik
  listCategories: { method: "GET", path: "/v1/categories", access: "publik", stage: 1, summary: "Daftar kategori", query: z.object({ store: c.Store.optional() }), response: list(s.Category) },
  listProducts: { method: "GET", path: "/v1/products", access: "publik", stage: 1, summary: "Katalog dan pencarian", query: s.ProductQuery, response: c.page(s.ProductCard) },
  getProduct: { method: "GET", path: "/v1/products/{slug}", access: "publik", stage: 1, summary: "Detail produk", response: s.Product, errors: ["TIDAK_DITEMUKAN"] },
  getCart: { method: "GET", path: "/v1/cart", access: "publik", stage: 1, summary: "Isi keranjang, termasuk sebelum login", response: s.Cart },
  setCartItem: { method: "PUT", path: "/v1/cart/items/{variantId}", access: "publik", stage: 1, summary: "Atur jumlah barang di keranjang", body: s.CartItemInput, response: s.Cart, errors: ["TIDAK_DITEMUKAN", "STOK_KURANG"] },

  // Akun
  getMe: { method: "GET", path: "/v1/me", access: "pembeli", stage: 1, summary: "Akun yang sedang login, semua peran", response: s.Me },
  logout: { method: "POST", path: "/v1/auth/logout", access: "pembeli", stage: 1, summary: "Keluar, semua peran", response: c.Ok },
  searchAreas: { method: "GET", path: "/v1/areas", access: "pembeli", stage: 1, summary: "Cari kecamatan atau kode pos", query: z.object({ q: z.string().min(3) }), response: list(s.Area), errors: ["LAYANAN_LUAR_GANGGUAN"] },
  listAddresses: { method: "GET", path: "/v1/addresses", access: "pembeli", stage: 1, summary: "Alamat tersimpan", response: list(s.Address) },
  createAddress: { method: "POST", path: "/v1/addresses", access: "pembeli", stage: 1, summary: "Tambah alamat", body: s.AddressInput, response: s.Address, status: 201 },
  updateAddress: { method: "PUT", path: "/v1/addresses/{addressId}", access: "pembeli", stage: 1, summary: "Ubah alamat", body: s.AddressInput, response: s.Address, errors: ["TIDAK_DITEMUKAN"] },
  deleteAddress: { method: "DELETE", path: "/v1/addresses/{addressId}", access: "pembeli", stage: 1, summary: "Hapus alamat", response: c.Ok, errors: ["TIDAK_DITEMUKAN"] },
  createUpload: { method: "POST", path: "/v1/uploads", access: "pembeli", stage: 1, summary: "Minta alamat unggah gambar, semua peran", body: s.UploadInput, response: s.Upload, status: 201 },

  // Checkout dan pesanan pembeli
  quoteCheckout: { method: "POST", path: "/v1/checkout/quote", access: "pembeli", stage: 1, summary: "Hitung harga dan pilihan ongkir", body: s.QuoteInput, response: s.Quote, errors: ["STOK_KURANG", "ONGKIR_TIDAK_TERSEDIA", "LAYANAN_LUAR_GANGGUAN"] },
  createOrder: { method: "POST", path: "/v1/orders", access: "pembeli", stage: 1, summary: "Buat pesanan dan tahan stok", body: s.OrderInput, response: s.Order, status: 201, errors: ["STOK_KURANG", "HARGA_BERUBAH", "ONGKIR_TIDAK_TERSEDIA", "LAYANAN_LUAR_GANGGUAN"], idempotencyKey: true },
  listOrders: { method: "GET", path: "/v1/orders", access: "pembeli", stage: 1, summary: "Pesanan saya", query: s.OrderQuery, response: c.page(s.OrderSummary) },
  getOrder: { method: "GET", path: "/v1/orders/{orderNumber}", access: "pembeli", stage: 1, summary: "Detail pesanan, struk, dan resi", response: s.Order, errors: ["TIDAK_DITEMUKAN"] },
  submitPaymentProof: { method: "POST", path: "/v1/orders/{orderNumber}/payment-proof", access: "pembeli", stage: 1, summary: "Kirim bukti transfer", body: z.object({ uploadId: c.Id }), response: s.Order, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  cancelOrder: { method: "POST", path: "/v1/orders/{orderNumber}/cancel", access: "pembeli", stage: 1, summary: "Batalkan pesanan yang belum dibayar", response: s.Order, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  completeOrder: { method: "POST", path: "/v1/orders/{orderNumber}/complete", access: "pembeli", stage: 1, summary: "Konfirmasi barang diterima", response: s.Order, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  reorder: { method: "POST", path: "/v1/orders/{orderNumber}/reorder", access: "pembeli", stage: 1, summary: "Pesan lagi: isi keranjang dari pesanan lama", response: s.Cart, errors: ["TIDAK_DITEMUKAN"] },

  // Admin toko
  adminListOrders: { method: "GET", path: "/v1/admin/orders", access: "admin", stage: 1, summary: "Daftar pesanan", query: s.OrderQuery.extend({ q: z.string().optional() }), response: c.page(t.AdminOrderSummary) },
  adminGetOrder: { method: "GET", path: "/v1/admin/orders/{orderNumber}", access: "admin", stage: 1, summary: "Detail pesanan", response: t.AdminOrder, errors: ["TIDAK_DITEMUKAN"] },
  printWaybills: { method: "POST", path: "/v1/admin/waybills/print", access: "admin", stage: 1, summary: "Cetak resi atau cetak ulang, beserta daftar barang", body: t.OrderNumbersInput, response: t.PrintResult, errors: ["LAYANAN_LUAR_GANGGUAN"] },
  setManualWaybill: { method: "PUT", path: "/v1/admin/orders/{orderNumber}/waybill", access: "admin", stage: 1, summary: "Isi resi manual saat Biteship bermasalah", body: t.ManualWaybillInput, response: t.AdminOrder, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  reshipOrder: { method: "POST", path: "/v1/admin/orders/{orderNumber}/reship", access: "admin", stage: 1, summary: "Siapkan kirim ulang paket yang gagal diantar", body: t.ReshipInput, response: t.AdminOrder, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  requestRefund: { method: "POST", path: "/v1/admin/orders/{orderNumber}/refund-requests", access: "admin", stage: 1, summary: "Ajukan refund ke owner", body: t.RefundRequestInput, response: t.RefundRequest, status: 201, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  adminListProducts: { method: "GET", path: "/v1/admin/products", access: "admin", stage: 1, summary: "Daftar produk semua status", query: s.ProductQuery.extend({ status: t.ProductStatus.optional() }), response: c.page(t.AdminProduct) },
  createProduct: { method: "POST", path: "/v1/admin/products", access: "admin", stage: 1, summary: "Tambah produk tanpa harga, menunggu owner", body: t.ProductInput, response: t.AdminProduct, status: 201 },
  updateProduct: { method: "PUT", path: "/v1/admin/products/{productId}", access: "admin", stage: 1, summary: "Ubah isi produk, bukan harga", body: t.ProductInput, response: t.AdminProduct, errors: ["TIDAK_DITEMUKAN"] },
  adjustStock: { method: "POST", path: "/v1/admin/variants/{variantId}/stock", access: "admin", stage: 1, summary: "Tambah atau kurangi stok dengan alasan", body: t.StockInput, response: t.StockResult, errors: ["TIDAK_DITEMUKAN", "STOK_KURANG"], idempotencyKey: true },
  createTelegramLink: { method: "POST", path: "/v1/admin/telegram-link", access: "admin", stage: 1, summary: "Hubungkan akun ke bot Telegram", response: t.TelegramLink, status: 201 },
  listPendingPayments: { method: "GET", path: "/v1/admin/pending-payments", access: "izin_konfirmasi", stage: 1, summary: "Transfer manual yang perlu dicek", response: list(t.PendingPayment) },
  reviewPayment: { method: "POST", path: "/v1/admin/orders/{orderNumber}/payment-review", access: "izin_konfirmasi", stage: 1, summary: "Terima atau tolak transfer manual", body: t.PaymentReviewInput, response: t.AdminOrder, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },

  // Owner
  ownerGetProduct: { method: "GET", path: "/v1/owner/products/{productId}", access: "owner", stage: 1, summary: "Detail produk dengan harga modal", response: t.OwnerProduct, errors: ["TIDAK_DITEMUKAN"] },
  setPricing: { method: "PUT", path: "/v1/owner/products/{productId}/pricing", access: "owner", stage: 1, summary: "Atur harga bertingkat dan harga modal", body: t.PricingInput, response: t.OwnerProduct, errors: ["TIDAK_DITEMUKAN"] },
  setProductStatus: { method: "PUT", path: "/v1/owner/products/{productId}/status", access: "owner", stage: 1, summary: "Tayangkan atau nonaktifkan produk", body: t.ProductStatusInput, response: t.OwnerProduct, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  listRefundRequests: { method: "GET", path: "/v1/owner/refund-requests", access: "owner", stage: 1, summary: "Daftar pengajuan refund", query: c.PageQuery.extend({ status: t.RefundStatus.optional() }), response: c.page(t.RefundRequest) },
  reviewRefund: { method: "POST", path: "/v1/owner/refund-requests/{refundId}/review", access: "owner", stage: 1, summary: "Setujui atau tolak refund", body: t.ReviewInput, response: t.RefundRequest, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  getFinanceSummary: { method: "GET", path: "/v1/owner/finance/summary", access: "owner", stage: 1, summary: "Ringkasan per toko dan gabungan", query: t.PeriodQuery, response: t.FinanceSummary },
  listLedger: { method: "GET", path: "/v1/owner/finance/entries", access: "owner", stage: 1, summary: "Catatan uang masuk dan keluar", query: t.LedgerQuery, response: c.page(t.LedgerEntry) },
  createExpense: { method: "POST", path: "/v1/owner/finance/expenses", access: "owner", stage: 1, summary: "Catat uang keluar", body: t.ExpenseInput, response: t.LedgerEntry, status: 201, idempotencyKey: true },
  reverseEntry: { method: "POST", path: "/v1/owner/finance/entries/{entryId}/reverse", access: "owner", stage: 1, summary: "Koreksi catatan dengan catatan pembalik", body: t.ReversalInput, response: t.LedgerEntry, status: 201, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  listStaff: { method: "GET", path: "/v1/owner/staff", access: "owner", stage: 1, summary: "Daftar admin dan owner", response: list(t.StaffAccount) },
  addStaff: { method: "POST", path: "/v1/owner/staff", access: "owner", stage: 1, summary: "Daftarkan admin lewat email; role owner hanya untuk owner utama", body: t.StaffInput, response: t.StaffAccount, status: 201, errors: ["EMAIL_SUDAH_TERDAFTAR"] },
  updateStaff: { method: "PATCH", path: "/v1/owner/staff/{staffId}", access: "owner", stage: 1, summary: "Ubah akses staf; akun owner hanya oleh owner utama", body: t.StaffPatch, response: t.StaffAccount, errors: ["TIDAK_DITEMUKAN", "OWNER_UTAMA_TERAKHIR"] },

  // Tahap 2, draf
  createChat: { method: "POST", path: "/v1/chats", access: "pembeli", stage: 2, summary: "Mulai chat", body: h.ChatInput, response: h.Chat, status: 201 },
  getChat: { method: "GET", path: "/v1/chats/{chatId}", access: "pembeli", stage: 2, summary: "Status chat", response: h.Chat, errors: ["TIDAK_DITEMUKAN"] },
  listMessages: { method: "GET", path: "/v1/chats/{chatId}/messages", access: "pembeli", stage: 2, summary: "Pesan baru dalam chat", query: h.MessagesQuery, response: list(h.ChatMessage), errors: ["TIDAK_DITEMUKAN"] },
  sendMessage: { method: "POST", path: "/v1/chats/{chatId}/messages", access: "pembeli", stage: 2, summary: "Kirim pesan pembeli", body: h.MessageInput, response: h.ChatMessage, status: 201, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  requestAdmin: { method: "POST", path: "/v1/chats/{chatId}/request-admin", access: "pembeli", stage: 2, summary: "Minta admin", response: h.Chat, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  rateChat: { method: "POST", path: "/v1/chats/{chatId}/rating", access: "pembeli", stage: 2, summary: "Nilai pelayanan admin", body: h.RatingInput, response: c.Ok, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  adminListChats: { method: "GET", path: "/v1/admin/chats", access: "admin", stage: 2, summary: "Antrean dan chat milik admin", query: h.AdminChatQuery, response: c.page(h.AdminChat) },
  adminListMessages: { method: "GET", path: "/v1/admin/chats/{chatId}/messages", access: "admin", stage: 2, summary: "Riwayat chat", query: h.MessagesQuery, response: list(h.ChatMessage), errors: ["TIDAK_DITEMUKAN"] },
  adminSendMessage: { method: "POST", path: "/v1/admin/chats/{chatId}/messages", access: "admin", stage: 2, summary: "Balas chat; balasan pertama mengambil chat", body: h.MessageInput, response: h.ChatMessage, status: 201, errors: ["TIDAK_DITEMUKAN", "CHAT_SUDAH_DIAMBIL"] },
  transferChat: { method: "POST", path: "/v1/admin/chats/{chatId}/transfer", access: "admin", stage: 2, summary: "Oper chat; adminId null mengembalikan ke antrean", body: h.TransferInput, response: h.AdminChat, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  closeChat: { method: "POST", path: "/v1/admin/chats/{chatId}/close", access: "admin", stage: 2, summary: "Tutup chat", response: h.AdminChat, errors: ["TIDAK_DITEMUKAN", "STATUS_TIDAK_SESUAI"] },
  setPresence: { method: "PUT", path: "/v1/admin/presence", access: "admin", stage: 2, summary: "Atur status online", body: h.PresenceInput, response: h.PresenceInput },
  getMyStats: { method: "GET", path: "/v1/admin/my-stats", access: "admin", stage: 2, summary: "Nilai saya", query: t.PeriodQuery, response: h.AdminStats },
  listAdminStats: { method: "GET", path: "/v1/owner/admin-stats", access: "owner", stage: 2, summary: "Nilai semua admin", query: t.PeriodQuery, response: list(h.AdminStats) },
  listFaqs: { method: "GET", path: "/v1/owner/faqs", access: "owner", stage: 2, summary: "Daftar FAQ", response: list(h.Faq) },
  createFaq: { method: "POST", path: "/v1/owner/faqs", access: "owner", stage: 2, summary: "Tambah FAQ", body: h.FaqInput, response: h.Faq, status: 201 },
  updateFaq: { method: "PUT", path: "/v1/owner/faqs/{faqId}", access: "owner", stage: 2, summary: "Ubah atau nonaktifkan FAQ", body: h.FaqInput, response: h.Faq, errors: ["TIDAK_DITEMUKAN"] },
} satisfies Record<string, Endpoint>;

export type EndpointId = keyof typeof endpoints;
