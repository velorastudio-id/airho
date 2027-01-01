import { z } from "zod";

/** Rupiah selalu bilangan bulat: 458000, bukan "Rp458.000". */
export const Rupiah = z.int().min(0);
/** Waktu selalu ISO 8601 UTC. Frontend yang mengubahnya ke WIB. */
export const Waktu = z.iso.datetime();
export const Tanggal = z.iso.date();
export const Id = z.string().min(1);
export const OrderNumber = z.string().regex(/^AR-\d{6}-\d{4,}$/).meta({ example: "AR-270101-0001" });

export const Store = z.enum(["fashion", "skincare"]);
export const Role = z.enum(["pembeli", "admin", "owner"]);

export const OrderStatus = z.enum([
  "menunggu_pembayaran",
  "menunggu_konfirmasi",
  "dibayar",
  "siap_dikirim",
  "dikirim",
  "gagal_antar",
  "selesai",
  "dibatalkan",
]);

export const ErrorCode = z.enum([
  "INPUT_TIDAK_VALID",
  "BELUM_LOGIN",
  "TIDAK_BERHAK",
  "TIDAK_DITEMUKAN",
  "STOK_KURANG",
  "HARGA_BERUBAH",
  "ONGKIR_TIDAK_TERSEDIA",
  "STATUS_TIDAK_SESUAI",
  "CHAT_SUDAH_DIAMBIL",
  "EMAIL_SUDAH_TERDAFTAR",
  "OWNER_UTAMA_TERAKHIR",
  "LAYANAN_LUAR_GANGGUAN",
  "TERLALU_BANYAK_PERMINTAAN",
  "KESALAHAN_SERVER",
]);

/** Semua error memakai bentuk ini. Frontend membaca `code`, bukan `message`. */
export const ApiError = z.object({
  error: z.object({
    code: ErrorCode,
    message: z.string(),
    fields: z.record(z.string(), z.string()).optional(),
    stock: z.array(z.object({ variantId: Id, available: z.int().min(0) })).optional(),
  }),
});

export const Ok = z.object({ ok: z.literal(true) });
export const PageQuery = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export const page = <T extends z.ZodType>(item: T) =>
  z.object({ items: z.array(item), nextCursor: z.string().nullable() });
