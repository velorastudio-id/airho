-- Airho tahap 1. Uang: rupiah bulat (bigint). Waktu: timestamptz.
-- Schema terpisah dari "public" supaya tidak terbuka lewat Data API Supabase.
create schema airho;
revoke all on schema airho from public;
set local search_path = airho;

create type store as enum ('fashion', 'skincare');
create type ledger_store as enum ('fashion', 'skincare', 'bersama');
create type role as enum ('pembeli', 'admin', 'owner');
create type product_status as enum ('menunggu_persetujuan', 'tayang', 'nonaktif');
create type order_status as enum ('menunggu_pembayaran', 'menunggu_konfirmasi', 'dibayar', 'siap_dikirim', 'dikirim', 'gagal_antar', 'selesai', 'dibatalkan');
create type payment_method as enum ('qris', 'transfer_manual');
create type payment_status as enum ('menunggu', 'lunas', 'gagal', 'kedaluwarsa');
create type refund_status as enum ('menunggu', 'disetujui', 'ditolak');
create type direction as enum ('masuk', 'keluar');
create type ledger_category as enum ('penjualan', 'ongkir', 'biaya_pembayaran', 'refund', 'modal', 'gaji', 'lainnya', 'koreksi');
create type stock_reason as enum ('penyesuaian', 'pesanan', 'pesanan_batal', 'refund');
create type upload_purpose as enum ('bukti_transfer', 'foto_produk', 'bukti_komplain');

create function tolak_perubahan() returns trigger language plpgsql as $$
begin
  raise exception '% hanya boleh ditambah, tidak boleh diubah atau dihapus', tg_table_name;
end $$;

-- AKUN -------------------------------------------------------------------

-- Staf didaftarkan dengan email saja (google_sub kosong). Login Google pertama
-- dengan email terverifikasi yang sama mengisi google_sub, dan akses langsung aktif.
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and email like '%_@_%'),
  google_sub text unique,
  name text not null,
  role role not null default 'pembeli',
  is_primary_owner boolean not null default false,
  can_confirm_payment boolean not null default false,
  active boolean not null default true,
  telegram_chat_id bigint unique,
  invited_by uuid references users,
  created_at timestamptz not null default now(),
  check (not is_primary_owner or (role = 'owner' and active)),
  check (not can_confirm_payment or role <> 'pembeli')
);

-- Selalu tersisa minimal satu owner utama. Diperiksa di akhir transaksi supaya bisa dipindahtangankan.
create function jaga_owner_utama() returns trigger language plpgsql as $$
begin
  perform pg_advisory_xact_lock(hashtext('airho.owner_utama'));
  if not exists (select 1 from airho.users where is_primary_owner) then
    raise exception 'Harus ada minimal satu owner utama';
  end if;
  return null;
end $$;
create constraint trigger jaga_owner_utama_ubah after update of is_primary_owner on users
  deferrable initially deferred for each row when (old.is_primary_owner and not new.is_primary_owner) execute function jaga_owner_utama();
create constraint trigger jaga_owner_utama_hapus after delete on users
  deferrable initially deferred for each row when (old.is_primary_owner) execute function jaga_owner_utama();

create table sessions (
  token_hash bytea primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index on sessions (user_id);

create table telegram_links (
  token_hash bytea primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);

create table uploads (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users,
  purpose upload_purpose not null,
  path text not null unique,
  content_type text not null,
  size_bytes integer not null check (size_bytes between 1 and 5000000),
  created_at timestamptz not null default now()
);

create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  recipient text not null,
  phone text not null,
  area_id text not null,
  area_label text not null,
  postal_code text not null,
  street text not null,
  note text,
  created_at timestamptz not null default now()
);
create index on addresses (user_id);

-- KATALOG ----------------------------------------------------------------

create table categories (
  id uuid primary key default gen_random_uuid(),
  store store not null,
  name text not null,
  unique (store, name),
  unique (id, store)
);

create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  store store not null,
  category_id uuid not null,
  name text not null,
  description text not null default '',
  status product_status not null default 'menunggu_persetujuan',
  bpom_number text,
  cost_price bigint check (cost_price >= 0),
  created_by uuid references users,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, store) references categories (id, store),
  unique (id, store)
);
create index on products (store, status, created_at desc);

create table price_tiers (
  product_id uuid not null references products on delete cascade,
  min_qty integer not null check (min_qty >= 1),
  unit_price bigint not null check (unit_price > 0),
  primary key (product_id, min_qty)
);

create table product_images (
  product_id uuid not null references products on delete cascade,
  position smallint not null,
  upload_id uuid not null references uploads,
  primary key (product_id, position)
);

create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products,
  name text not null,
  weight_gram integer not null check (weight_gram > 0),
  stock integer not null default 0 check (stock >= 0),
  active boolean not null default true,
  unique (product_id, name),
  unique (id, product_id)
);

-- KERANJANG --------------------------------------------------------------

create table carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references users on delete cascade,
  guest_token_hash bytea unique,
  updated_at timestamptz not null default now(),
  check (num_nonnulls(user_id, guest_token_hash) = 1)
);
create table cart_items (
  cart_id uuid not null references carts on delete cascade,
  variant_id uuid not null references variants,
  qty integer not null check (qty > 0),
  primary key (cart_id, variant_id)
);

-- PESANAN ----------------------------------------------------------------

create table order_counters (day date primary key, last integer not null);
create function nomor_pesanan_baru() returns text language sql as $$
  insert into airho.order_counters as c (day, last) values ((now() at time zone 'Asia/Jakarta')::date, 1)
  on conflict (day) do update set last = c.last + 1
  returning 'AR-' || to_char(day, 'YYMMDD') || '-' || case when last < 10000 then lpad(last::text, 4, '0') else last::text end
$$;

-- Alamat, nama barang, harga, dan modal disalin supaya pesanan lama tidak ikut berubah.
create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default nomor_pesanan_baru(),
  user_id uuid not null references users,
  status order_status not null default 'menunggu_pembayaran',
  payment_method payment_method not null,
  address jsonb not null,
  shipping_option_id text not null,
  courier text not null,
  service text not null,
  weight_gram integer not null check (weight_gram > 0),
  subtotal bigint not null check (subtotal > 0),
  shipping_cost bigint not null check (shipping_cost >= 0),
  total bigint not null generated always as (subtotal + shipping_cost) stored,
  expires_at timestamptz,
  paid_at timestamptz,
  delivered_at timestamptz,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index on orders (user_id, created_at desc);
create index on orders (status, created_at desc);
create index on orders (expires_at) where status = 'menunggu_pembayaran';

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders,
  store store not null,
  product_id uuid not null,
  variant_id uuid not null,
  product_name text not null,
  variant_name text not null,
  qty integer not null check (qty > 0),
  unit_price bigint not null check (unit_price > 0),
  unit_cost bigint check (unit_cost >= 0),
  line_total bigint not null generated always as (qty * unit_price) stored,
  foreign key (product_id, store) references products (id, store),
  foreign key (variant_id, product_id) references variants (id, product_id),
  unique (order_id, variant_id),
  unique (id, order_id)
);

create table order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references orders,
  from_status order_status,
  to_status order_status not null,
  at timestamptz not null default now()
);
create index on order_status_history (order_id);

create function jaga_status_pesanan() returns trigger language plpgsql as $$
begin
  if tg_op = 'UPDATE' then
    if new.status = old.status then return new; end if;
    if not (old.status::text || '>' || new.status::text = any (array[
      'menunggu_pembayaran>menunggu_konfirmasi', 'menunggu_pembayaran>dibayar', 'menunggu_pembayaran>dibatalkan',
      'menunggu_konfirmasi>dibayar', 'menunggu_konfirmasi>menunggu_pembayaran',
      'dibayar>siap_dikirim', 'dibayar>dibatalkan',
      'siap_dikirim>dikirim', 'siap_dikirim>dibatalkan',
      'dikirim>selesai', 'dikirim>gagal_antar',
      'gagal_antar>dibayar', 'gagal_antar>dibatalkan'])) then
      raise exception 'Status pesanan tidak boleh berubah dari % ke %', old.status, new.status;
    end if;
  end if;
  insert into airho.order_status_history (order_id, from_status, to_status)
  values (new.id, case when tg_op = 'UPDATE' then old.status end, new.status);
  return new;
end $$;
create trigger jaga_status_pesanan after insert or update of status on orders
  for each row execute function jaga_status_pesanan();

-- STOK -------------------------------------------------------------------

-- Stok hanya berubah lewat tabel ini. Stok ditahan saat pesanan dibuat dan dikembalikan saat batal.
create table stock_movements (
  id bigint generated always as identity primary key,
  variant_id uuid not null references variants,
  delta integer not null check (delta <> 0),
  reason stock_reason not null,
  note text,
  order_id uuid references orders,
  user_id uuid references users,
  idempotency_key uuid unique,
  at timestamptz not null default now(),
  check (reason = 'penyesuaian' or order_id is not null),
  check (reason <> 'penyesuaian' or (user_id is not null and note is not null))
);
create index on stock_movements (variant_id, at desc);
create unique index on stock_movements (order_id, variant_id, reason) where reason in ('pesanan', 'pesanan_batal');
create function terapkan_stok() returns trigger language plpgsql as $$
begin
  update airho.variants set stock = stock + new.delta where id = new.variant_id;
  return null;
end $$;
create trigger terapkan_stok after insert on stock_movements for each row execute function terapkan_stok();
create trigger tetap before update or delete on stock_movements for each row execute function tolak_perubahan();

create function jaga_stok() returns trigger language plpgsql as $$
begin
  if pg_trigger_depth() < 2 then
    raise exception 'Ubah stok lewat stock_movements';
  end if;
  return new;
end $$;
create trigger jaga_stok_ubah before update of stock on variants for each row
  when (old.stock is distinct from new.stock) execute function jaga_stok();
create trigger jaga_stok_baru before insert on variants for each row
  when (new.stock <> 0) execute function jaga_stok();

-- PEMBAYARAN -------------------------------------------------------------

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders,
  method payment_method not null,
  status payment_status not null default 'menunggu',
  amount bigint not null check (amount > 0),
  fee bigint not null default 0 check (fee >= 0),
  provider_ref text unique,
  qr_string text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  check ((status = 'lunas') = (paid_at is not null))
);
create unique index satu_pembayaran_lunas on payments (order_id) where status = 'lunas';

create table payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders,
  upload_id uuid not null unique references uploads,
  accepted boolean,
  rejection_reason text,
  reviewed_by uuid references users,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((accepted is null) = (reviewed_by is null) and (accepted is null) = (reviewed_at is null)),
  check (accepted is distinct from false or rejection_reason is not null)
);
create unique index satu_bukti_menunggu on payment_proofs (order_id) where accepted is null;

create table webhook_events (
  provider text not null,
  event_id text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  primary key (provider, event_id)
);

-- PENGIRIMAN -------------------------------------------------------------

-- Baris dibuat sebelum memanggil Biteship, jadi dua klik Cetak resi tidak membuat dua resi.
create table shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders,
  attempt smallint not null default 1 check (attempt >= 1),
  courier text not null,
  service text not null,
  waybill text,
  biteship_order_id text unique,
  printed_by uuid references users,
  printed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, attempt),
  unique (courier, waybill)
);
create table shipment_events (
  shipment_id uuid not null references shipments,
  at timestamptz not null,
  description text not null,
  primary key (shipment_id, at, description)
);

-- REFUND -----------------------------------------------------------------

create table refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders,
  amount bigint not null check (amount > 0),
  include_shipping boolean not null,
  reason text not null,
  status refund_status not null default 'menunggu',
  requested_by uuid not null references users,
  reviewed_by uuid references users,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  unique (id, order_id),
  check ((status = 'menunggu') = (reviewed_by is null) and (status = 'menunggu') = (reviewed_at is null))
);
create index on refunds (status, created_at);
create table refund_items (
  refund_id uuid not null,
  order_id uuid not null,
  order_item_id uuid not null,
  qty integer not null check (qty > 0),
  primary key (refund_id, order_item_id),
  foreign key (refund_id, order_id) references refunds (id, order_id),
  foreign key (order_item_id, order_id) references order_items (id, order_id)
);
create table refund_uploads (
  refund_id uuid not null references refunds,
  upload_id uuid not null references uploads,
  primary key (refund_id, upload_id)
);

-- KEUANGAN ---------------------------------------------------------------

create table ledger_entries (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  direction direction not null,
  store ledger_store not null,
  category ledger_category not null,
  amount bigint not null check (amount > 0),
  note text not null default '',
  order_id uuid references orders,
  refund_id uuid references refunds,
  reverses_id uuid unique references ledger_entries,
  recorded_by uuid references users,
  idempotency_key uuid unique,
  check ((category = 'koreksi') = (reverses_id is not null)),
  check (category <> 'penjualan' or (direction = 'masuk' and order_id is not null)),
  check (category <> 'refund' or (direction = 'keluar' and refund_id is not null))
);
create index on ledger_entries (at, store);
create unique index uang_masuk_sekali on ledger_entries (order_id, store, category)
  where direction = 'masuk' and category in ('penjualan', 'ongkir');
create trigger tetap before update or delete on ledger_entries for each row execute function tolak_perubahan();

create function jaga_koreksi() returns trigger language plpgsql as $$
declare asal airho.ledger_entries;
begin
  select * into asal from airho.ledger_entries where id = new.reverses_id;
  if asal.category = 'koreksi' or asal.amount <> new.amount or asal.store <> new.store or asal.direction = new.direction then
    raise exception 'Koreksi harus membalik satu catatan asli dengan toko dan jumlah yang sama';
  end if;
  return new;
end $$;
create trigger jaga_koreksi before insert on ledger_entries for each row
  when (new.reverses_id is not null) execute function jaga_koreksi();

-- CATATAN TINDAKAN DAN ANTREAN PESAN --------------------------------------

create table audit_logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid references users,
  action text not null,
  target text not null,
  detail jsonb not null default '{}'
);
create index on audit_logs (at desc);
create trigger tetap before update or delete on audit_logs for each row execute function tolak_perubahan();

create table outbox (
  id bigint generated always as identity primary key,
  channel text not null check (channel in ('telegram', 'email')),
  recipient text not null,
  payload jsonb not null,
  send_after timestamptz not null default now(),
  sent_at timestamptz,
  attempts smallint not null default 0,
  last_error text
);
create index on outbox (send_after) where sent_at is null;
