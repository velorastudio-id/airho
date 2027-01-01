import { endpoints, type ApiError, type EndpointId } from "@airho/contract";
import type { z } from "zod";

type Def<Id extends EndpointId> = (typeof endpoints)[Id];
type ErrorBody = z.output<typeof ApiError>["error"];

type Opsi<Id extends EndpointId> = {
  /** Pengganti {slug}, {orderNumber}, dan sejenisnya di alamat. */
  params?: Record<string, string>;
  /** Wajib untuk aksi yang ditandai idempotencyKey. Pakai kunci yang sama saat mencoba ulang. */
  idempotencyKey?: string;
  signal?: AbortSignal;
} & (Def<Id> extends { query: infer Q extends z.ZodType } ? { query?: z.input<Q> } : { query?: never }) &
  (Def<Id> extends { body: infer B extends z.ZodType } ? { body: z.input<B> } : { body?: never });

export class GagalApi extends Error {
  readonly status: number;
  readonly detail: ErrorBody;
  constructor(status: number, detail: ErrorBody) {
    super(detail.message);
    this.status = status;
    this.detail = detail;
  }
  get code() {
    return this.detail.code;
  }
}

/** Satu-satunya cara frontend memanggil API. Nama endpoint ada di packages/contract/src/endpoints.ts. */
export function buatPanggil(apiUrl: string) {
  return async function panggil<Id extends EndpointId>(
    id: Id,
    opsi: Opsi<Id>,
  ): Promise<z.output<Def<Id>["response"]>> {
    const e = endpoints[id];
    const path = e.path.replace(/\{(\w+)\}/g, (_, nama: string) => {
      const nilai = opsi.params?.[nama];
      if (!nilai) throw new Error(`${id}: params.${nama} belum diisi`);
      return encodeURIComponent(nilai);
    });
    if ("idempotencyKey" in e && !opsi.idempotencyKey) throw new Error(`${id}: idempotencyKey belum diisi`);

    const url = new URL(path, apiUrl);
    for (const [k, v] of Object.entries(opsi.query ?? {})) if (v !== undefined) url.searchParams.set(k, String(v));

    const headers: Record<string, string> = {};
    if (opsi.body !== undefined) headers["Content-Type"] = "application/json";
    if (opsi.idempotencyKey) headers["Idempotency-Key"] = opsi.idempotencyKey;

    const res = await fetch(url, {
      method: e.method,
      headers,
      credentials: "include",
      body: opsi.body === undefined ? undefined : JSON.stringify(opsi.body),
      signal: opsi.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok)
      throw new GagalApi(res.status, data?.error ?? { code: "KESALAHAN_SERVER", message: "Server tidak dapat dihubungi" });
    return data;
  };
}
