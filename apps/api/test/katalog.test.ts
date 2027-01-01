import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { Product, type ErrorCode } from "@airho/contract";
import type { z } from "zod";
import { hapusContoh, isiContoh } from "../db/contoh.ts";
import { buatDatabaseLokal } from "../db/lokal.ts";
import { asalDiizinkan, buatApp } from "../src/app.ts";

const lokal = await buatDatabaseLokal();
const { sql } = lokal;
const p = { rootDomain: "airho.my.id", apiUrl: "https://api.airho.my.id", izinkanLokal: false };
const app = buatApp(sql, p);
const ambil = async (path: string) => {
  const r = await app.request(path);
  return { status: r.status, isi: (await r.json()) as any };
};
const gagal = async (path: string, status: number, code: z.output<typeof ErrorCode>) => {
  const r = await ambil(path);
  assert.equal(r.status, status);
  assert.equal(r.isi.error.code, code);
};
before(() => isiContoh(sql));
after(() => lokal.tutup());

test("katalog dipisah per toko dan tidak memuat produk yang belum disetujui", async () => {
  const f = await ambil("/v1/products?store=fashion");
  const s = await ambil("/v1/products?store=skincare");
  assert.equal(f.isi.items.length, 5);
  assert.equal(s.isi.items.length, 3);
  assert.ok(f.isi.items.every((x: any) => x.store === "fashion"));
  assert.ok(!JSON.stringify(s.isi).includes("belum-disetujui"));
  await gagal("/v1/products/contoh-serum-belum-disetujui", 404, "TIDAK_DITEMUKAN");
});

test("harga, stok, dan varian benar; modal tidak pernah terkirim", async () => {
  const d = await ambil("/v1/products/contoh-kaos-polos-katun");
  assert.equal(d.status, 200);
  Product.strict().parse(d.isi);
  assert.deepEqual(d.isi.priceTiers, [{ minQty: 1, unitPrice: 45000 }, { minQty: 12, unitPrice: 38000 }, { minQty: 48, unitPrice: 35000 }]);
  assert.equal(d.isi.variants.find((v: any) => v.name === "Hitam L").stock, 48);
  assert.ok(!/cost|modal|27000/i.test(JSON.stringify(d.isi)));
  const { isi } = await ambil("/v1/products?q=kaos");
  assert.equal(isi.items[0].priceFrom, 35000);
  assert.equal(isi.items[0].priceTo, 45000);
});

test("barang habis tetap tampil dengan tanda habis", async () => {
  const { isi } = await ambil("/v1/products?q=jaket");
  assert.equal(isi.items[0].inStock, false);
});

test("halaman berikutnya tidak mengulang atau melewatkan produk", async () => {
  const slug: string[] = [];
  let cursor: string | null = null;
  do {
    const { isi }: { isi: any } = await ambil(`/v1/products?limit=3${cursor ? `&cursor=${cursor}` : ""}`);
    slug.push(...isi.items.map((x: any) => x.slug));
    cursor = isi.nextCursor;
  } while (cursor);
  assert.equal(slug.length, 8);
  assert.equal(new Set(slug).size, 8);
});

test("pencarian memperlakukan simbol sebagai teks biasa", async () => {
  for (const q of ["%25", "_", "%27%3B--", "%5C"]) assert.equal((await ambil(`/v1/products?q=${q}`)).isi.items.length, 0, q);
});

test("kategori bisa disaring dan dipakai di katalog", async () => {
  const { isi } = await ambil("/v1/categories?store=fashion");
  assert.deepEqual(isi.items.map((x: any) => x.name), ["Atasan", "Bawahan", "Hijab"]);
  assert.equal((await ambil(`/v1/products?categoryId=${isi.items[0].id}`)).isi.items.length, 3);
  assert.equal((await ambil("/v1/products?categoryId=bukan-id")).isi.items.length, 0);
});

test("input salah dijawab dengan kode contract", async () => {
  await gagal("/v1/products?store=elektronik", 400, "INPUT_TIDAK_VALID");
  await gagal("/v1/products?limit=1000", 400, "INPUT_TIDAK_VALID");
  await gagal("/v1/products?cursor=ngawur", 400, "INPUT_TIDAK_VALID");
  const buruk = Buffer.from(JSON.stringify(["2027-99-99 00:00:00", "00000000-0000-0000-0000-000000000000"])).toString("base64url");
  await gagal(`/v1/products?cursor=${buruk}`, 400, "INPUT_TIDAK_VALID");
  await gagal("/v1/products/tidak-ada", 404, "TIDAK_DITEMUKAN");
  await gagal("/v1/apa-saja", 404, "TIDAK_DITEMUKAN");
});

test("hanya website Airho yang boleh memanggil dari browser", () => {
  for (const a of ["https://airho.my.id", "https://fashion.airho.my.id"]) assert.ok(asalDiizinkan(a, p), a);
  for (const a of ["http://airho.my.id", "https://jahatairho.my.id", "https://airho.my.id.jahat.com", "http://localhost:3000", "null"])
    assert.ok(!asalDiizinkan(a, p), a);
  assert.ok(asalDiizinkan("http://fashion.localhost:3000", { ...p, izinkanLokal: true }));
});

test("produk contoh tidak ganda dan bisa dibersihkan", async () => {
  assert.equal(await isiContoh(sql), 0);
  assert.equal(await hapusContoh(sql), 9);
  assert.equal((await ambil("/v1/products")).isi.items.length, 0);
  await assert.rejects(async () => {
    await isiContoh(sql);
    await sql`delete from airho.stock_movements`;
  }, /hanya boleh ditambah/);
});
