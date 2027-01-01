// Produk contoh untuk pengembangan. Semua slug diawali "contoh-" supaya mudah dibersihkan.
import { pathToFileURL } from "node:url";
import type postgres from "postgres";
import { bacaAlamat, buatKoneksi } from "./koneksi.ts";

const EMAIL = "contoh@airho.invalid";
type Contoh = {
  toko: "fashion" | "skincare"; kategori: string; nama: string; isi: string;
  harga: [minQty: number, harga: number][]; modal: number;
  varian: [nama: string, gram: number, stok: number][]; status?: "menunggu_persetujuan";
};

const PRODUK: Contoh[] = [
  { toko: "fashion", kategori: "Atasan", nama: "Kaos Polos Katun", isi: "Kaos katun lengan pendek, jahitan rapi, cocok untuk sablon.", harga: [[1, 45000], [12, 38000], [48, 35000]], modal: 27000, varian: [["Hitam M", 180, 60], ["Hitam L", 200, 48], ["Putih M", 180, 36], ["Putih L", 200, 0]] },
  { toko: "fashion", kategori: "Atasan", nama: "Kemeja Linen Lengan Panjang", isi: "Kemeja linen ringan dengan kancing depan.", harga: [[1, 125000], [6, 110000], [24, 98000]], modal: 76000, varian: [["Krem M", 260, 20], ["Krem L", 280, 18], ["Navy L", 280, 12]] },
  { toko: "fashion", kategori: "Bawahan", nama: "Celana Kulot", isi: "Kulot pinggang karet, jatuh dan tidak menerawang.", harga: [[1, 89000], [12, 75000]], modal: 55000, varian: [["Hitam", 320, 40], ["Mocca", 320, 25]] },
  { toko: "fashion", kategori: "Hijab", nama: "Hijab Segi Empat Voal", isi: "Voal ukuran 110 x 110 cm, mudah dibentuk.", harga: [[1, 35000], [20, 27000], [100, 23000]], modal: 16000, varian: [["Dusty Pink", 90, 150], ["Sage", 90, 120], ["Abu", 90, 90]] },
  { toko: "fashion", kategori: "Atasan", nama: "Jaket Parasut", isi: "Jaket ringan tahan angin.", harga: [[1, 165000]], modal: 110000, varian: [["Hitam L", 450, 0]] },
  { toko: "skincare", kategori: "Serum", nama: "Serum Niacinamide 20 ml", isi: "Produk contoh. Komposisi dan cara pakai diisi saat produk asli dimasukkan.", harga: [[1, 69000], [12, 58000], [48, 52000]], modal: 38000, varian: [["20 ml", 80, 100]] },
  { toko: "skincare", kategori: "Pelembap", nama: "Pelembap Gel", isi: "Produk contoh. Komposisi dan cara pakai diisi saat produk asli dimasukkan.", harga: [[1, 55000], [12, 47000]], modal: 31000, varian: [["30 g", 90, 80], ["50 g", 130, 45]] },
  { toko: "skincare", kategori: "Pembersih", nama: "Sabun Muka Lembut", isi: "Produk contoh. Komposisi dan cara pakai diisi saat produk asli dimasukkan.", harga: [[1, 42000], [24, 34000]], modal: 22000, varian: [["100 ml", 140, 70]] },
  { toko: "skincare", kategori: "Serum", nama: "Serum Belum Disetujui", isi: "Tidak boleh tampil di toko.", harga: [[1, 80000]], modal: 50000, varian: [["20 ml", 80, 10]], status: "menunggu_persetujuan" },
];

export async function isiContoh(sql: postgres.Sql) {
  return sql.begin(async (tx) => {
    await tx`insert into airho.users (email, name, role, active) values (${EMAIL}, 'Data contoh', 'admin', false) on conflict (email) do nothing`;
    const [{ id: staf }] = await tx`select id from airho.users where email = ${EMAIL}`;
    let jumlah = 0;
    for (const [i, c] of PRODUK.entries()) {
      const slug = `contoh-${c.nama.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
      await tx`insert into airho.categories (store, name) values (${c.toko}, ${c.kategori}) on conflict (store, name) do nothing`;
      const [p] = await tx`
        insert into airho.products (slug, store, category_id, name, description, status, cost_price, created_by, created_at)
        select ${slug}, ${c.toko}, id, ${c.nama}, ${c.isi}, ${c.status ?? "tayang"}, ${c.modal}, ${staf}, now() - make_interval(mins => ${i})
        from airho.categories where store = ${c.toko} and name = ${c.kategori}
        on conflict (slug) do nothing returning id`;
      if (!p) continue;
      jumlah++;
      for (const [min, harga] of c.harga) await tx`insert into airho.price_tiers values (${p.id}, ${min}, ${harga})`;
      for (const [nama, gram, stok] of c.varian) {
        const [v] = await tx`insert into airho.variants (product_id, name, weight_gram) values (${p.id}, ${nama}, ${gram}) returning id`;
        if (stok) await tx`insert into airho.stock_movements (variant_id, delta, reason, note, user_id) values (${v!.id}, ${stok}, 'penyesuaian', 'Stok contoh', ${staf})`;
      }
    }
    return jumlah;
  });
}

export async function hapusContoh(sql: postgres.Sql) {
  return sql.begin(async (tx) => {
    const ids = (await tx`select id from airho.products where slug like 'contoh-%'`).map((r) => r.id as string);
    const [{ n }] = await tx`select count(*)::int as n from airho.order_items where product_id = any(${ids}::uuid[])`;
    if (n) throw new Error("Ada pesanan yang memakai produk contoh. Nonaktifkan produknya, jangan dihapus.");
    const varian = tx`select id from airho.variants where product_id = any(${ids}::uuid[])`;
    // Riwayat stok terkunci. Kuncinya dibuka hanya di dalam transaksi ini, khusus produk contoh.
    await tx`alter table airho.stock_movements disable trigger tetap`;
    await tx`delete from airho.stock_movements where variant_id in (${varian})`;
    await tx`alter table airho.stock_movements enable trigger tetap`;
    await tx`delete from airho.cart_items where variant_id in (${varian})`;
    await tx`delete from airho.variants where product_id = any(${ids}::uuid[])`;
    await tx`delete from airho.products where id = any(${ids}::uuid[])`;
    await tx`delete from airho.users u where email = ${EMAIL} and not exists (select 1 from airho.stock_movements where user_id = u.id)`;
    return ids.length;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const alamat = bacaAlamat(process.env.DATABASE_URL ?? "");
  if (!alamat) throw new Error("DATABASE_URL di .env kosong atau tidak valid.");
  const sql = buatKoneksi(alamat, 1);
  try {
    if (process.argv.includes("--hapus")) console.log(`Dihapus: ${await hapusContoh(sql)} produk contoh.`);
    else console.log(`Ditambahkan: ${await isiContoh(sql)} produk contoh.`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}
