-- Hada Dalbo — security & data-integrity hardening (audit 2026-12-26)
-- Non-destructive: replaces overly permissive RLS policies, adds ownership checks,
-- server-side order/refund integrity triggers, storage upload restrictions and indexes.
-- Project ref: kjkvfhdtwkcrnbtrpsbi

-- ============================================================================
-- 1. PRODUCTS: remove anonymous/authenticated write policies, hide hidden rows
-- ============================================================================
drop policy if exists "allow update products" on public.products;
drop policy if exists "allow_insert_products_temp" on public.products;
drop policy if exists "public_read_products" on public.products;
drop policy if exists "Public read products" on public.products;

create policy "Public read visible products" on public.products
  for select to anon, authenticated
  using (is_hidden = false);

-- "Admin manage products" (FOR ALL TO authenticated) is kept: admins can still
-- read hidden rows and insert/update/delete products.

-- ============================================================================
-- 2. ORDERS: server-authoritative pricing, totals, status & ownership
-- ============================================================================
drop policy if exists "Customers create own orders" on public.orders;
create policy "Customers create own orders" on public.orders
  for insert to authenticated
  with check (user_id = (select auth.uid()) and customer_id = (select auth.uid()));

drop policy if exists "Customers read own orders" on public.orders;
create policy "Customers read own orders" on public.orders
  for select to authenticated
  using (customer_id = (select auth.uid()) or user_id = (select auth.uid()));

create or replace function public.enforce_order_integrity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_item jsonb;
  v_product record;
  v_qty integer;
  v_unit_price numeric;
  v_wholesale_applied boolean;
  v_line_total numeric;
  v_rate numeric;
  v_commission numeric;
  v_net numeric;
  v_items jsonb := '[]'::jsonb;
  v_subtotal numeric := 0;
  v_seller_name text;
  v_new_stock integer;
  v_payment text;
  v_delivery_fee numeric := 2.00; -- flat delivery fee (matches storefront default)
begin
  if v_uid is null then
    raise exception 'Fadlan marka hore soo gal akoonkaaga.' using errcode = '42501';
  end if;

  if new.items is null
     or jsonb_typeof(new.items) <> 'array'
     or jsonb_array_length(new.items) = 0 then
    raise exception 'Gaadhigaagu waa madhan yahay.' using errcode = '22023';
  end if;

  if btrim(coalesce(new.customer_name, '')) = '' then
    raise exception 'Fadlan geli magacaaga.' using errcode = '22023';
  end if;
  if btrim(coalesce(new.customer_phone, '')) = '' then
    raise exception 'Fadlan geli lambarka telefoonka.' using errcode = '22023';
  end if;
  if btrim(coalesce(new.delivery_address, '')) = '' then
    raise exception 'Fadlan geli goobta la geynayo.' using errcode = '22023';
  end if;
  if btrim(coalesce(new.delivery_city, '')) not in ('Hargeisa', 'Borama', 'Burco') then
    raise exception 'Magaalada la dooray ma saxna.' using errcode = '22023';
  end if;

  v_payment := lower(btrim(coalesce(new.payment_method, '')));
  if v_payment like '%cash%' then
    v_payment := 'Cash on Delivery';
  elsif v_payment like '%edahab%' then
    v_payment := 'Mobile Money (eDahab)';
  elsif v_payment like '%zaad%' then
    v_payment := 'Mobile Money (Zaad)';
  else
    v_payment := 'Mobile Money';
  end if;

  for v_item in select value from jsonb_array_elements(new.items)
  loop
    if jsonb_typeof(v_item) <> 'object' then
      raise exception 'Alaabta dalabku ma saxna.' using errcode = '22023';
    end if;

    begin
      v_qty := (v_item ->> 'quantity')::integer;
    exception when others then
      raise exception 'Tirada alaabta ma saxna.' using errcode = '22023';
    end;

    if v_qty is null or v_qty < 1 or v_qty > 100000 then
      raise exception 'Tirada alaabta ma saxna.' using errcode = '22023';
    end if;

    begin
      select p.id, p.name_so, p.seller_id, p.category_id, p.retail_price, p.wholesale_price,
             p.min_wholesale_qty, p.stock_qty, p.is_hidden, p.status
        into v_product
        from public.products p
       where p.id = (v_item ->> 'product_id')::bigint
         for update;
    exception when others then
      raise exception 'Alaabta la xushay lama helin.' using errcode = '22023';
    end;

    if not found then
      raise exception 'Alaabta la xushay lama helin.' using errcode = '22023';
    end if;

    if v_product.is_hidden or v_product.status <> 'available' then
      raise exception 'Alaabta "%" hadda lama helin karo.', v_product.name_so using errcode = '22023';
    end if;

    if v_product.stock_qty < v_qty then
      raise exception 'Kaydka ku filan ma jiro alaabta "%" (hadda: %).',
        v_product.name_so, v_product.stock_qty using errcode = '22023';
    end if;

    if v_product.wholesale_price is not null
       and v_product.min_wholesale_qty is not null
       and v_qty >= v_product.min_wholesale_qty then
      v_unit_price := v_product.wholesale_price;
      v_wholesale_applied := true;
    else
      v_unit_price := v_product.retail_price;
      v_wholesale_applied := false;
    end if;

    v_unit_price := round(v_unit_price, 2);
    v_line_total := round(v_unit_price * v_qty, 2);

    select c.default_commission_pct
      into v_rate
      from public.categories c
     where c.id = v_product.category_id;
    if v_rate is null then
      v_rate := 10;
    end if;
    v_rate := greatest(0, least(v_rate, 100));

    v_commission := round(v_line_total * v_rate / 100, 2);
    v_net := round(v_line_total - v_commission, 2);

    select coalesce(s.shop_name, 'Hada Dalbo')
      into v_seller_name
      from public.sellers s
     where s.id = v_product.seller_id;
    if v_seller_name is null then
      v_seller_name := 'Hada Dalbo';
    end if;

    update public.products
       set stock_qty = stock_qty - v_qty,
           status = case when stock_qty - v_qty <= 0 then 'out_of_stock' else status end,
           updated_at = now()
     where id = v_product.id
       and stock_qty >= v_qty
    returning stock_qty into v_new_stock;

    if not found then
      raise exception 'Kaydka ku filan ma jiro alaabta "%".', v_product.name_so using errcode = '22023';
    end if;

    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'product_id', v_product.id::text,
      'name', v_product.name_so,
      'product_name', v_product.name_so,
      'quantity', v_qty,
      'price', v_unit_price,
      'unit_price', v_unit_price,
      'line_total', v_line_total,
      'seller_id', v_product.seller_id::text,
      'shop_name', v_seller_name,
      'category_id', v_product.category_id::text,
      'is_wholesale_applied', v_wholesale_applied,
      'commission_rate', v_rate,
      'commission_amount', v_commission,
      'seller_net', v_net
    ));

    v_subtotal := v_subtotal + v_line_total;
  end loop;

  v_subtotal := round(v_subtotal, 2);

  new.customer_id := v_uid;
  new.user_id := v_uid;
  new.customer_name := left(btrim(coalesce(new.customer_name, '')), 120);
  new.customer_phone := left(btrim(coalesce(new.customer_phone, '')), 30);
  new.delivery_city := btrim(new.delivery_city);
  new.delivery_address := left(btrim(coalesce(new.delivery_address, '')), 500);
  new.city := new.delivery_city;
  new.address := new.delivery_address;
  new.delivery_instructions := left(btrim(coalesce(new.delivery_instructions, '')), 500);
  new.payment_method := v_payment;
  new.items := v_items;
  new.subtotal := v_subtotal;
  new.delivery_fee := v_delivery_fee;
  new.total_amount := round(v_subtotal + v_delivery_fee, 2);
  new.status := 'Sugaya';
  new.escrow_status := 'Held';
  new.refund_status := 'None';
  new.refund_reason := null;
  new.refund_requested_at := null;
  new.refunded_at := null;
  new.order_code := 'HD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  new.created_at := now();
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists enforce_order_integrity on public.orders;
create trigger enforce_order_integrity
  before insert on public.orders
  for each row execute function public.enforce_order_integrity();

revoke all on function public.enforce_order_integrity() from public, anon, authenticated;

-- ============================================================================
-- 3. REFUND REQUESTS: ownership, pending-only creation, atomic admin decisions
-- ============================================================================
drop policy if exists "Customers create own refund requests" on public.refund_requests;
drop policy if exists "refund_requests_insert_own_pending" on public.refund_requests;

create policy "Customers create own pending refund requests" on public.refund_requests
  for insert to authenticated
  with check (
    customer_id = (select auth.uid())
    and status = 'Pending'
    and policy_accepted = true
  );

drop policy if exists "Customers read own refund requests" on public.refund_requests;
create policy "Customers read own refund requests" on public.refund_requests
  for select to authenticated
  using (customer_id = (select auth.uid()));

create or replace function public.handle_refund_request_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_order record;
  v_reason text;
  v_details text;
  v_evidence text;
  v_expected_prefix text;
begin
  if v_uid is null then
    raise exception 'Fadlan marka hore soo gal akoonkaaga.' using errcode = '42501';
  end if;

  v_reason := btrim(coalesce(new.reason, ''));
  if v_reason = '' then
    raise exception 'Fadlan dooro sababta aad refund-ka u codsanayso.' using errcode = '22023';
  end if;
  v_details := left(btrim(coalesce(new.details, '')), 2000);
  v_evidence := nullif(btrim(coalesce(new.evidence_url, '')), '');

  select * into v_order
    from public.orders
   where id = new.order_id
     for update;
  if not found then
    raise exception 'Dalabka lama helin.' using errcode = '22023';
  end if;

  if v_order.user_id is distinct from v_uid and v_order.customer_id is distinct from v_uid then
    raise exception 'Dalabkan ma aha dalabkaaga.' using errcode = '42501';
  end if;

  if v_order.status in ('La Joojiyay', 'La Joojiyey', 'Cancelled') then
    raise exception 'Dalab la joojiyay lama codsan karo refund.' using errcode = '22023';
  end if;

  if coalesce(v_order.refund_status, 'None') <> 'None' then
    raise exception 'Dalabkan hore ayaa loo codsaday refund ama waa la xalliyay.' using errcode = '22023';
  end if;

  -- Evidence (when supplied) must be an uploaded file inside this user's own refund-evidence folder.
  v_expected_prefix := 'https://kjkvfhdtwkcrnbtrpsbi.supabase.co/storage/v1/object/public/refund-evidence/' || v_uid::text || '/';
  if v_evidence is not null and (
       v_evidence not like v_expected_prefix || '%'
       or v_evidence like '%..%'
       or length(v_evidence) > 600
     ) then
    raise exception 'Caddaynta sawirku ma saxna.' using errcode = '22023';
  end if;

  new.customer_id := v_uid;
  new.status := 'Pending';
  new.reason := left(v_reason, 200);
  new.details := v_details;
  new.policy_accepted := true;
  new.evidence_url := v_evidence;
  new.has_valid_defect := false;
  new.return_fee_deducted := 0;
  new.net_refund_amount := null;
  new.admin_note := null;
  new.approved_by := null;
  new.order_code := v_order.order_code;
  new.created_at := now();
  new.updated_at := now();

  update public.orders
     set refund_status = 'Requested',
         refund_reason = left(v_reason, 200),
         refund_requested_at = now(),
         updated_at = now()
   where id = v_order.id;

  return new;
end;
$$;

create or replace function public.handle_refund_request_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_order record;
  v_fee numeric;
begin
  if v_uid is null
     or not exists (select 1 from public.admin_users au where au.user_id = v_uid) then
    raise exception 'Akoonkan ma laha xuquuq Maamul.' using errcode = '42501';
  end if;

  -- Linkage & customer-supplied content are immutable after creation.
  new.order_id := old.order_id;
  new.order_code := old.order_code;
  new.customer_id := old.customer_id;
  new.created_at := old.created_at;
  new.reason := old.reason;
  new.details := old.details;
  new.policy_accepted := old.policy_accepted;
  new.evidence_url := old.evidence_url;
  new.has_valid_defect := old.has_valid_defect;
  new.updated_at := now();

  if old.status <> 'Pending' then
    raise exception 'Codsigan refund hore ayaa loo xalliyay; lama beddeli karo.' using errcode = '22023';
  end if;

  select * into v_order
    from public.orders
   where id = old.order_id
     for update;
  if not found then
    raise exception 'Dalabka lama helin.' using errcode = '22023';
  end if;

  if new.status = 'Refunded' then
    v_fee := coalesce(new.return_fee_deducted, 0);
    if v_fee < 0 then
      raise exception 'Khidmadda la jarayo waa inay noqotaa 0 ama ka badan.' using errcode = '22023';
    end if;
    if v_fee > v_order.total_amount then
      raise exception 'Khidmadda la jarayo kama badnaan karto wadarta dalabka.' using errcode = '22023';
    end if;

    new.return_fee_deducted := round(v_fee, 2);
    new.net_refund_amount := round(v_order.total_amount - round(v_fee, 2), 2);
    new.approved_by := v_uid;

    update public.orders
       set status = 'La Joojiyay',
           escrow_status = 'Refunded',
           refund_status = 'Refunded',
           refunded_at = now(),
           updated_at = now()
     where id = v_order.id;
  elsif new.status = 'Rejected' then
    new.return_fee_deducted := 0;
    new.net_refund_amount := null;
    new.approved_by := v_uid;

    update public.orders
       set refund_status = 'Rejected',
           updated_at = now()
     where id = v_order.id;
  else
    raise exception 'Xaaladda refund-ka ma saxna.' using errcode = '22023';
  end if;

  return new;
end;
$$;

drop trigger if exists handle_refund_request_insert on public.refund_requests;
create trigger handle_refund_request_insert
  before insert on public.refund_requests
  for each row execute function public.handle_refund_request_insert();

drop trigger if exists handle_refund_request_update on public.refund_requests;
create trigger handle_refund_request_update
  before update on public.refund_requests
  for each row execute function public.handle_refund_request_update();

revoke all on function public.handle_refund_request_insert() from public, anon, authenticated;
revoke all on function public.handle_refund_request_update() from public, anon, authenticated;

-- ============================================================================
-- 4. STORAGE: admin-only media uploads for the real bucket, scoped evidence uploads
-- ============================================================================
update storage.buckets
   set file_size_limit = 10485760,
       allowed_mime_types = array['image/*']
 where id = 'refund-evidence';

drop policy if exists "Authenticated upload refund evidence" on storage.objects;
drop policy if exists "Authenticated upload own refund evidence" on storage.objects;
create policy "Authenticated upload own refund evidence" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'refund-evidence'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "Public read hadda-dalbo-media" on storage.objects;
create policy "Public read hadda-dalbo-media" on storage.objects
  for select to public
  using (bucket_id = 'hadda-dalbo-media');

drop policy if exists "Admins upload hadda-dalbo-media" on storage.objects;
create policy "Admins upload hadda-dalbo-media" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hadda-dalbo-media'
    and exists (select 1 from public.admin_users au where au.user_id = (select auth.uid()))
  );

drop policy if exists "Admins update hadda-dalbo-media" on storage.objects;
create policy "Admins update hadda-dalbo-media" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'hadda-dalbo-media'
    and exists (select 1 from public.admin_users au where au.user_id = (select auth.uid()))
  )
  with check (
    bucket_id = 'hadda-dalbo-media'
    and exists (select 1 from public.admin_users au where au.user_id = (select auth.uid()))
  );

drop policy if exists "Admins delete hadda-dalbo-media" on storage.objects;
create policy "Admins delete hadda-dalbo-media" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hadda-dalbo-media'
    and exists (select 1 from public.admin_users au where au.user_id = (select auth.uid()))
  );

-- ============================================================================
-- 5. Reduce exposed SECURITY DEFINER surface (Supabase event-trigger helper)
-- ============================================================================
revoke all on function public.rls_auto_enable() from public, anon, authenticated;

-- ============================================================================
-- 6. Indexes for foreign keys used by RLS checks and app queries
-- ============================================================================
create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_refund_requests_order_id on public.refund_requests (order_id);
create index if not exists idx_refund_requests_customer_id on public.refund_requests (customer_id);
create index if not exists idx_product_images_product_id on public.product_images (product_id);
create index if not exists idx_order_items_order_id on public.order_items (order_id);
create index if not exists idx_order_items_product_id on public.order_items (product_id);
create index if not exists idx_order_items_seller_id on public.order_items (seller_id);
create index if not exists idx_seller_ledger_order_id on public.seller_ledger (order_id);
-- (seller_id is already covered by the pre-existing idx_ledger_seller index)
create index if not exists idx_deliveries_driver_id on public.deliveries (driver_id);
create index if not exists idx_categories_parent_id on public.categories (parent_id);
create index if not exists idx_sellers_user_id on public.sellers (user_id);
