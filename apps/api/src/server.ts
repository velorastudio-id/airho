import { serve } from "@hono/node-server";
import { bacaAlamat, buatKoneksi } from "../db/koneksi.ts";
import { buatApp } from "./app.ts";

const alamat = bacaAlamat(process.env.DATABASE_URL ?? "");
if (!alamat) {
  console.error("DATABASE_URL di .env kosong atau tidak valid.");
  process.exit(1);
}
const sql = buatKoneksi(alamat, 5);
const app = buatApp(sql, {
  rootDomain: process.env.ROOT_DOMAIN || "airho.my.id",
  izinkanLokal: process.env.NODE_ENV !== "production",
  mediaUrl: process.env.MEDIA_URL || undefined,
});
const server = serve({ fetch: app.fetch, port: Number(process.env.PORT || 4000) }, (i) =>
  console.log(`API Airho jalan di http://localhost:${i.port}`),
);
for (const s of ["SIGINT", "SIGTERM"] as const)
  process.once(s, () => server.close(() => void sql.end({ timeout: 5 }).then(() => process.exit(0))));
