-- ============================================================================
-- LEGACY BASELINE ONLY — DO NOT RUN THIS FILE AGAINST THE LIVE PROJECT.
-- The production database has evolved beyond this baseline (numeric ids,
-- name_so/description_so, stock_qty/is_hidden, refund_requests.order_code, ...).
-- Several prototype policies below (customers/sellers/orders) were later
-- replaced in production. The authoritative security & data-integrity
-- definitions live in supabase/migrations/ (see 20261226090000_security_audit_fixes.sql:
-- server-side order pricing trigger, refund integrity triggers, admin-only
-- product writes, scoped storage uploads). Regenerate this baseline from the
-- live schema before using it to bootstrap a new environment.
-- ============================================================================
-- Hada Dalbo Marketplace Schema for Supabase (PostgreSQL)
-- Run this script once in Supabase Dashboard -> SQL Editor.

create table if not exists public.app_settings (
  id text primary key default 'default',
  whatsapp_number text not null default '+252634617742',
  support_phone text not null default '+252634617742',
  support_email text not null default 'taageero@hadadalbo.so',
  return_shipping_fee numeric not null default 1.00,
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id, whatsapp_number, support_phone, support_email, return_shipping_fee)
values ('default', '+252634617742', '+252634617742', 'taageero@hadadalbo.so', 1.00)
on conflict (id) do nothing;

create table if not exists public.categories (
  id text primary key,
  name text not null,
  short_name text not null,
  description text not null default '',
  commission_override numeric
);

create table if not exists public.sellers (
  id text primary key,
  owner_name text not null,
  shop_name text not null,
  phone text not null,
  city text not null,
  address text not null default '',
  joined_at text not null,
  verified boolean not null default true,
  shop_image_url text
);

create table if not exists public.products (
  id text primary key,
  name text not null,
  category_id text references public.categories(id) on delete set null,
  comparison_group_id text,
  comparison_group_label text,
  description text not null default '',
  image_url text,
  visual_key text,
  retail_price numeric not null,
  wholesale_price numeric,
  min_wholesale_qty integer not null default 1,
  original_price numeric,
  stock integer not null default 0,
  seller_id text references public.sellers(id) on delete set null,
  location text not null,
  status text not null default 'Available',
  hidden boolean not null default false,
  is_featured boolean not null default false,
  is_new_arrival boolean not null default false,
  is_special_offer boolean not null default false,
  created_at text not null
);

create table if not exists public.drivers (
  id text primary key,
  name text not null,
  phone text not null,
  city text not null,
  vehicle text not null
);

create table if not exists public.orders (
  id text primary key,
  customer_name text not null,
  customer_phone text not null,
  city text not null,
  delivery_address text not null,
  delivery_instructions text not null default '',
  payment_method text not null,
  mobile_provider text,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null,
  delivery_fee numeric not null,
  total_amount numeric not null,
  status text not null default 'Pending',
  escrow_status text not null default 'Held',
  driver_id text references public.drivers(id) on delete set null,
  payout_status text not null default 'Pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payouts (
  id text primary key,
  seller_id text references public.sellers(id) on delete set null,
  shop_name text not null,
  amount numeric not null,
  method text not null,
  reference text not null,
  paid_at text not null,
  order_ids jsonb not null default '[]'::jsonb
);

-- Create public Storage bucket for gallery images (product photos & shop logos)
insert into storage.buckets (id, name, public)
values ('hada-dalbo-media', 'hada-dalbo-media', true)
on conflict (id) do nothing;

-- Enable Row Level Security (RLS)
alter table public.app_settings enable row level security;
alter table public.categories enable row level security;
alter table public.sellers enable row level security;
alter table public.products enable row level security;
alter table public.drivers enable row level security;
alter table public.orders enable row level security;
alter table public.payouts enable row level security;

-- Prototype policies (replace write policies with auth.role() = 'authenticated'
-- and admin checks before going live in production).
drop policy if exists "allow_all_app_settings" on public.app_settings;
drop policy if exists "public_read_app_settings" on public.app_settings;
create policy "public_read_app_settings" on public.app_settings
  for select using (true);

drop policy if exists "admin_manage_app_settings" on public.app_settings;
create policy "admin_manage_app_settings" on public.app_settings
  for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

drop policy if exists "allow_all_categories" on public.categories;
create policy "allow_all_categories" on public.categories for all using (true) with check (true);

drop policy if exists "allow_all_sellers" on public.sellers;
create policy "allow_all_sellers" on public.sellers for all using (true) with check (true);

-- Admin allowlist table linked to Supabase Auth users
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

drop policy if exists "admin_read_own_row" on public.admin_users;
create policy "admin_read_own_row" on public.admin_users
  for select to authenticated
  using (user_id = auth.uid());

-- Admin-only policies for products (public can freely read visible products)
drop policy if exists "allow_all_products" on public.products;
drop policy if exists "public_read_products" on public.products;
create policy "public_read_products" on public.products
  for select using (hidden = false);

drop policy if exists "authenticated_manage_products" on public.products;
drop policy if exists "admin_manage_products" on public.products;
create policy "admin_manage_products" on public.products
  for all to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

drop policy if exists "allow_all_drivers" on public.drivers;
create policy "allow_all_drivers" on public.drivers for all using (true) with check (true);

drop policy if exists "allow_all_orders" on public.orders;
create policy "allow_all_orders" on public.orders for all using (true) with check (true);

drop policy if exists "allow_all_payouts" on public.payouts;
create policy "allow_all_payouts" on public.payouts for all using (true) with check (true);

drop policy if exists "public_read_hada_dalbo_media" on storage.objects;
create policy "public_read_hada_dalbo_media" on storage.objects
  for select using (bucket_id = 'hada-dalbo-media');

drop policy if exists "public_insert_hada_dalbo_media" on storage.objects;
drop policy if exists "authenticated_insert_hada_dalbo_media" on storage.objects;
create policy "authenticated_insert_hada_dalbo_media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hada-dalbo-media'
    and exists (select 1 from public.admin_users where user_id = auth.uid())
  );

drop policy if exists "public_update_hada_dalbo_media" on storage.objects;
drop policy if exists "authenticated_update_hada_dalbo_media" on storage.objects;
create policy "authenticated_update_hada_dalbo_media" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'hada-dalbo-media'
    and exists (select 1 from public.admin_users where user_id = auth.uid())
  );

-- Refund Requests & Safe Order Refund Columns
alter table public.orders
  add column if not exists refund_status text not null default 'None',
  add column if not exists refund_reason text,
  add column if not exists refund_requested_at timestamptz,
  add column if not exists refunded_at timestamptz;

create table if not exists public.refund_requests (
  id bigserial primary key,
  order_id bigint not null references public.orders(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  reason text not null,
  details text not null default '',
  policy_accepted boolean not null default false,
  evidence_url text,
  return_fee_deducted numeric not null default 0,
  net_refund_amount numeric,
  status text not null default 'Pending',
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.refund_requests enable row level security;

drop policy if exists "customers_insert_own_refund_requests" on public.refund_requests;
create policy "customers_insert_own_refund_requests" on public.refund_requests
  for insert to authenticated
  with check (customer_id = auth.uid());

drop policy if exists "customers_read_own_refund_requests" on public.refund_requests;
create policy "customers_read_own_refund_requests" on public.refund_requests
  for select to authenticated
  using (
    customer_id = auth.uid()
    or exists (select 1 from public.admin_users where user_id = auth.uid())
  );

drop policy if exists "admin_manage_refund_requests" on public.refund_requests;
create policy "admin_manage_refund_requests" on public.refund_requests
  for update to authenticated
  using (exists (select 1 from public.admin_users where user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users where user_id = auth.uid()));

