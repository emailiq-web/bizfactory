-- =============================================================
-- 01_app_compat.sql
-- Réconciliation entre le schéma déployé et ce que l'application
-- attend réellement (colonnes, contraintes, policies, tables,
-- vues). Script 100 % idempotent : peut être rejoué sans risque.
-- =============================================================

-- =============================================================
-- 1. Helpers
-- =============================================================
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Renseigne automatiquement activated_by / activated_at quand une clé
-- est créée ou passe à l'état actif. Indispensable : PostgREST renvoie la
-- ligne insérée (RETURNING) et la policy de select doit alors la voir.
create or replace function public.handle_license_key_activation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('active', 'activated') then
    if new.activated_by is null then
      new.activated_by := auth.uid()::text;
    end if;
    if new.activated_at is null then
      new.activated_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_license_key_activation on public.license_keys;
create trigger trg_license_key_activation
  before insert or update on public.license_keys
  for each row execute function public.handle_license_key_activation();

-- =============================================================
-- 2. Contraintes / colonnes manquantes
-- =============================================================
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('user', 'admin', 'free', 'starter', 'pro', 'enterprise', 'ressel'));

alter table public.purchases drop constraint if exists purchases_status_check;
alter table public.purchases add constraint purchases_status_check
  check (status in ('completed', 'pending', 'trialing', 'failed', 'refunded'));
alter table public.purchases alter column user_id set default auth.uid();

alter table public.license_keys drop constraint if exists license_keys_status_check;
alter table public.license_keys add constraint license_keys_status_check
  check (status in ('available', 'activated', 'active', 'pending', 'expired', 'revoked'));

-- Le front insère des clés sans fournir `key` : on génère la valeur côté base.
alter table public.license_keys alter column key set default (
  'BF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
       || '-' || upper(substr(md5(random()::text), 1, 6))
       || '-' || upper(substr(md5(random()::text), 7, 6))
);

alter table public.orders add column if not exists items jsonb not null default '[]'::jsonb;

alter table public.activity_logs alter column user_email set default '';
alter table public.activity_logs alter column user_name  set default '';
alter table public.team_invites  alter column invited_by set default coalesce(auth.uid()::text, '');

-- profiles n'avait aucune FK vers auth.users : suppression d'un compte =
-- profil orphelin. On purge puis on rétablit la cascade.
delete from public.profiles p
where not exists (select 1 from auth.users u where u.id = p.id);

alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles add constraint profiles_id_fkey
  foreign key (id) references auth.users(id) on delete cascade;

-- =============================================================
-- 3. Policies — tables existantes sans RLS exploitable
-- =============================================================
-- ── site_settings ──
alter table public.site_settings enable row level security;

drop policy if exists "Anyone can read site settings" on public.site_settings;
create policy "Anyone can read site settings"
  on public.site_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can manage site settings" on public.site_settings;
create policy "Admins can manage site settings"
  on public.site_settings for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ── coupons ──
alter table public.coupons enable row level security;

drop policy if exists "Anyone can read active coupons" on public.coupons;
create policy "Anyone can read active coupons"
  on public.coupons for select
  to anon, authenticated
  using (active or public.is_admin());

drop policy if exists "Anyone can increment coupon usage" on public.coupons;
create policy "Anyone can increment coupon usage"
  on public.coupons for update
  to anon, authenticated
  using (active or public.is_admin())
  with check (active or public.is_admin());

drop policy if exists "Admins can insert coupons" on public.coupons;
create policy "Admins can insert coupons"
  on public.coupons for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can delete coupons" on public.coupons;
create policy "Admins can delete coupons"
  on public.coupons for delete
  to authenticated
  using (public.is_admin());

-- ── tickets / ticket_replies ──
alter table public.tickets enable row level security;

drop policy if exists "Anyone can create tickets" on public.tickets;
create policy "Anyone can create tickets"
  on public.tickets for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Admins can read tickets" on public.tickets;
create policy "Admins can read tickets"
  on public.tickets for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can update tickets" on public.tickets;
create policy "Admins can update tickets"
  on public.tickets for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete tickets" on public.tickets;
create policy "Admins can delete tickets"
  on public.tickets for delete
  to authenticated
  using (public.is_admin());

alter table public.ticket_replies enable row level security;

drop policy if exists "Admins can read ticket replies" on public.ticket_replies;
create policy "Admins can read ticket replies"
  on public.ticket_replies for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can create ticket replies" on public.ticket_replies;
create policy "Admins can create ticket replies"
  on public.ticket_replies for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can update ticket replies" on public.ticket_replies;
create policy "Admins can update ticket replies"
  on public.ticket_replies for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete ticket replies" on public.ticket_replies;
create policy "Admins can delete ticket replies"
  on public.ticket_replies for delete
  to authenticated
  using (public.is_admin());

-- ── team_members / team_invites ──
alter table public.team_members enable row level security;

drop policy if exists "Authenticated can manage team members" on public.team_members;
create policy "Authenticated can manage team members"
  on public.team_members for all
  to authenticated
  using (true)
  with check (true);

alter table public.team_invites enable row level security;

drop policy if exists "Authenticated can manage team invites" on public.team_invites;
create policy "Authenticated can manage team invites"
  on public.team_invites for all
  to authenticated
  using (true)
  with check (true);

-- ── activity_logs / webhook_logs / api_keys ──
alter table public.activity_logs enable row level security;

drop policy if exists "Admins can read activity logs" on public.activity_logs;
create policy "Admins can read activity logs"
  on public.activity_logs for select
  to authenticated
  using (public.is_admin());

drop policy if exists "Admins can create activity logs" on public.activity_logs;
create policy "Admins can create activity logs"
  on public.activity_logs for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can delete activity logs" on public.activity_logs;
create policy "Admins can delete activity logs"
  on public.activity_logs for delete
  to authenticated
  using (public.is_admin());

alter table public.webhook_logs enable row level security;

drop policy if exists "Admins can manage webhook logs" on public.webhook_logs;
create policy "Admins can manage webhook logs"
  on public.webhook_logs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

alter table public.api_keys enable row level security;

drop policy if exists "Admins can manage api keys" on public.api_keys;
create policy "Admins can manage api keys"
  on public.api_keys for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ── calendar_events / call_bookings ──
alter table public.calendar_events enable row level security;

drop policy if exists "Users can manage own calendar events" on public.calendar_events;
create policy "Users can manage own calendar events"
  on public.calendar_events for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.call_bookings enable row level security;

drop policy if exists "Users can manage own call bookings" on public.call_bookings;
create policy "Users can manage own call bookings"
  on public.call_bookings for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── referrals ──
alter table public.referrals enable row level security;

drop policy if exists "Users can manage own referrals" on public.referrals;
create policy "Users can manage own referrals"
  on public.referrals for all
  to authenticated
  using (auth.uid() = referrer_id)
  with check (auth.uid() = referrer_id);

-- ── reviews ──
alter table public.reviews enable row level security;

drop policy if exists "Anyone can read approved reviews" on public.reviews;
create policy "Anyone can read approved reviews"
  on public.reviews for select
  to anon, authenticated
  using (status = 'approved' or public.is_admin());

drop policy if exists "Anyone can create reviews" on public.reviews;
create policy "Anyone can create reviews"
  on public.reviews for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Admins can update reviews" on public.reviews;
create policy "Admins can update reviews"
  on public.reviews for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "Admins can delete reviews" on public.reviews;
create policy "Admins can delete reviews"
  on public.reviews for delete
  to authenticated
  using (public.is_admin());

-- ── license_keys ──
alter table public.license_keys enable row level security;

drop policy if exists "Anyone can read available license keys" on public.license_keys;
create policy "Anyone can read available license keys"
  on public.license_keys for select
  to anon, authenticated
  using (
    status = 'available'
    or activated_by = auth.uid()::text
    or public.is_admin()
  );

drop policy if exists "Anyone can activate a license key" on public.license_keys;
create policy "Anyone can activate a license key"
  on public.license_keys for update
  to anon, authenticated
  using (status = 'available' or public.is_admin())
  with check (true);

drop policy if exists "Authenticated can create license keys" on public.license_keys;
create policy "Authenticated can create license keys"
  on public.license_keys for insert
  to authenticated
  with check (true);

drop policy if exists "Admins can delete license keys" on public.license_keys;
create policy "Admins can delete license keys"
  on public.license_keys for delete
  to authenticated
  using (public.is_admin());

-- ── purchases ──
alter table public.purchases enable row level security;

drop policy if exists "Users can insert own purchases" on public.purchases;
create policy "Users can insert own purchases"
  on public.purchases for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own purchases" on public.purchases;
create policy "Users can update own purchases"
  on public.purchases for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own purchases" on public.purchases;
create policy "Users can delete own purchases"
  on public.purchases for delete
  to authenticated
  using (auth.uid() = user_id);

-- ── subscriptions ──
alter table public.subscriptions enable row level security;

drop policy if exists "Users can insert own subscription" on public.subscriptions;
create policy "Users can insert own subscription"
  on public.subscriptions for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own subscription" on public.subscriptions;
create policy "Users can update own subscription"
  on public.subscriptions for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ── orders (checkout public) ──
alter table public.orders enable row level security;

drop policy if exists "Anyone can create orders" on public.orders;
create policy "Anyone can create orders"
  on public.orders for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Anyone can read orders" on public.orders;
create policy "Anyone can read orders"
  on public.orders for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can update pending orders" on public.orders;
create policy "Anyone can update pending orders"
  on public.orders for update
  to anon, authenticated
  using (payment_status = 'pending')
  with check (true);

-- =============================================================
-- 4. Nouvelles tables — application / Ressel
-- =============================================================

-- ── favorites ──
create table if not exists public.favorites (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pack_id      text not null,
  pack_name    text not null default '',
  pack_price   numeric(12,2) not null default 0,
  pack_badge   text not null default '',
  pack_niche   text not null default '',
  pack_desc    text not null default '',
  pack_products integer not null default 0,
  created_at   timestamptz not null default now(),
  unique (user_id, pack_id)
);

-- ── Ressel : affiliation ──
create table if not exists public.ressel_affiliates (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code            text not null,
  commission_rate numeric(5,2) not null default 0,
  status          text not null default 'active',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, code)
);

create table if not exists public.ressel_affiliate_referrals (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  affiliate_id      uuid references public.ressel_affiliates(id) on delete cascade,
  affiliate_code    text not null default '',
  referred_email    text not null default '',
  order_id          text,
  order_amount      numeric(12,2) not null default 0,
  commission_amount numeric(12,2) not null default 0,
  status            text not null default 'pending',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ── Ressel : IA ──
create table if not exists public.ressel_ai_descriptions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id   text not null default '',
  product_name text not null default '',
  tone         text not null default 'professionnel',
  language     text not null default 'fr',
  prompt       text not null default '',
  description  text not null default '',
  status       text not null default 'draft',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ── Ressel : banque / paiements ──
create table if not exists public.ressel_bank_transactions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date             text not null default '',
  label            text not null default '',
  amount           numeric(12,2) not null default 0,
  currency         text not null default 'EUR',
  type             text not null default 'credit',
  matched_order_id text,
  reconciled       boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.ressel_payment_transactions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  provider        text not null default '',
  amount          numeric(12,2) not null default 0,
  currency        text not null default 'EUR',
  status          text not null default 'pending',
  transaction_ref text not null default '',
  order_id        text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── Ressel : chatbot ──
create table if not exists public.ressel_support_chatbots (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name            text not null default '',
  welcome_message text not null default '',
  channels        text[] not null default '{}',
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.ressel_chatbot_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  chatbot_id  uuid references public.ressel_support_chatbots(id) on delete cascade,
  role        text not null default 'user',
  content     text not null default '',
  created_at  timestamptz not null default now()
);

-- ── Ressel : coupons ──
create table if not exists public.ressel_coupons (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  code        text not null,
  type        text not null default 'percentage',
  value       numeric(12,2) not null default 0,
  min_amount  numeric(12,2) not null default 0,
  max_uses    integer not null default 0,
  used_count  integer not null default 0,
  expires_at  timestamptz,
  active      boolean not null default true,
  applies_to  text not null default 'all',
  target_ids  text[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, code)
);

-- ── Ressel : connecteurs e-commerce ──
create table if not exists public.ressel_ecommerce_connectors (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  platform   text not null default '',
  store_url  text not null default '',
  api_key    text not null default '',
  status     text not null default 'disconnected',
  last_sync  timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── Ressel : newsletter ──
create table if not exists public.ressel_newsletter_campaigns (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name            text not null default '',
  subject         text not null default '',
  body            text not null default '',
  status          text not null default 'draft',
  recipient_count integer not null default 0,
  sent_count      integer not null default 0,
  open_count      integer not null default 0,
  click_count     integer not null default 0,
  sent_at         timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── Ressel : avis produits ──
create table if not exists public.ressel_product_reviews (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id        text not null default '',
  product_name      text not null default '',
  customer_name     text not null default '',
  customer_email    text not null default '',
  rating            integer not null default 5 check (rating between 1 and 5),
  title             text not null default '',
  comment           text not null default '',
  status            text not null default 'pending',
  verified_purchase boolean not null default false,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ── Ressel : bons de commande fournisseurs ──
create table if not exists public.ressel_purchase_orders (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  supplier_name  text not null default '',
  supplier_email text not null default '',
  status         text not null default 'draft',
  total_amount   numeric(12,2) not null default 0,
  currency       text not null default 'EUR',
  notes          text not null default '',
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.ressel_purchase_order_items (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users(id) on delete cascade,
  purchase_order_id uuid references public.ressel_purchase_orders(id) on delete cascade,
  product_id        text not null default '',
  product_name      text not null default '',
  quantity          integer not null default 1,
  unit_cost         numeric(12,2) not null default 0,
  total             numeric(12,2) not null default 0,
  created_at        timestamptz not null default now()
);

-- ── Ressel : repricing ──
create table if not exists public.ressel_repricing_rules (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id      text not null default '',
  product_name    text not null default '',
  min_price       numeric(12,2) not null default 0,
  max_price       numeric(12,2) not null default 0,
  target_margin   numeric(6,2) not null default 0,
  current_price   numeric(12,2) not null default 0,
  suggested_price numeric(12,2) not null default 0,
  active          boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── Ressel : livraison ──
create table if not exists public.ressel_shipping_zones (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name                    text not null default '',
  countries               text[] not null default '{}',
  base_price              numeric(12,2) not null default 0,
  price_per_kg            numeric(12,2) not null default 0,
  free_shipping_threshold numeric(12,2) not null default 0,
  active                  boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- ── Ressel : TVA ──
create table if not exists public.ressel_vat_rates (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  country      text not null default '',
  country_code text not null default '',
  rate         numeric(6,2) not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, country_code)
);

-- ── Ressel : entrepôts ──
create table if not exists public.ressel_warehouses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name          text not null default '',
  address       text not null default '',
  city          text not null default '',
  country       text not null default '',
  postal_code   text not null default '',
  manager_email text not null default '',
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.ressel_warehouse_stock (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  warehouse_id   uuid references public.ressel_warehouses(id) on delete cascade,
  product_id     text not null default '',
  product_name   text not null default '',
  quantity       integer not null default 0,
  reserved       integer not null default 0,
  reorder_point  integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- =============================================================
-- 5. RLS + policies pour les nouvelles tables
-- =============================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'favorites',
    'ressel_affiliates', 'ressel_affiliate_referrals', 'ressel_ai_descriptions',
    'ressel_bank_transactions', 'ressel_chatbot_messages', 'ressel_coupons',
    'ressel_ecommerce_connectors', 'ressel_newsletter_campaigns',
    'ressel_payment_transactions', 'ressel_product_reviews',
    'ressel_purchase_order_items', 'ressel_purchase_orders',
    'ressel_repricing_rules', 'ressel_shipping_zones',
    'ressel_support_chatbots', 'ressel_vat_rates', 'ressel_warehouse_stock',
    'ressel_warehouses'
  ];
begin
  foreach tbl in array tables
  loop
    execute format('alter table public.%I enable row level security;', tbl);

    execute format('drop policy if exists "Users can read own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can read own %s" on public.%I for select to authenticated using (auth.uid() = user_id);', tbl, tbl);

    execute format('drop policy if exists "Users can insert own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can insert own %s" on public.%I for insert to authenticated with check (auth.uid() = user_id);', tbl, tbl);

    execute format('drop policy if exists "Users can update own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can update own %s" on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);', tbl, tbl);

    execute format('drop policy if exists "Users can delete own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can delete own %s" on public.%I for delete to authenticated using (auth.uid() = user_id);', tbl, tbl);

    execute format('grant all on public.%I to authenticated, service_role;', tbl);
    execute format('create index if not exists idx_%s_user on public.%I(user_id);', tbl, tbl);
  end loop;
end $$;

-- =============================================================
-- 6. Triggers updated_at
-- =============================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'favorites',
    'ressel_affiliates', 'ressel_affiliate_referrals', 'ressel_ai_descriptions',
    'ressel_bank_transactions', 'ressel_coupons', 'ressel_ecommerce_connectors',
    'ressel_newsletter_campaigns', 'ressel_payment_transactions',
    'ressel_product_reviews', 'ressel_purchase_orders', 'ressel_repricing_rules',
    'ressel_shipping_zones', 'ressel_support_chatbots', 'ressel_vat_rates',
    'ressel_warehouse_stock', 'ressel_warehouses'
  ];
begin
  foreach tbl in array tables
  loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%I;', tbl, tbl);
    execute format('create trigger trg_%s_updated_at before update on public.%I for each row execute function public.set_updated_at();', tbl, tbl);
  end loop;
end $$;

-- =============================================================
-- 7. Vues de compatibilité (noms attendus par le front)
-- =============================================================
create or replace view public.packs
with (security_invoker = true) as
select * from public.product_packs;

create or replace view public.ressel_monthly_revenue
with (security_invoker = true) as
select id, user_id, month, revenue, profit, orders
from public.ressel_revenue_monthly;

create or replace view public.ressel_margins
with (security_invoker = true) as
select
  id,
  user_id,
  platform,
  gross_revenue      as "grossRevenue",
  commission_rate    as "commissionRate",
  commission_amount  as "commissionAmount",
  shipping_cost      as "shippingCost",
  fees,
  net_revenue        as "netRevenue",
  cost_price         as "costPrice",
  gross_profit       as "grossProfit",
  net_margin         as "netMargin",
  created_at,
  updated_at
from public.ressel_margin_by_platform;

grant select on public.packs                  to anon, authenticated, service_role;
grant select on public.ressel_monthly_revenue to authenticated, service_role;
grant select on public.ressel_margins         to authenticated, service_role;

-- =============================================================
-- 8. Grants globaux + rechargement du cache PostgREST
-- =============================================================
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;

notify pgrst, 'reload schema';
