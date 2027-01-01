import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { buatKoneksi } from "./koneksi.ts";

/** PostgreSQL sementara di memori, untuk pengujian dan mode lokal. */
export async function buatDatabaseLokal() {
  const db = new PGlite();
  const folder = new URL("./migrations/", import.meta.url);
  for (const n of readdirSync(folder).filter((n) => n.endsWith(".sql")).sort())
    await db.transaction((tx) => tx.exec(readFileSync(new URL(n, folder), "utf8")));
  const server = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
  await server.start();
  const port = Number(server.getServerConn().split(":").at(-1));
  const sql = buatKoneksi({ username: "postgres", password: "lokal", host: "127.0.0.1", port, database: "postgres" }, 1);
  return {
    sql,
    async tutup() {
      await sql.end({ timeout: 2 });
      await server.stop();
      await db.close();
    },
  };
}
