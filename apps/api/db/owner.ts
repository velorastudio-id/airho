// Membuat owner utama pertama dari OWNER_EMAIL di .env. Setelah ada, pengelolaannya lewat panel owner.
import { pathToFileURL } from "node:url";
import type postgres from "postgres";
import { z } from "zod";
import { bacaAlamat, buatKoneksi } from "./koneksi.ts";

/** false berarti owner utama sudah ada dan tidak ada yang diubah. */
export async function buatOwnerUtama(sql: postgres.Sql, email: string) {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('airho.owner_utama'))`;
    if ((await tx`select 1 from airho.users where is_primary_owner`).length) return false;
    const [u] = await tx`
      insert into airho.users (email, name, role, is_primary_owner) values (${email}, 'Owner utama', 'owner', true)
      on conflict (email) do update set role = 'owner', is_primary_owner = true, active = true returning id`;
    await tx`insert into airho.audit_logs (user_id, action, target) values (${u!.id}, 'owner_utama_dibuat', ${`users/${u!.id}`})`;
    return true;
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const alamat = bacaAlamat(process.env.DATABASE_URL ?? "");
  const email = z.email().safeParse((process.env.OWNER_EMAIL ?? "").trim().toLowerCase());
  if (!alamat || !email.success) {
    console.error(`${alamat ? "OWNER_EMAIL" : "DATABASE_URL"} di .env kosong atau tidak valid.`);
    process.exit(1);
  }
  const sql = buatKoneksi(alamat, 1);
  try {
    console.log(
      (await buatOwnerUtama(sql, email.data))
        ? "Owner utama dibuat. Akses aktif setelah login Google dengan email itu."
        : "Owner utama sudah ada. Tidak ada yang diubah.",
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}
