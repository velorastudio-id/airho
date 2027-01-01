// API dengan database sementara dan produk contoh. Tidak butuh .env atau Supabase.
// Data kembali seperti semula setiap dijalankan ulang.
import { serve } from "@hono/node-server";
import { isiContoh } from "../db/contoh.ts";
import { buatDatabaseLokal } from "../db/lokal.ts";
import { buatApp } from "./app.ts";

const { sql } = await buatDatabaseLokal();
await isiContoh(sql);
const app = buatApp(sql, { rootDomain: "airho.my.id", apiUrl: "http://localhost:4000", izinkanLokal: true });
serve({ fetch: app.fetch, port: 4000, hostname: "localhost" }, (i) =>
  console.log(`API Airho (data contoh) jalan di http://localhost:${i.port}`),
);
