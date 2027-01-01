import { createHash, randomBytes } from "node:crypto";
import type { Role } from "@airho/contract";
import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type postgres from "postgres";
import type { z } from "zod";
import type { Pengaturan } from "../app.ts";

export type Akun = {
  id: string;
  name: string;
  email: string;
  role: z.output<typeof Role>;
  isPrimaryOwner: boolean;
  canConfirmPayment: boolean;
};

const NAMA = "airho_session";
const UMUR_DETIK = 30 * 24 * 60 * 60;
// Database hanya menyimpan hash, jadi isi tabel sessions tidak bisa dipakai untuk login.
const hash = (token: string) => createHash("sha256").update(token).digest();

function opsiCookie(p: Pengaturan) {
  const { protocol, hostname } = new URL(p.apiUrl);
  const dasar = { path: "/", httpOnly: true } as const;
  // Browser menganggap admin.localhost dan localhost dua situs berbeda, jadi Lax tidak terkirim saat pengembangan.
  if (p.izinkanLokal && hostname === "localhost") return { ...dasar, secure: true, sameSite: "None" } as const;
  return { ...dasar, secure: protocol === "https:", sameSite: "Lax", domain: p.rootDomain } as const;
}

export async function buatSesi(c: Context, sql: postgres.Sql, p: Pengaturan, userId: string) {
  const token = randomBytes(32).toString("base64url");
  const lama = getCookie(c, NAMA);
  await sql`delete from airho.sessions where (user_id = ${userId} and expires_at <= now()) or token_hash = ${hash(lama ?? "")}`;
  await sql`insert into airho.sessions (token_hash, user_id, expires_at)
    values (${hash(token)}, ${userId}, now() + make_interval(secs => ${UMUR_DETIK}))`;
  setCookie(c, NAMA, token, { ...opsiCookie(p), maxAge: UMUR_DETIK });
}

/** Peran dibaca dari database di setiap permintaan, jadi perubahan akses langsung berlaku. */
export async function cariAkun(c: Context, sql: postgres.Sql): Promise<Akun | null> {
  const token = getCookie(c, NAMA);
  if (!token) return null;
  const [akun] = await sql<Akun[]>`
    select u.id, u.name, u.email, u.role, u.is_primary_owner as "isPrimaryOwner", u.can_confirm_payment as "canConfirmPayment"
    from airho.sessions s join airho.users u on u.id = s.user_id
    where s.token_hash = ${hash(token)} and s.expires_at > now() and u.active`;
  return akun ?? null;
}

export async function hapusSesi(c: Context, sql: postgres.Sql, p: Pengaturan) {
  const token = getCookie(c, NAMA);
  if (token) await sql`delete from airho.sessions where token_hash = ${hash(token)}`;
  deleteCookie(c, NAMA, opsiCookie(p));
}
