import { z } from "zod";
import { Id, OrderNumber, OrderStatus, PageQuery, Role, Rupiah, Store, Waktu } from "./common.ts";

// Katalog
export const Category = z.object({ id: Id, store: Store, name: z.string() });
/** Harga bertingkat berlaku per produk; varian boleh dicampur. Tingkat pertama selalu minQty 1. */
export const PriceTier = z.object({ minQty: z.int().min(1), unitPrice: Rupiah });
export const Variant = z.object({
  id: Id,
  name: z.string(),
  stock: z.int().min(0),
  weightGram: z.int().min(1),
});
export const ProductCard = z.object({
  id: Id,
  slug: z.string(),
  store: Store,
  name: z.string(),
  imageUrl: z.url().nullable(),
  priceFrom: Rupiah,
  priceTo: Rupiah,
  inStock: z.boolean(),
});
export const Product = z.object({
  id: Id,
  slug: z.string(),
  store: Store,
  categoryId: Id,
  name: z.string(),
  description: z.string(),
  imageUrls: z.array(z.url()),
  priceTiers: z.array(PriceTier).min(1),
  variants: z.array(Variant).min(1),
  bpomNumber: z.string().nullable(),
});
export const ProductQuery = PageQuery.extend({
  store: Store.optional(),
  categoryId: Id.optional(),
  q: z.string().optional(),
});

// Akun dan alamat
export const Me = z.object({
  id: Id,
  name: z.string(),
  email: z.email(),
  role: Role,
  isPrimaryOwner: z.boolean(),
  canConfirmPayment: z.boolean(),
});
export const Area = z.object({ id: Id, label: z.string(), postalCode: z.string() });
export const AddressInput = z.object({
  recipient: z.string().min(1),
  phone: z.string().min(8),
  areaId: Id,
  street: z.string().min(5),
  note: z.string().optional(),
});
export const Address = AddressInput.extend({ id: Id, areaLabel: z.string(), postalCode: z.string() });

// Keranjang
export const CartItem = z.object({
  productId: Id,
  variantId: Id,
  productName: z.string(),
  variantName: z.string(),
  imageUrl: z.url().nullable(),
  qty: z.int().min(1),
  unitPrice: Rupiah,
  lineTotal: Rupiah,
  available: z.int().min(0),
});
export const Cart = z.object({
  stores: z.array(z.object({ store: Store, items: z.array(CartItem), subtotal: Rupiah })),
  subtotal: Rupiah,
});
/** qty 0 berarti hapus dari keranjang. */
export const CartItemInput = z.object({ qty: z.int().min(0) });

// Checkout
export const CheckoutItem = z.object({ variantId: Id, qty: z.int().min(1) });
export const ShippingOption = z.object({
  id: Id.meta({ example: "jnt_ez" }),
  courier: z.string(),
  service: z.string(),
  estimate: z.string(),
  price: Rupiah,
});
export const QuoteInput = z.object({ addressId: Id, items: z.array(CheckoutItem).min(1) });
export const Quote = z.object({
  stores: Cart.shape.stores,
  subtotal: Rupiah,
  weightGram: z.int().min(1),
  shippingOptions: z.array(ShippingOption),
});
export const PaymentMethod = z.enum(["qris", "transfer_manual"]);
/** expectedTotal hanya untuk mendeteksi perubahan harga. Total resmi dihitung backend. */
export const OrderInput = QuoteInput.extend({
  shippingOptionId: Id,
  paymentMethod: PaymentMethod,
  expectedTotal: Rupiah,
});

// Pesanan
export const OrderItem = z.object({
  id: Id,
  store: Store,
  variantId: Id,
  productName: z.string(),
  variantName: z.string(),
  qty: z.int().min(1),
  unitPrice: Rupiah,
  lineTotal: Rupiah,
});
export const Payment = z.object({
  method: PaymentMethod,
  expiresAt: Waktu.nullable(),
  paidAt: Waktu.nullable(),
  qrString: z.string().nullable(),
  bankAccount: z.object({ bank: z.string(), number: z.string(), holder: z.string() }).nullable(),
  rejectionReason: z.string().nullable(),
});
export const Shipment = z.object({
  courier: z.string(),
  service: z.string(),
  waybill: z.string(),
  printedAt: Waktu,
  history: z.array(z.object({ at: Waktu, description: z.string() })),
});
export const OrderSummary = z.object({
  orderNumber: OrderNumber,
  status: OrderStatus,
  createdAt: Waktu,
  itemCount: z.int().min(1),
  total: Rupiah,
});
export const Order = OrderSummary.extend({
  items: z.array(OrderItem).min(1),
  address: Address,
  subtotal: Rupiah,
  shippingCost: Rupiah,
  refundedTotal: Rupiah,
  payment: Payment,
  shipments: z.array(Shipment),
});
export const OrderQuery = PageQuery.extend({ status: OrderStatus.optional() });

// Unggah berkas
export const UploadInput = z.object({
  purpose: z.enum(["bukti_transfer", "foto_produk", "bukti_komplain"]),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  sizeBytes: z.int().min(1).max(5_000_000),
});
export const Upload = z.object({ uploadId: Id, uploadUrl: z.url() });
