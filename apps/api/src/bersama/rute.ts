import { endpoints, type Endpoint, type EndpointId } from "@airho/contract";
import type { Context, Hono } from "hono";
import type { z } from "zod";
import { Gagal } from "./error.ts";

type Def<Id extends EndpointId> = (typeof endpoints)[Id];
type Masukan<Id extends EndpointId> = {
  params: Record<string, string>;
  query: Def<Id> extends { query: infer Q extends z.ZodType } ? z.output<Q> : undefined;
  body: Def<Id> extends { body: infer B extends z.ZodType } ? z.output<B> : undefined;
  c: Context;
};

function periksa(schema: z.ZodType, nilai: unknown) {
  const hasil = schema.safeParse(nilai);
  if (hasil.success) return hasil.data;
  const fields: Record<string, string> = {};
  for (const i of hasil.error.issues) fields[i.path.join(".") || "_"] ??= i.message;
  throw new Gagal("INPUT_TIDAK_VALID", "Data yang dikirim tidak sesuai", { fields });
}

/**
 * Memasang satu endpoint dari contract. Alamat, metode, dan pemeriksaan input diambil dari contract.
 * Jawaban juga disaring lewat schema, jadi field di luar contract tidak pernah terkirim.
 */
export function pasang<Id extends EndpointId>(
  app: Hono,
  id: Id,
  jalankan: (m: Masukan<Id>) => Promise<z.input<Def<Id>["response"]>>,
) {
  const e: Endpoint = endpoints[id];
  // Sampai login dibuat, endpoint yang butuh akses tidak boleh terpasang tanpa pengaman.
  if (e.access !== "publik") throw new Error(`${id} butuh akses "${e.access}", tetapi pemeriksaan login belum ada`);

  app.on(e.method, e.path.replace(/\{(\w+)\}/g, ":$1"), async (c) => {
    const query = e.query ? periksa(e.query, c.req.query()) : undefined;
    const body = e.body ? periksa(e.body, await c.req.json().catch(() => undefined)) : undefined;
    const hasil = await jalankan({ params: c.req.param(), query, body, c } as unknown as Masukan<Id>);
    return c.json(e.response.parse(hasil) as object, e.status ?? 200);
  });
}
