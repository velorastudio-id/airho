import type { ApiError, ErrorCode } from "@airho/contract";
import type { z } from "zod";

type Kode = z.output<typeof ErrorCode>;
type Isi = z.output<typeof ApiError>["error"];

const STATUS = {
  INPUT_TIDAK_VALID: 400,
  BELUM_LOGIN: 401,
  TIDAK_BERHAK: 403,
  TIDAK_DITEMUKAN: 404,
  STOK_KURANG: 409,
  HARGA_BERUBAH: 409,
  STATUS_TIDAK_SESUAI: 409,
  CHAT_SUDAH_DIAMBIL: 409,
  EMAIL_SUDAH_TERDAFTAR: 409,
  OWNER_UTAMA_TERAKHIR: 409,
  ONGKIR_TIDAK_TERSEDIA: 422,
  TERLALU_BANYAK_PERMINTAAN: 429,
  KESALAHAN_SERVER: 500,
  LAYANAN_LUAR_GANGGUAN: 503,
} as const satisfies Record<Kode, number>;

/** Lempar ini dari mana saja; server mengubahnya menjadi jawaban sesuai contract. */
export class Gagal extends Error {
  readonly isi: Isi;
  constructor(code: Kode, message: string, tambahan: Pick<Isi, "fields" | "stock"> = {}) {
    super(message);
    this.isi = { code, message, ...tambahan };
  }
  get status() {
    return STATUS[this.isi.code];
  }
}
