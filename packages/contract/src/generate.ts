import { readFileSync, writeFileSync } from "node:fs";
import { z } from "zod";
import { ApiError, type ErrorCode } from "./common.ts";
import { endpoints, type Endpoint } from "./endpoints.ts";

const HTTP: Record<z.infer<typeof ErrorCode>, number> = {
  INPUT_TIDAK_VALID: 400,
  BELUM_LOGIN: 401,
  TIDAK_BERHAK: 403,
  TIDAK_DITEMUKAN: 404,
  STOK_KURANG: 409,
  HARGA_BERUBAH: 409,
  STATUS_TIDAK_SESUAI: 409,
  CHAT_SUDAH_DIAMBIL: 409,
  EMAIL_SUDAH_TERDAFTAR: 409,
  OWNER_UTAMA_TERAKHIR: 409,
  ONGKIR_TIDAK_TERSEDIA: 422,
  TERLALU_BANYAK_PERMINTAAN: 429,
  KESALAHAN_SERVER: 500,
  LAYANAN_LUAR_GANGGUAN: 503,
};

function schema(type: z.ZodType, io: "input" | "output") {
  const { $schema: _, ...rest } = z.toJSONSchema(type, { io });
  return rest;
}
const json = (s: object) => ({ "application/json": { schema: s } });

const paths: Record<string, Record<string, unknown>> = {};
for (const [id, e] of Object.entries(endpoints) as [string, Endpoint][]) {
  const method = e.method.toLowerCase();
  if (paths[e.path]?.[method]) throw new Error(`Endpoint ganda: ${e.method} ${e.path}`);

  const parameters: object[] = [...e.path.matchAll(/\{(\w+)\}/g)].map((m) => ({
    name: m[1], in: "path", required: true, schema: { type: "string" },
  }));
  if (e.query) {
    const q = schema(e.query, "input") as { properties?: Record<string, object>; required?: string[] };
    for (const [name, s] of Object.entries(q.properties ?? {}))
      parameters.push({ name, in: "query", required: q.required?.includes(name) ?? false, schema: s });
  }
  if (e.idempotencyKey)
    parameters.push({ name: "Idempotency-Key", in: "header", required: true, schema: { type: "string", format: "uuid" } });

  const codes = new Set<z.infer<typeof ErrorCode>>(e.errors);
  if (e.body || e.query) codes.add("INPUT_TIDAK_VALID");
  if (e.access !== "publik") codes.add("BELUM_LOGIN").add("TIDAK_BERHAK");
  codes.add("TERLALU_BANYAK_PERMINTAAN").add("KESALAHAN_SERVER");
  const byStatus = Map.groupBy(codes, (code) => HTTP[code]);

  const responses: Record<string, object> = {
    [e.status ?? 200]: { description: "Berhasil", content: json(schema(e.response, "output")) },
  };
  for (const [status, list] of byStatus)
    responses[status] = {
      description: list.join(", "),
      content: {
        "application/json": {
          schema: { $ref: "#/components/schemas/ApiError" },
          examples: Object.fromEntries(
            list.map((code) => [code, { value: { error: { code, message: "Contoh error dari mock" } } }]),
          ),
        },
      },
    };

  (paths[e.path] ??= {})[method] = {
    operationId: id,
    summary: e.summary,
    description: `Akses: ${e.access}. Tahap ${e.stage}${e.stage === 2 ? " (draf)" : ""}.`,
    tags: [`Tahap ${e.stage}: ${e.access}`],
    ...(e.access === "publik" ? {} : { security: [{ session: [] }] }),
    ...(parameters.length ? { parameters } : {}),
    ...(e.body ? { requestBody: { required: true, content: json(schema(e.body, "input")) } } : {}),
    responses,
  };
}

const text = JSON.stringify({
  openapi: "3.1.0",
  info: { title: "Airho API", version: "0.1.0" },
  servers: [{ url: "http://localhost:4000" }],
  paths,
  components: {
    schemas: { ApiError: schema(ApiError, "output") },
    securitySchemes: { session: { type: "apiKey", in: "cookie", name: "airho_session" } },
  },
}, null, 2) + "\n";

const file = new URL("../openapi.json", import.meta.url);
if (process.argv.includes("--check")) {
  let current = "";
  try { current = readFileSync(file, "utf8"); } catch {}
  if (current !== text) {
    console.error("openapi.json belum diperbarui. Jalankan: npm run contract:build");
    process.exit(1);
  }
  console.log(`Contract cocok: ${Object.keys(endpoints).length} endpoint.`);
} else {
  writeFileSync(file, text);
  console.log(`openapi.json dibuat: ${Object.keys(endpoints).length} endpoint.`);
}
