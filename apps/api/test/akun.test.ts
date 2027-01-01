import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { after, beforeEach, test } from "node:test";
import { Me } from "@airho/contract";
import { buatDatabaseLokal } from "../db/lokal.ts";
import { buatOwnerUtama } from "../db/owner.ts";
import { buatApp, type Pengaturan } from "../src/app.ts";
import { pasang } from "../src/bersama/rute.ts";

const lokal = await buatDatabaseLokal();
const { sql } = lokal;
after(() => lokal.tutup());

// Google tiruan: mencatat permintaan terakhir dan menjawab dengan identitas di `orang`.
const orang = { sub: "g-1", email: "Sari@Gmail.com", email_verified: true as boolean, name: "Sari" };
let ubahKlaim: Record<string, unknown> = {};
let statusGoogle = 200;
let nonce = "";
let kiriman: URLSearchParams;
const palsu: typeof fetch = async (_, init) => {
  kiriman = init!.body as URLSearchParams;
  const klaim = { iss: "https://accounts.google.com", aud: "klien", exp: Date.now() / 1000 + 600, nonce, ...orang, ...ubahKlaim };
  return Response.json({ id_token: `x.${Buffer.from(JSON.stringify(klaim)).toString("base64url")}.x` }, { status: statusGoogle });
};
const p: Pengaturan = {
  rootDomain: "airho.my.id", apiUrl: "https://api.airho.my.id", izinkanLokal: false,
  google: { clientId: "klien", clientSecret: "rahasia", fetch: palsu },
};
const app = buatApp(sql, p);
const s = { app, sql, p };
pasang(s, "listStaff", async () => ({ items: [] }));
pasang(s, "listPendingPayments", async () => ({ items: [] }));
pasang(s, "adminListProducts", async () => ({ items: [], nextCursor: null }));

beforeEach(() => {
  Object.assign(orang, { sub: "g-1", email: "Sari@Gmail.com", email_verified: true, name: "Sari" });
  ubahKlaim = {};
  statusGoogle = 200;
});

const TUJUAN = "https://fashion.airho.my.id/produk/kaos?warna=hitam";
async function mulai(returnTo = TUJUAN) {
  const r = await app.request(`/v1/auth/google?returnTo=${encodeURIComponent(returnTo)}`);
  const ke = new URL(r.headers.get("location") ?? "https://kosong");
  nonce = ke.searchParams.get("nonce") ?? "";
  return { r, ke, cookie: (r.headers.get("set-cookie") ?? "").split(";")[0]! };
}
async function login(returnTo?: string, query = "code=kode", cookieLain = "") {
  const m = await mulai(returnTo);
  const r = await app.request(`/v1/auth/google/callback?state=${m.ke.searchParams.get("state")}&${query}`, {
    headers: { cookie: [m.cookie, cookieLain].filter(Boolean).join("; ") },
  });
  const set = r.headers.getSetCookie().find((x) => x.startsWith("airho_session=")) ?? "";
  return { ...m, ke: r.headers.get("location"), set, sesi: set.split(";")[0]! };
}
const status = async (path: string, cookie = "") => (await app.request(path, { headers: { cookie } })).status;
const saya = async (cookie: string) => (await (await app.request("/v1/me", { headers: { cookie } })).json()) as any;

test("login pertama membuat akun pembeli dan kembali ke halaman asal", async () => {
  const l = await login();
  assert.equal(l.ke, TUJUAN);
  for (const x of ["HttpOnly", "Secure", "SameSite=Lax", "Domain=airho.my.id"]) assert.match(l.set, new RegExp(x));
  const me = Me.strict().parse(await saya(l.sesi));
  assert.deepEqual([me.email, me.role, me.isPrimaryOwner], ["sari@gmail.com", "pembeli", false]);
  assert.equal(kiriman.get("redirect_uri"), "https://api.airho.my.id/v1/auth/google/callback");
  const [{ token_hash }] = await sql`select token_hash from airho.sessions` as any;
  assert.ok(!l.sesi.includes(Buffer.from(token_hash).toString("base64url")), "database tidak menyimpan token asli");
});

test("permintaan ke Google memakai PKCE yang cocok", async () => {
  const m = await mulai();
  await app.request(`/v1/auth/google/callback?state=${m.ke.searchParams.get("state")}&code=x`, { headers: { cookie: m.cookie } });
  assert.equal(createHash("sha256").update(kiriman.get("code_verifier")!).digest("base64url"), m.ke.searchParams.get("code_challenge"));
});

test("login lagi memakai akun yang sama walau email Google berubah", async () => {
  const a = await saya((await login()).sesi);
  orang.email = "sari.baru@gmail.com";
  assert.equal((await saya((await login()).sesi)).id, a.id);
});

test("akun Google lain tidak bisa mengambil akun dengan email yang sama", async () => {
  orang.sub = "g-penyusup";
  const l = await login();
  assert.match(l.ke!, /login=gagal/);
  assert.equal(l.set, "");
});

test("tujuan di luar Airho ditolak", async () => {
  for (const t of ["https://jahat.com", "https://airho.my.id.jahat.com", "https://airho.my.id@jahat.com", "javascript:alert(1)", "//jahat.com", "http://airho.my.id"])
    assert.equal((await mulai(t)).r.status, 400, t);
});

test("callback palsu, dibatalkan, atau jawaban Google tidak sah tidak menghasilkan sesi", async () => {
  const tanpaCookie = await app.request("/v1/auth/google/callback?state=x&code=x");
  assert.equal(tanpaCookie.headers.get("location"), "https://airho.my.id/?login=gagal");
  const m = await mulai();
  const salah = await app.request("/v1/auth/google/callback?state=salah&code=x", { headers: { cookie: m.cookie } });
  assert.match(salah.headers.get("location")!, /login=gagal/);
  const batal = await login(undefined, "error=access_denied");
  assert.equal(batal.ke, `${TUJUAN}&login=dibatalkan`);
  for (const k of [{ aud: "aplikasi-lain" }, { nonce: "lain" }, { exp: 1 }, { iss: "https://jahat.com" }, { email_verified: false }]) {
    ubahKlaim = k;
    const l = await login();
    assert.match(l.ke!, /login=gagal/, JSON.stringify(k));
    assert.equal(l.set, "");
  }
  ubahKlaim = {};
  statusGoogle = 400;
  assert.match((await login()).ke!, /login=gagal/);
});

test("hak akses mengikuti peran, dan perubahan langsung berlaku", async () => {
  const jalur = ["/v1/me", "/v1/admin/products", "/v1/admin/pending-payments", "/v1/owner/staff"];
  const cek = async (cookie: string) => Promise.all(jalur.map((j) => status(j, cookie)));
  assert.deepEqual(await cek(""), [401, 401, 401, 401]);
  assert.deepEqual(await cek("airho_session=ngawur"), [401, 401, 401, 401]);
  const { sesi } = await login();
  assert.deepEqual(await cek(sesi), [200, 403, 403, 403]);

  await sql`insert into airho.users (email, name, role) values ('admin@gmail.com', 'Admin satu', 'admin')`;
  Object.assign(orang, { sub: "g-admin", email: "admin@gmail.com", name: "Nama Google" });
  const admin = (await login()).sesi;
  assert.equal((await saya(admin)).name, "Admin satu");
  assert.deepEqual(await cek(admin), [200, 200, 403, 403]);
  await sql`update airho.users set can_confirm_payment = true where email = 'admin@gmail.com'`;
  assert.deepEqual(await cek(admin), [200, 200, 200, 403]);

  await sql`update airho.users set active = false where email = 'admin@gmail.com'`;
  assert.deepEqual(await cek(admin), [401, 401, 401, 401]);
  const l = await login();
  assert.match(l.ke!, /login=nonaktif/);
  assert.equal(l.set, "");
});

test("owner utama dibuat sekali, aktif setelah login, dan bisa membuka semuanya", async () => {
  assert.equal(await buatOwnerUtama(sql, "owner@gmail.com"), true);
  assert.equal(await buatOwnerUtama(sql, "lain@gmail.com"), false);
  Object.assign(orang, { sub: "g-owner", email: "owner@gmail.com" });
  const { sesi } = await login();
  assert.equal((await saya(sesi)).isPrimaryOwner, true);
  for (const j of ["/v1/admin/products", "/v1/admin/pending-payments", "/v1/owner/staff"]) assert.equal(await status(j, sesi), 200, j);
});

test("keluar menghapus sesi, dan situs lain tidak bisa memicunya", async () => {
  const { sesi } = await login();
  const keluar = (origin: string) => app.request("/v1/auth/logout", { method: "POST", headers: { cookie: sesi, origin } });
  assert.equal((await keluar("https://jahat.com")).status, 403);
  assert.equal(await status("/v1/me", sesi), 200);
  const r = await keluar("https://airho.my.id");
  assert.equal(r.status, 200);
  assert.equal(r.headers.get("access-control-allow-origin"), "https://airho.my.id");
  assert.match(r.headers.get("set-cookie")!, /airho_session=;.*Max-Age=0/);
  assert.equal(await status("/v1/me", sesi), 401);
});

test("sesi kedaluwarsa ditolak, dan login ulang mengganti sesi lama", async () => {
  const a = await login();
  const b = await login(undefined, undefined, a.sesi);
  assert.equal(await status("/v1/me", a.sesi), 401);
  assert.equal(await status("/v1/me", b.sesi), 200);
  await sql`update airho.sessions set expires_at = now() - interval '1 second'`;
  assert.equal(await status("/v1/me", b.sesi), 401);
});

test("error 401 tetap bisa dibaca website Airho", async () => {
  const r = await app.request("/v1/me", { headers: { origin: "https://admin.airho.my.id" } });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get("access-control-allow-origin"), "https://admin.airho.my.id");
  assert.equal(((await r.json()) as any).error.code, "BELUM_LOGIN");
});

test("tanpa Client ID, login menjawab belum tersedia", async () => {
  const r = await buatApp(sql, { ...p, google: undefined }).request("/v1/auth/google");
  assert.equal(r.status, 503);
});
