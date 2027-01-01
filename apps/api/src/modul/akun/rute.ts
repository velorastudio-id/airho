import { createHash, randomBytes } from "node:crypto";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type postgres from "postgres";
import { asalDiizinkan, type Pengaturan, type Server } from "../../app.ts";
import { Gagal } from "../../bersama/error.ts";
import { pasang } from "../../bersama/rute.ts";
import { buatSesi, hapusSesi } from "../../bersama/sesi.ts";
import { alamatLogin, tukarKode } from "../../integrasi/google.ts";

const COOKIE = "airho_login";
const JALUR = "/v1/auth/google";
const acak = () => randomBytes(32).toString("base64url");

/** Hanya halaman Airho, supaya link login tidak bisa dipakai mengarahkan orang ke situs lain. */
function bacaTujuan(mentah: string | undefined, p: Pengaturan) {
  if (!mentah) return `https://${p.rootDomain}/`;
  const u = URL.canParse(mentah) ? new URL(mentah) : null;
  if (!u || !/^https?:$/.test(u.protocol) || u.username || u.password || !asalDiizinkan(u.origin, p)) return null;
  return u.href;
}

type Hasil = { id: string } | { gagal: "gagal" | "nonaktif" };

/**
 * Akun yang sudah pernah login dicocokkan dengan google_sub, bukan email.
 * Staf yang baru didaftarkan lewat email tersambung di sini, dan akun baru selalu menjadi pembeli.
 */
async function masuk(sql: postgres.Sql, g: { sub: string; email: string; name: string }): Promise<Hasil> {
  const [baru] = await sql`
    with sambung as (
      update airho.users set google_sub = ${g.sub}
      where email = ${g.email} and google_sub is null and active
        and not exists (select 1 from airho.users where google_sub = ${g.sub})
      returning id
    ), tambah as (
      insert into airho.users (email, google_sub, name)
      select ${g.email}, ${g.sub}, ${g.name}
      where not exists (select 1 from airho.users where google_sub = ${g.sub} or email = ${g.email})
      on conflict do nothing returning id
    )
    select id from sambung union all select id from tambah`;
  if (baru) return { id: baru.id };
  const [u] = await sql`
    select id, active, google_sub = ${g.sub} as cocok from airho.users
    where google_sub = ${g.sub} or email = ${g.email}
    order by (google_sub = ${g.sub}) desc nulls last limit 1`;
  if (u && !u.active) return { gagal: "nonaktif" };
  return u?.cocok ? { id: u.id } : { gagal: "gagal" };
}

export function ruteAkun(s: Server) {
  const { app, sql, p } = s;
  const redirectUri = `${p.apiUrl.replace(/\/$/, "")}${JALUR}/callback`;
  const opsi = { path: JALUR, httpOnly: true, sameSite: "Lax", secure: redirectUri.startsWith("https:") } as const;

  // Dua rute ini dibuka langsung oleh browser, bukan lewat fetch, jadi tidak ada di contract.
  app.get(JALUR, (c) => {
    if (!p.google) throw new Gagal("LAYANAN_LUAR_GANGGUAN", "Login Google belum disiapkan di server");
    const tujuan = bacaTujuan(c.req.query("returnTo"), p);
    if (!tujuan) throw new Gagal("INPUT_TIDAK_VALID", "Tujuan setelah login tidak valid", { fields: { returnTo: "Harus halaman Airho" } });
    const [state, nonce, verifier] = [acak(), acak(), acak()];
    setCookie(c, COOKIE, [state, nonce, verifier, Buffer.from(tujuan).toString("base64url")].join("."), { ...opsi, maxAge: 600 });
    c.header("Cache-Control", "no-store");
    return c.redirect(alamatLogin(p.google, { redirectUri, state, nonce, challenge: createHash("sha256").update(verifier).digest("base64url") }));
  });

  app.get(`${JALUR}/callback`, async (c) => {
    const [state, nonce, verifier, tujuan64] = (getCookie(c, COOKIE) ?? "").split(".");
    deleteCookie(c, COOKIE, opsi);
    c.header("Cache-Control", "no-store");
    const tujuan = bacaTujuan(Buffer.from(tujuan64 ?? "", "base64url").toString(), p) ?? `https://${p.rootDomain}/`;
    const kembali = (login?: "dibatalkan" | "gagal" | "nonaktif") => {
      const u = new URL(tujuan);
      if (login) u.searchParams.set("login", login);
      else u.searchParams.delete("login");
      return c.redirect(u.href);
    };

    if (!p.google || !state || !nonce || !verifier || c.req.query("state") !== state) return kembali("gagal");
    if (c.req.query("error") === "access_denied") return kembali("dibatalkan");
    const kode = c.req.query("code");
    if (!kode) return kembali("gagal");
    let orang;
    try {
      orang = await tukarKode(p.google, { kode, verifier, nonce, redirectUri });
    } catch (e) {
      // Pesannya saja. Isi token dan data orangnya tidak masuk log.
      console.error("Login Google gagal:", e instanceof Error && e.name !== "ZodError" ? e.message : "jawaban Google tidak sesuai");
      return kembali("gagal");
    }
    const hasil = await masuk(sql, orang);
    if ("gagal" in hasil) return kembali(hasil.gagal);
    await buatSesi(c, sql, p, hasil.id);
    return kembali();
  });

  pasang(s, "getMe", async ({ akun }) => akun);
  pasang(s, "logout", async ({ c }) => {
    await hapusSesi(c, sql, p);
    return { ok: true };
  });
}
