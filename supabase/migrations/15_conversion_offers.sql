create table public.conversion_offers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 90),
  kind text not null check (kind in ('volume','cross_sell','sticky','section','story')),
  body_text text check (length(body_text) between 1 and 2000),
  video_url text check (length(video_url) <= 1800 and video_url ~ '^https://[^[:space:]]+$'),
  min_quantity integer,
  discount_percent integer,
  extra_product_id uuid references public.products(id) on delete cascade,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  constraint conversion_offer_shape check (
    (kind = 'volume' and min_quantity is not null and min_quantity between 2 and 100
      and discount_percent is not null and discount_percent between 1 and 90 and extra_product_id is null)
    or (kind = 'cross_sell' and extra_product_id is not null and extra_product_id <> product_id
      and min_quantity is null and discount_percent is null)
    or (kind in ('sticky','section','story') and min_quantity is null and discount_percent is null and extra_product_id is null)
  ),
  check ((kind = 'section') = (body_text is not null)),
  check ((kind = 'story') = (video_url is not null))
);
create index conversion_offers_store on public.conversion_offers(store_id, published);
create unique index conversion_volume_tier on public.conversion_offers(product_id, min_quantity)
  where published and kind = 'volume';
create unique index conversion_extra on public.conversion_offers(product_id, extra_product_id)
  where published and kind = 'cross_sell';
create unique index conversion_sticky on public.conversion_offers(product_id)
  where published and kind = 'sticky';

create function public.validate_conversion_offer() returns trigger
language plpgsql set search_path = public as $$
begin
  if not exists (select 1 from products where id = new.product_id and store_id = new.store_id)
    or (new.extra_product_id is not null and not exists
      (select 1 from products where id = new.extra_product_id and store_id = new.store_id)) then
    raise exception 'Les articles doivent appartenir à cette boutique.';
  end if;
  return new;
end;
$$;
create trigger conversion_offer_products before insert or update on public.conversion_offers
  for each row execute function public.validate_conversion_offer();
alter table public.conversion_offers enable row level security;
grant select on public.conversion_offers to anon, authenticated;
grant insert, update, delete on public.conversion_offers to authenticated;
grant select on public.conversion_offers to service_role;
create policy conversion_public on public.conversion_offers for select to anon, authenticated
  using (published and exists (select 1 from public.stores s where s.id = conversion_offers.store_id and s.status = 'active'));
create policy conversion_owner on public.conversion_offers for all to authenticated
  using (exists (select 1 from public.stores s where s.id = conversion_offers.store_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.stores s where s.id = conversion_offers.store_id and s.user_id = auth.uid()));

alter table public.orders add column conversion_session_id text unique,
  add column order_currency text, add column checkout_fingerprint text;

-- La fonction Edge calcule les lignes. Insertion et réservations forment une transaction.
create function public.reserve_store_checkout(p_store uuid, p_key text, p_fingerprint text,
  p_customer jsonb, p_lines jsonb, p_shipping numeric, p_currency text, p_session text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_order uuid;
  v_line jsonb;
  v_subtotal numeric;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));
  select id into v_order from orders where idempotency_key = p_key and store_id = p_store
    and checkout_fingerprint = p_fingerprint and conversion_session_id is not distinct from p_session;
  if found then return v_order; end if;
  select sum((value->>'total')::numeric) into v_subtotal from jsonb_array_elements(p_lines);
  for v_line in select value from jsonb_array_elements(p_lines) order by value->>'product_id'
  loop
    update products set stock = stock - (v_line->>'quantity')::integer
      where id = (v_line->>'product_id')::uuid and store_id = p_store and status = 'active'
        and stock >= (v_line->>'quantity')::integer;
    if not found then raise exception 'Stock insuffisant'; end if;
  end loop;
  insert into orders(store_id,idempotency_key,checkout_fingerprint,customer_name,customer_email,customer_address,
    items,subtotal,shipping,total,order_currency,status,payment_status,payment_mode,conversion_session_id)
    values(p_store,p_key,p_fingerprint,p_customer->>'name',p_customer->>'email',coalesce(p_customer->>'address',''),
      p_lines,v_subtotal,p_shipping,v_subtotal+p_shipping,p_currency,
      case when p_session is null then 'confirmed' else 'pending' end,
      case when p_session is null then 'paid' else 'pending' end,
      case when p_session is null or left(p_session,8) = 'cs_test_' then 'test' else 'live' end,p_session)
    returning id into v_order;
  return v_order;
end;
$$;
revoke all on function public.reserve_store_checkout(uuid,text,text,jsonb,jsonb,numeric,text,text) from public, anon, authenticated;
grant execute on function public.reserve_store_checkout(uuid,text,text,jsonb,jsonb,numeric,text,text) to service_role;

create function public.finish_store_checkout(p_session text, p_paid boolean, p_minor bigint, p_currency text, p_payment text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_line jsonb;
begin
  select * into v_order from orders where conversion_session_id = p_session for update;
  if not found or v_order.payment_status <> 'pending' then return; end if;
  if p_paid then
    if lower(v_order.order_currency) is distinct from lower(p_currency) or
      round(v_order.total * case when upper(v_order.order_currency) = 'JPY' then 1 else 100 end) is distinct from p_minor then
      raise exception 'Montant du paiement incohérent';
    end if;
    update orders set payment_status='paid', status='confirmed', stripe_payment_id=p_payment where id=v_order.id;
  else
    for v_line in select value from jsonb_array_elements(v_order.items) order by value->>'product_id'
    loop
      update products set stock=stock+(v_line->>'quantity')::integer where id=(v_line->>'product_id')::uuid;
    end loop;
    update orders set payment_status='failed', status='cancelled' where id=v_order.id;
  end if;
end;
$$;
revoke all on function public.finish_store_checkout(text,boolean,bigint,text,text) from public, anon, authenticated;
grant execute on function public.finish_store_checkout(text,boolean,bigint,text,text) to service_role;

-- Montants nets des articles associés à une remise, dans la devise de la commande.
create function public.conversion_volume_results(p_store uuid)
returns table(offer_id text, title text, currency text, orders_count bigint, net_sales numeric, savings numeric)
language sql stable security invoker set search_path = public as $$
  select line->>'offer_id', max(line->>'offer_title'), o.order_currency, count(distinct o.id),
    sum((line->>'total')::numeric), sum((line->>'discount')::numeric)
  from public.orders o
  join public.stores s on s.id = o.store_id and s.user_id = auth.uid()
  cross join lateral jsonb_array_elements(o.items) line
  where o.store_id = p_store and o.created_at >= now() - interval '30 days'
    and o.payment_mode = 'live' and o.payment_status = 'paid'
    and o.status not in ('cancelled', 'refunded') and line->>'offer_id' is not null
  group by line->>'offer_id', o.order_currency;
$$;
revoke all on function public.conversion_volume_results(uuid) from public, anon;
grant execute on function public.conversion_volume_results(uuid) to authenticated;
