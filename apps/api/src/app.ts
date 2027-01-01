import { Hono } from "hono";
import { cors } from "hono/cors";
import type postgres from "postgres";
import { Gagal } from "./bersama/error.ts";
import type { Google } from "./integrasi/google.ts";
import { ruteAkun } from "./modul/akun/rute.ts";
import { ruteKatalog } from "./modul/katalog/rute.ts";

export type Pengaturan = {
  rootDomain: string;
  /** Alamat API dari luar, misalnya https://api.airho.my.id. Dipakai untuk callback Google dan cookie. */
  apiUrl: string;
  /** Mengizinkan website di localhost. Matikan di server sungguhan. */
  izinkanLokal: boolean;
  /** Alamat dasar foto. Kosong selama fitur unggah belum ada. */
  mediaUrl?: string;
  /** Kosong berarti login belum disiapkan. */
  google?: Google;
};
export type Server = { app: Hono; sql: postgres.Sql; p: Pengaturan };

export function asalDiizinkan(asal: string, p: Pengaturan) {
  let u: URL;
  try {
    u = new URL(asal);
  } catch {
    return false;
  }
  if (p.izinkanLokal && (u.hostname === "localhost" || u.hostname.endsWith(".localhost"))) return true;
  return u.protocol === "https:" && (u.hostname === p.rootDomain || u.hostname.endsWith(`.${p.rootDomain}`));
}

export function buatApp(sql: postgres.Sql, p: Pengaturan) {
  const app = new Hono();
  app.use(cors({ origin: (asal) => (asalDiizinkan(asal, p) ? asal : null), credentials: true }));

  app.onError((e, c) => {
    if (e instanceof Gagal) return c.json({ error: e.isi }, e.status);
    console.error(`${c.req.method} ${c.req.path}`, e);
    return c.json({ error: { code: "KESALAHAN_SERVER", message: "Terjadi kesalahan di server" } }, 500);
  });
  app.notFound((c) => c.json({ error: { code: "TIDAK_DITEMUKAN", message: "Alamat ini belum tersedia" } }, 404));

  const s: Server = { app, sql, p };
  ruteKatalog(s);
  ruteAkun(s);
  return app;
}
