// Memasang file di db/migrations secara berurutan. Setiap file hanya dijalankan sekali.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import type postgres from "postgres";
import { bacaAlamat, buatKoneksi } from "./koneksi.ts";

function berhenti(pesan: string): never {
  console.error(pesan);
  process.exit(1);
}

const url = process.env.DATABASE_URL;
if (!url) berhenti("DATABASE_URL di file .env masih kosong.");
if (/\[?YOUR-PASSWORD\]?/i.test(url)) berhenti("Ganti [YOUR-PASSWORD] di DATABASE_URL dengan kata sandi database.");

const alamat = bacaAlamat(url);
if (!alamat) berhenti("DATABASE_URL tidak valid. Salin ulang dari tombol Connect di Supabase, pilih Session pooler.");
const { host } = alamat;
const hanyaStatus = process.argv.includes("--status");
const sql = buatKoneksi(alamat, 1);

const folder = new URL("./migrations/", import.meta.url);
const berkas = readdirSync(folder)
  .filter((n) => n.endsWith(".sql"))
  .sort()
  .map((nama) => {
    const isi = readFileSync(new URL(nama, folder), "utf8");
    return { nama, isi, hash: createHash("sha256").update(isi).digest("hex") };
  });

try {
  const [{ ada }] = await sql`select to_regclass('airho_migrasi.riwayat') is not null as ada`;
  const baca = async (db: postgres.ISql) =>
    new Map((await db`select nama, hash from airho_migrasi.riwayat`).map((r) => [r.nama as string, r.hash as string]));

  if (hanyaStatus) {
    const sudah = ada ? await baca(sql) : new Map<string, string>();
    console.log(`Terhubung ke ${host}`);
    for (const b of berkas) console.log(`${sudah.has(b.nama) ? "terpasang" : "belum    "}  ${b.nama}`);
  } else {
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('airho.migrasi'))`;
      await tx`create schema if not exists airho_migrasi`;
      await tx`create table if not exists airho_migrasi.riwayat (nama text primary key, hash text not null, at timestamptz not null default now())`;
      const sudah = await baca(tx);
      for (const b of berkas) {
        const lama = sudah.get(b.nama);
        if (lama && lama !== b.hash) throw new Error(`${b.nama} berubah setelah dipasang. Kembalikan isinya dan buat file baru.`);
        if (lama) continue;
        await tx.unsafe(b.isi);
        await tx`insert into airho_migrasi.riwayat (nama, hash) values (${b.nama}, ${b.hash})`;
        console.log(`Dipasang: ${b.nama}`);
      }
    });
    const [{ n }] = await sql`select count(*)::int as n from pg_tables where schemaname = 'airho'`;
    console.log(`Selesai. Ada ${n} tabel di ${host}.`);
  }
} catch (e) {
  const { code, message } = e as { code?: string; message: string };
  const bantuan: Record<string, string> = {
    "28P01": "Kata sandi database salah.",
    ENOTFOUND: "Alamat database tidak ditemukan. Salin ulang dari tombol Connect di Supabase, pilih Session pooler.",
    EHOSTUNREACH: "Database tidak terjangkau. Pakai alamat Session pooler, bukan Direct connection.",
    CONNECT_TIMEOUT: "Database tidak menjawab. Pakai alamat Session pooler, dan pastikan proyeknya tidak dijeda.",
  };
  console.error(`Gagal, tidak ada yang diubah. ${(code && bantuan[code]) ?? message}`);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
