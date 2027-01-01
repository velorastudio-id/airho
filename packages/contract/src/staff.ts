import { z } from "zod";
import { Id, OrderNumber, PageQuery, Rupiah, Store, Tanggal, Waktu } from "./common.ts";
import { Order, OrderSummary, PriceTier, Product } from "./shop.ts";

// Admin: pesanan dan pengiriman
export const AdminOrderSummary = OrderSummary.extend({ buyerName: z.string(), courier: z.string() });
export const AdminOrder = Order.extend({
  buyer: z.object({ id: Id, name: z.string(), email: z.email() }),
});
export const OrderNumbersInput = z.object({ orderNumbers: z.array(OrderNumber).min(1).max(50) });
/** Aman dipanggil ulang: pesanan yang sudah punya resi mengembalikan resi yang sama. */
export const PrintResult = z.object({
  results: z.array(
    z.object({
      orderNumber: OrderNumber,
      waybill: z.string().nullable(),
      error: z.string().nullable(),
    }),
  ),
  pdfUrl: z.url().nullable(),
});
export const ManualWaybillInput = z.object({ courier: z.string(), service: z.string(), waybill: z.string().min(5) });
export const ReshipInput = z.object({ shippingOptionId: Id, note: z.string() });

// Admin: pembayaran manual
export const PendingPayment = z.object({
  orderNumber: OrderNumber,
  buyerName: z.string(),
  total: Rupiah,
  proofUrl: z.url(),
  uploadedAt: Waktu,
});
export const PaymentReviewInput = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("terima") }),
  z.object({ decision: z.literal("tolak"), reason: z.string().min(1) }),
]);

// Refund
export const RefundRequestInput = z.object({
  items: z.array(z.object({ orderItemId: Id, qty: z.int().min(1) })).min(1),
  includeShipping: z.boolean(),
  reason: z.string().min(1),
  uploadIds: z.array(Id).default([]),
});
export const RefundStatus = z.enum(["menunggu", "disetujui", "ditolak"]);
export const RefundRequest = z.object({
  id: Id,
  orderNumber: OrderNumber,
  amount: Rupiah,
  reason: z.string(),
  status: RefundStatus,
  requestedBy: z.string(),
  createdAt: Waktu,
});
export const ReviewInput = z.object({ decision: z.enum(["setuju", "tolak"]), note: z.string().optional() });

// Produk
export const ProductStatus = z.enum(["menunggu_persetujuan", "tayang", "nonaktif"]);
export const ProductInput = z.object({
  store: Store,
  categoryId: Id,
  name: z.string().min(1),
  description: z.string(),
  imageUploadIds: z.array(Id),
  bpomNumber: z.string().nullable(),
  variants: z
    .array(z.object({ id: Id.optional(), name: z.string().min(1), weightGram: z.int().min(1) }))
    .min(1),
});
/** Admin tidak melihat harga modal. Harga kosong sampai owner mengisinya. */
export const AdminProduct = Product.extend({
  priceTiers: z.array(PriceTier),
  status: ProductStatus,
});
export const OwnerProduct = AdminProduct.extend({ costPrice: Rupiah.nullable() });
export const StockInput = z.object({
  delta: z.int().refine((n) => n !== 0),
  reason: z.string().min(1),
});
export const StockResult = z.object({ variantId: Id, stock: z.int().min(0) });
export const PricingInput = z.object({ priceTiers: z.array(PriceTier).min(1), costPrice: Rupiah });
export const ProductStatusInput = z.object({ status: z.enum(["tayang", "nonaktif"]) });

// Owner: keuangan
export const LedgerStore = z.enum(["fashion", "skincare", "bersama"]);
export const LedgerEntry = z.object({
  id: Id,
  at: Waktu,
  direction: z.enum(["masuk", "keluar"]),
  store: LedgerStore,
  category: z.enum(["penjualan", "ongkir", "biaya_pembayaran", "refund", "modal", "gaji", "lainnya", "koreksi"]),
  amount: Rupiah,
  note: z.string(),
  orderNumber: OrderNumber.nullable(),
  recordedBy: z.string(),
});
export const ExpenseInput = z.object({
  store: LedgerStore,
  category: z.enum(["modal", "ongkir", "gaji", "lainnya"]),
  amount: Rupiah.min(1),
  note: z.string().min(1),
});
export const ReversalInput = z.object({ reason: z.string().min(1) });
export const PeriodQuery = z.object({ from: Tanggal, to: Tanggal });
export const LedgerQuery = PageQuery.extend(PeriodQuery.shape).extend({ store: LedgerStore.optional() });
const Totals = z.object({ income: Rupiah, expense: Rupiah, net: z.int() });
export const FinanceSummary = z.object({
  fashion: Totals,
  skincare: Totals,
  bersama: Totals,
  gabungan: Totals,
});

// Owner: tim (admin dan owner)
export const StaffRole = z.enum(["admin", "owner"]);
/** joined false berarti sudah didaftarkan tetapi belum pernah login. */
export const StaffAccount = z.object({
  id: Id,
  name: z.string(),
  email: z.email(),
  role: StaffRole,
  isPrimaryOwner: z.boolean(),
  active: z.boolean(),
  joined: z.boolean(),
  canConfirmPayment: z.boolean(),
  telegramLinked: z.boolean(),
});
/** Cukup nama dan email. Akses aktif saat orangnya login Google dengan email ini. */
export const StaffInput = z.object({ name: z.string().min(1), email: z.email(), role: StaffRole });
/** role, isPrimaryOwner, dan semua perubahan pada akun owner hanya boleh dilakukan owner utama. */
export const StaffPatch = z
  .object({ role: StaffRole, isPrimaryOwner: z.boolean(), active: z.boolean(), canConfirmPayment: z.boolean() })
  .partial();
export const TelegramLink = z.object({ url: z.url(), expiresAt: Waktu });
