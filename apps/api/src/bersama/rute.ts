import { endpoints, type Access, type Endpoint, type EndpointId } from "@airho/contract";
import type { Context } from "hono";
import type { z } from "zod";
import { asalDiizinkan, type Server } from "../app.ts";
import { Gagal } from "./error.ts";
import { cariAkun, type Akun } from "./sesi.ts";

type Def<Id extends EndpointId> = (typeof endpoints)[Id];
type Masukan<Id extends EndpointId> = {
  params: Record<string, string>;
  query: Def<Id> extends { query: infer Q extends z.ZodType } ? z.output<Q> : undefined;
  body: Def<Id> extends { body: infer B extends z.ZodType } ? z.output<B> : undefined;
  /** Pemilik sesi. Selalu null di endpoint publik. */
  akun: Def<Id>["access"] extends "publik" ? null : Akun;
  c: Context;
};

const BOLEH: Record<Exclude<Access, "publik">, (a: Akun) => boolean> = {
  pembeli: () => true,
  admin: (a) => a.role !== "pembeli",
  izin_konfirmasi: (a) => a.role === "owner" || (a.role === "admin" && a.canConfirmPayment),
  owner: (a) => a.role === "owner",
};

function periksa(schema: z.ZodType, nilai: unknown) {
  const hasil = schema.safeParse(nilai);
  if (hasil.success) return hasil.data;
  const fields: Record<string, string> = {};
  for (const i of hasil.error.issues) fields[i.path.join(".") || "_"] ??= i.message;
  throw new Gagal("INPUT_TIDAK_VALID", "Data yang dikirim tidak sesuai", { fields });
}

/**
 * Memasang satu endpoint dari contract. Alamat, metode, hak akses, dan pemeriksaan input diambil dari contract.
 * Kepemilikan data (misalnya pesanan milik pembeli ini) tetap diperiksa di masing-masing endpoint.
 * Jawaban juga disaring lewat schema, jadi field di luar contract tidak pernah terkirim.
 */
export function pasang<Id extends EndpointId>(
  { app, sql, p }: Server,
  id: Id,
  jalankan: (m: Masukan<Id>) => Promise<z.input<Def<Id>["response"]>>,
) {
  const e: Endpoint = endpoints[id];
  app.on(e.method, e.path.replace(/\{(\w+)\}/g, ":$1"), async (c) => {
    const asal = c.req.header("Origin");
    if (e.method !== "GET" && asal && !asalDiizinkan(asal, p)) throw new Gagal("TIDAK_BERHAK", "Permintaan dari situs ini ditolak");
    let akun: Akun | null = null;
    if (e.access !== "publik") {
      c.header("Cache-Control", "no-store");
      akun = await cariAkun(c, sql);
      if (!akun) throw new Gagal("BELUM_LOGIN", "Silakan login dulu");
      if (!BOLEH[e.access](akun)) throw new Gagal("TIDAK_BERHAK", "Akun ini tidak punya akses");
    }
    const query = e.query ? periksa(e.query, c.req.query()) : undefined;
    const body = e.body ? periksa(e.body, await c.req.json().catch(() => undefined)) : undefined;
    const hasil = await jalankan({ params: c.req.param(), query, body, akun, c } as unknown as Masukan<Id>);
    return c.json(e.response.parse(hasil) as object, e.status ?? 200);
  });
}
