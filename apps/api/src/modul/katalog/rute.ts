import type { Hono } from "hono";
import type postgres from "postgres";
import type { Pengaturan } from "../../app.ts";
import { Gagal } from "../../bersama/error.ts";
import { pasang } from "../../bersama/rute.ts";

type Penanda = { at: string; id: string };
const tulisPenanda = (p: Penanda) => Buffer.from(JSON.stringify([p.at, p.id])).toString("base64url");
function bacaPenanda(cursor: string): Penanda {
  try {
    const [at, id] = JSON.parse(Buffer.from(cursor, "base64url").toString()) as unknown[];
    if (typeof at === "string" && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(\.\d+)?$/.test(at) && !Number.isNaN(Date.parse(`${at.replace(" ", "T")}Z`)) &&
        typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return { at, id };
  } catch {}
  throw new Gagal("INPUT_TIDAK_VALID", "Penanda halaman tidak valid", { fields: { cursor: "Tidak valid" } });
}

export function ruteKatalog(app: Hono, sql: postgres.Sql, p: Pengaturan) {
  const foto = (path: string | null) => (path && p.mediaUrl ? `${p.mediaUrl.replace(/\/$/, "")}/${path}` : null);

  // Produk tampil kalau sudah ditayangkan owner, punya harga, dan punya varian aktif.
  const tampil = sql`p.status = 'tayang'
    and exists (select 1 from airho.price_tiers t where t.product_id = p.id)
    and exists (select 1 from airho.variants v where v.product_id = p.id and v.active)`;

  pasang(app, "listCategories", async ({ query }) => ({
    items: (await sql`
      select c.id, c.store, c.name from airho.categories c
      where ${query.store ? sql`c.store = ${query.store}` : sql`true`}
        and exists (select 1 from airho.products p where p.category_id = c.id and ${tampil})
      order by c.store, c.name`) as unknown as { id: string; store: "fashion" | "skincare"; name: string }[],
  }));

  pasang(app, "listProducts", async ({ query: q }) => {
    const penanda = q.cursor ? bacaPenanda(q.cursor) : null;
    const cari = q.q?.trim().replace(/[\\%_]/g, "\\$&");
    const baris = await sql`
      select p.id, p.slug, p.store, p.name,
        to_char(p.created_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') as at,
        (select u.path from airho.product_images i join airho.uploads u on u.id = i.upload_id
          where i.product_id = p.id order by i.position limit 1) as path,
        h.dari, h.sampai,
        exists (select 1 from airho.variants v where v.product_id = p.id and v.active and v.stock > 0) as ada
      from airho.products p
      cross join lateral (select min(unit_price) as dari, max(unit_price) as sampai
        from airho.price_tiers t where t.product_id = p.id) h
      where ${tampil}
        and ${q.store ? sql`p.store = ${q.store}` : sql`true`}
        and ${q.categoryId ? sql`p.category_id::text = ${q.categoryId}` : sql`true`}
        and ${cari ? sql`p.name ilike ${`%${cari}%`}` : sql`true`}
        and ${penanda ? sql`(p.created_at, p.id) < (${penanda.at}::text::timestamp at time zone 'UTC', ${penanda.id}::uuid)` : sql`true`}
      order by p.created_at desc, p.id desc
      limit ${q.limit + 1}`;
    const isi = baris.slice(0, q.limit);
    const akhir = isi.at(-1);
    return {
      items: isi.map((r) => ({
        id: r.id, slug: r.slug, store: r.store, name: r.name, imageUrl: foto(r.path),
        priceFrom: Number(r.dari), priceTo: Number(r.sampai), inStock: r.ada,
      })),
      nextCursor: baris.length > q.limit && akhir ? tulisPenanda({ at: akhir.at, id: akhir.id }) : null,
    };
  });

  pasang(app, "getProduct", async ({ params }) => {
    const [r] = await sql`
      select p.id, p.slug, p.store, p.category_id, p.name, p.description, p.bpom_number,
        (select json_agg(json_build_object('minQty', t.min_qty, 'unitPrice', t.unit_price) order by t.min_qty)
          from airho.price_tiers t where t.product_id = p.id) as tiers,
        (select json_agg(json_build_object('id', v.id, 'name', v.name, 'stock', v.stock, 'weightGram', v.weight_gram) order by v.name)
          from airho.variants v where v.product_id = p.id and v.active) as variants,
        (select json_agg(u.path order by i.position) from airho.product_images i
          join airho.uploads u on u.id = i.upload_id where i.product_id = p.id) as paths
      from airho.products p where p.slug = ${params.slug!} and ${tampil}`;
    if (!r) throw new Gagal("TIDAK_DITEMUKAN", "Produk tidak ditemukan");
    return {
      id: r.id, slug: r.slug, store: r.store, categoryId: r.category_id, name: r.name, description: r.description,
      imageUrls: ((r.paths ?? []) as string[]).map(foto).filter((x) => x !== null),
      priceTiers: r.tiers, variants: r.variants, bpomNumber: r.bpom_number,
    };
  });
}
