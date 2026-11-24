-- =============================================================
-- BizFactory — Schéma Supabase complet et consolidé
-- Fusionne et corrige toutes les migrations du dossier.
-- Ce script est IDEMPOTENT : il peut être relancé sans erreur.
-- =============================================================

-- =============================================================
-- 0. Extensions requises
-- =============================================================
create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";

-- =============================================================
-- 0bis. Fonction générique de mise à jour de updated_at
-- =============================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================
-- 1. Tables de base (migration 00001 + 00003 + 20260525)
-- =============================================================

-- ── Profiles (utilisateurs) ──
create table if not exists public.profiles (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  name          text not null,
  role          text not null default 'user' check (role in ('user', 'admin')),
  license_active boolean not null default false,
  license_key    text,
  referral_code  text,
  referred_by    text,
  referral_credits integer not null default 0,
  trial_end      timestamptz,
  total_ai_credits_earned integer not null default 0,
  -- 2FA admin (migration 00003)
  totp_secret    text,
  totp_enabled   boolean default false,
  last_verify_sent_at timestamptz,
  verify_code    text,
  verify_code_expires timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ── Subscriptions (lié 1:1 à profiles) ──
create table if not exists public.subscriptions (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid unique not null references public.profiles(id) on delete cascade,
  plan                    text not null default 'free' check (plan in ('free','starter','pro','enterprise','ressel','admin')),
  status                  text not null default 'inactive' check (status in ('active','inactive','cancelled','past_due','trialing')),
  stripe_subscription_id  text,
  stripe_customer_id      text,
  current_period_start    timestamptz not null default now(),
  current_period_end      timestamptz not null default now(),
  ai_credits_used         integer not null default 0,
  ai_credits_limit        integer not null default 50,
  stores_count            integer not null default 0,
  stores_limit            integer not null default 1,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- ── Stores ──
create table if not exists public.stores (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references public.profiles(id) on delete cascade,
  name            text not null,
  tagline         text not null default '',
  niche           text not null default '',
  description     text not null default '',
  logo_concept    text not null default '',
  primary_color   text not null default '#6366f1',
  secondary_color text not null default '#8b5cf6',
  font_style      text not null default 'Inter',
  subdomain       text unique,
  custom_domain   text,
  custom_domain_verified boolean not null default false,
  cover_image_url text,
  status          text not null default 'draft' check (status in ('generating','draft','active','paused')),
  ai_generated    boolean not null default true,
  total_sales     integer not null default 0,
  total_orders    integer not null default 0,
  total_revenue   numeric(12,2) not null default 0,
  pricing_strategy text not null default '',
  target_audience  text not null default '',
  seo_title       text,
  seo_description text,
  currency        text,
  country         text,
  -- déploiement (migration 20260525)
  deploy_status   text not null default 'none' check (deploy_status in ('none','deploying','deployed','error')),
  deploy_url      text,
  deployed_at     timestamptz,
  theme           text not null default 'brand' check (theme in ('brand','minimal','bold')),
  password        text,
  visit_count     integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── Products ──
create table if not exists public.products (
  id              uuid primary key default gen_random_uuid(),
  store_id        uuid not null references public.stores(id) on delete cascade,
  name            text not null,
  description     text not null default '',
  price           numeric(12,2) not null default 0,
  compare_at_price numeric(12,2),
  cost_price      numeric(12,2),
  category        text not null default '',
  image_url       text,
  stock           integer not null default 0,
  low_stock_threshold integer,
  sku             text not null default '',
  status          text not null default 'active' check (status in ('active','draft','archived')),
  ai_generated    boolean not null default false,
  is_physical     boolean not null default true,
  weight          numeric(8,2),
  tags            text[] not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── Orders ──
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null references public.stores(id) on delete cascade,
  customer_name     text not null,
  customer_email    text not null,
  customer_address  text not null default '',
  subtotal          numeric(12,2) not null default 0,
  shipping          numeric(12,2) not null default 0,
  total             numeric(12,2) not null default 0,
  status            text not null default 'pending' check (status in ('pending','confirmed','shipped','delivered','cancelled','refunded')),
  payment_status    text not null default 'pending' check (payment_status in ('pending','paid','failed','refunded')),
  stripe_payment_id text,
  notes             text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ── Order Items ──
create table if not exists public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  product_id    text,
  product_name  text not null,
  quantity      integer not null default 1,
  unit_price    numeric(12,2) not null default 0,
  total         numeric(12,2) not null default 0
);

-- ── Product Packs ──
create table if not exists public.product_packs (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  description       text not null default '',
  niche             text not null default '',
  price             numeric(12,2) not null default 0,
  is_lifetime       boolean not null default true,
  image_url         text,
  badge             text not null default '',
  features          text[] not null default '{}',
  products_included integer not null default 0,
  status            text not null default 'active' check (status in ('active','draft')),
  pack_data         jsonb not null default '{"niche_strategy":"","target_audience":"","pricing_strategy":"","products":[]}',
  suppliers         jsonb not null default '[]',
  resources         jsonb not null default '[]',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ── License Keys ──
create table if not exists public.license_keys (
  id            uuid primary key default gen_random_uuid(),
  key           text unique not null,
  plan          text not null,
  plan_label    text not null default '',
  price_paid    numeric(12,2) not null default 0,
  is_lifetime   boolean not null default false,
  status        text not null default 'pending' check (status in ('active','pending','expired','revoked')),
  activated_at  timestamptz,
  activated_by  text,
  email_sent    boolean not null default false,
  created_at    timestamptz not null default now()
);

-- ── Purchases ──
create table if not exists public.purchases (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  type          text not null check (type in ('pack','subscription')),
  item_name     text not null,
  item_id       text not null,
  amount        numeric(12,2) not null default 0,
  date          timestamptz not null default now(),
  status        text not null default 'completed' check (status in ('completed','pending')),
  license_key   text
);

-- ── Coupons ──
create table if not exists public.coupons (
  id          uuid primary key default gen_random_uuid(),
  code        text unique not null,
  type        text not null check (type in ('percentage','fixed')),
  value       numeric(12,2) not null,
  min_amount  numeric(12,2),
  max_uses    integer not null default 1,
  used_count  integer not null default 0,
  expires_at  timestamptz not null,
  active      boolean not null default true,
  plan_ids    text[] not null default '{}'
);

-- ── Referrals ──
create table if not exists public.referrals (
  id              uuid primary key default gen_random_uuid(),
  referrer_id     uuid not null references public.profiles(id) on delete cascade,
  referred_email  text not null,
  referred_name   text,
  status          text not null default 'pending' check (status in ('pending','converted','expired')),
  reward_credited boolean not null default false,
  reward_amount   numeric(12,2) not null default 0,
  converted_at    timestamptz,
  created_at      timestamptz not null default now()
);

-- ── Calendar Events ──
create table if not exists public.calendar_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null,
  description text,
  date        date not null,
  start_time  time not null,
  end_time    time not null,
  color       text,
  type        text not null default 'event' check (type in ('event','call')),
  call_id     text,
  created_at  timestamptz not null default now()
);

-- ── Call Bookings ──
create table if not exists public.call_bookings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  with_name     text not null,
  with_email    text,
  with_role     text not null check (with_role in ('team','client','support')),
  title         text not null,
  description   text,
  date          date not null,
  start_time    time not null,
  end_time      time not null,
  meeting_link  text not null,
  status        text not null default 'scheduled' check (status in ('scheduled','completed','cancelled')),
  created_at    timestamptz not null default now()
);

-- ── Tickets ──
create table if not exists public.tickets (
  id              uuid primary key default gen_random_uuid(),
  subject         text not null,
  message         text not null,
  customer_name   text not null,
  customer_email  text not null,
  status          text not null default 'open' check (status in ('open','in_progress','closed')),
  priority        text not null default 'medium' check (priority in ('low','medium','high')),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ── Ticket Replies ──
create table if not exists public.ticket_replies (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.tickets(id) on delete cascade,
  author      text not null check (author in ('admin','customer')),
  message     text not null,
  created_at  timestamptz not null default now()
);

-- ── Team Members ──
create table if not exists public.team_members (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  name        text not null,
  role        text not null default 'member' check (role in ('admin','member')),
  joined_at   timestamptz not null default now()
);

-- ── Team Invites ──
create table if not exists public.team_invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  invited_by  text not null,
  invited_at  timestamptz not null default now(),
  status      text not null default 'pending' check (status in ('pending','accepted','declined'))
);

-- ── Reviews ──
create table if not exists public.reviews (
  id              uuid primary key default gen_random_uuid(),
  store_id        text not null,
  product_id      text not null,
  product_name    text not null,
  customer_name   text not null,
  customer_email  text not null,
  rating          integer not null check (rating >= 1 and rating <= 5),
  comment         text not null default '',
  status          text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at      timestamptz not null default now()
);

-- ── Webhook Logs ──
create table if not exists public.webhook_logs (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null,
  event       text not null,
  payload     text not null default '',
  status      text not null default 'received' check (status in ('received','processed','failed')),
  created_at  timestamptz not null default now()
);

-- ── Activity Logs ──
create table if not exists public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  action      text not null,
  details     text not null default '',
  user_email  text not null,
  user_name   text not null,
  created_at  timestamptz not null default now()
);

-- ── API Keys ──
create table if not exists public.api_keys (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  key         text unique not null,
  permissions text[] not null default '{}',
  enabled     boolean not null default true,
  last_used   timestamptz,
  created_at  timestamptz not null default now()
);

-- ── Site Settings (une seule ligne, id = 1) ──
create table if not exists public.site_settings (
  id                  integer primary key default 1 check (id = 1),
  maintenance_mode    boolean not null default false,
  maintenance_message text not null default '',
  maintenance_end     timestamptz,
  opening_timer       text,
  opening_message     text,
  registration_open   boolean not null default true,
  site_name           text not null default 'BizFactory',
  site_description    text not null default '',
  global_feature_flags jsonb not null default '{}',
  announcement        text,
  announcement_type   text check (announcement_type in ('info','warning','success','danger')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

-- ── Carts ──
create table if not exists public.carts (
  id             uuid primary key default gen_random_uuid(),
  store_id       uuid not null references public.stores(id) on delete cascade,
  customer_email text not null,
  customer_name  text not null default '',
  items          jsonb not null default '{}',
  total          numeric(12,2) not null default 0,
  recovered      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- =============================================================
-- 2. Row Level Security — tables de base
-- =============================================================
alter table public.profiles        enable row level security;
alter table public.subscriptions   enable row level security;
alter table public.stores          enable row level security;
alter table public.products        enable row level security;
alter table public.orders          enable row level security;
alter table public.order_items     enable row level security;
alter table public.product_packs   enable row level security;
alter table public.license_keys    enable row level security;
alter table public.purchases       enable row level security;
alter table public.coupons         enable row level security;
alter table public.referrals       enable row level security;
alter table public.calendar_events enable row level security;
alter table public.call_bookings   enable row level security;
alter table public.tickets         enable row level security;
alter table public.ticket_replies  enable row level security;
alter table public.team_members    enable row level security;
alter table public.team_invites    enable row level security;
alter table public.reviews         enable row level security;
alter table public.webhook_logs    enable row level security;
alter table public.activity_logs   enable row level security;
alter table public.api_keys        enable row level security;
alter table public.site_settings   enable row level security;
alter table public.carts           enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can view own subscription" on public.subscriptions;
create policy "Users can view own subscription"
  on public.subscriptions for select
  using (auth.uid() = user_id);

drop policy if exists "Anyone can read active stores" on public.stores;
create policy "Anyone can read active stores"
  on public.stores for select
  using (status = 'active');

drop policy if exists "Users can CRUD own stores" on public.stores;
create policy "Users can CRUD own stores"
  on public.stores for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Anyone can read active products" on public.products;
create policy "Anyone can read active products"
  on public.products for select
  using (
    status = 'active'
    or exists (select 1 from public.stores where stores.id = products.store_id and stores.user_id = auth.uid())
  );

drop policy if exists "Users can CRUD own products" on public.products;
create policy "Users can CRUD own products"
  on public.products for all
  using (
    exists (select 1 from public.stores where stores.id = products.store_id and stores.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.stores where stores.id = products.store_id and stores.user_id = auth.uid())
  );

drop policy if exists "Store owners can manage orders" on public.orders;
create policy "Store owners can manage orders"
  on public.orders for all
  using (
    exists (select 1 from public.stores where stores.id = orders.store_id and stores.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.stores where stores.id = orders.store_id and stores.user_id = auth.uid())
  );

drop policy if exists "Store owners can manage order items" on public.order_items;
create policy "Store owners can manage order items"
  on public.order_items for all
  using (
    exists (
      select 1 from public.orders
      join public.stores on stores.id = orders.store_id
      where orders.id = order_items.order_id and stores.user_id = auth.uid()
    )
  );

drop policy if exists "Anyone can read active packs" on public.product_packs;
create policy "Anyone can read active packs"
  on public.product_packs for select
  using (status = 'active');

drop policy if exists "Admin can manage license keys" on public.license_keys;
create policy "Admin can manage license keys"
  on public.license_keys for all
  using (
    exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
  );

drop policy if exists "Users can view own purchases" on public.purchases;
create policy "Users can view own purchases"
  on public.purchases for select
  using (auth.uid() = user_id);

drop policy if exists "Store owners can manage carts" on public.carts;
create policy "Store owners can manage carts"
  on public.carts for all
  using (
    exists (select 1 from public.stores where stores.id = carts.store_id and stores.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.stores where stores.id = carts.store_id and stores.user_id = auth.uid())
  );

-- =============================================================
-- 3. AI App Builder (migration 00004)
-- =============================================================
create table if not exists public.builder_projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text default '',
  prompt text default '',
  app_type text default 'landing',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.builder_files (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.builder_projects(id) on delete cascade,
  path text not null,
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.builder_messages (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.builder_projects(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.builder_deployments (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.builder_projects(id) on delete cascade,
  url text not null default '',
  status text not null default 'pending' check (status in ('pending', 'building', 'ready', 'error')),
  created_at timestamptz not null default now()
);

create index if not exists idx_builder_projects_user on public.builder_projects(user_id);
create index if not exists idx_builder_files_project on public.builder_files(project_id);
create index if not exists idx_builder_messages_project on public.builder_messages(project_id);
create index if not exists idx_builder_deployments_project on public.builder_deployments(project_id);

alter table public.builder_projects    enable row level security;
alter table public.builder_files       enable row level security;
alter table public.builder_messages    enable row level security;
alter table public.builder_deployments enable row level security;

drop policy if exists "Users can CRUD own projects" on public.builder_projects;
create policy "Users can CRUD own projects"
  on public.builder_projects for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can CRUD own files" on public.builder_files;
create policy "Users can CRUD own files"
  on public.builder_files for all
  using (exists (select 1 from public.builder_projects where id = project_id and user_id = auth.uid()))
  with check (exists (select 1 from public.builder_projects where id = project_id and user_id = auth.uid()));

drop policy if exists "Users can CRUD own messages" on public.builder_messages;
create policy "Users can CRUD own messages"
  on public.builder_messages for all
  using (exists (select 1 from public.builder_projects where id = project_id and user_id = auth.uid()))
  with check (exists (select 1 from public.builder_projects where id = project_id and user_id = auth.uid()));

drop policy if exists "Users can CRUD own deployments" on public.builder_deployments;
create policy "Users can CRUD own deployments"
  on public.builder_deployments for all
  using (exists (select 1 from public.builder_projects where id = project_id and user_id = auth.uid()))
  with check (exists (select 1 from public.builder_projects where id = project_id and user_id = auth.uid()));

-- =============================================================
-- 4. Ressel — dropshipping (migration 00005)
-- =============================================================
create table if not exists public.ressel_orders (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  product text not null,
  customer text not null,
  email text not null default '',
  amount decimal(10,2) not null default 0,
  profit decimal(10,2) not null default 0,
  status text not null default 'en attente' check (status in ('livré', 'expédié', 'en attente', 'remboursé')),
  platform text not null default '',
  date text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_products (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  image text not null default '📦',
  cost_price decimal(10,2) not null default 0,
  sell_price decimal(10,2) not null default 0,
  stock integer not null default 0,
  platform text not null default '',
  category text not null default '',
  status text not null default 'actif' check (status in ('actif', 'rupture', 'archivé')),
  margin decimal(5,2) not null default 0,
  added_date text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_suppliers (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  logo text not null default '',
  contact text not null default '',
  email text not null default '',
  phone text not null default '',
  categories text[] not null default '{}',
  lead_time text not null default '',
  min_order integer not null default 0,
  payment_terms text not null default '',
  rating decimal(3,1) not null default 0,
  total_orders integer not null default 0,
  total_spent decimal(10,2) not null default 0,
  status text not null default 'actif' check (status in ('actif', 'inactif')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_shipments (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  carrier text not null default '',
  carrier_logo text not null default '',
  tracking_number text not null default '',
  product text not null default '',
  destination text not null default '',
  weight text not null default '',
  cost decimal(10,2) not null default 0,
  status text not null default 'en préparation' check (status in ('en préparation', 'expédié', 'en transit', 'livré', 'retardé')),
  estimated_date text not null default '',
  actual_date text,
  origin text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_returns (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  order_id text not null,
  product text not null default '',
  customer text not null default '',
  reason text not null default '',
  amount decimal(10,2) not null default 0,
  status text not null default 'en attente' check (status in ('en attente', 'approuvé', 'remboursé', 'refusé')),
  condition text not null default '',
  date_requested text not null default '',
  date_processed text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_clients (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  email text not null default '',
  avatar text not null default '',
  location text not null default '',
  total_orders integer not null default 0,
  total_spent decimal(10,2) not null default 0,
  last_order text not null default '',
  joined_date text not null default '',
  status text not null default 'nouveau' check (status in ('régulier', 'nouveau', 'fidèle', 'perdu')),
  favorite_platform text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_alerts (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  type text not null check (type in ('opportunité', 'baisse_prix', 'rupture', 'info')),
  message text not null default '',
  product text not null default '',
  date text not null default '',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.ressel_notification_rules (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null default '',
  type text not null default '',
  condition text not null default '',
  enabled boolean not null default true,
  channel text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_platform_connections (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  logo text not null default '',
  connected boolean not null default false,
  email text not null default '',
  sync_status text not null default 'disconnected',
  last_sync text not null default '',
  total_listings integer not null default 0,
  total_sales integer not null default 0,
  api_calls_used integer not null default 0,
  api_calls_limit integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- corrigé : id uuid + unicité par (user_id, month) au lieu de month en PK global
create table if not exists public.ressel_revenue_monthly (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  month text not null,
  revenue decimal(12,2) not null default 0,
  profit decimal(12,2) not null default 0,
  orders integer not null default 0,
  created_at timestamptz not null default now(),
  unique (user_id, month)
);

create table if not exists public.ressel_tax_reports (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  period text not null,
  gross_revenue decimal(12,2) not null default 0,
  commission_fees decimal(10,2) not null default 0,
  shipping_costs decimal(10,2) not null default 0,
  product_costs decimal(12,2) not null default 0,
  net_profit decimal(12,2) not null default 0,
  estimated_tva decimal(10,2) not null default 0,
  estimated_social_charges decimal(10,2) not null default 0,
  estimated_income_tax decimal(10,2) not null default 0,
  net_after_tax decimal(12,2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.ressel_pricing_suggestions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  product text not null,
  image text not null default '📦',
  current_price decimal(10,2) not null default 0,
  suggested_price decimal(10,2) not null default 0,
  min_price decimal(10,2) not null default 0,
  max_price decimal(10,2) not null default 0,
  confidence decimal(5,2) not null default 0,
  trend text not null default '📈',
  reason text not null default '',
  demand text not null default '',
  seasonality text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_competitors (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  platform text not null,
  product text not null,
  competitor_name text not null,
  price decimal(10,2) not null default 0,
  shipping decimal(10,2) not null default 0,
  rating decimal(3,1) not null default 0,
  reviews integer not null default 0,
  seller_rank text not null default '',
  last_updated text not null default '',
  url text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.ressel_stock_forecasts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  product text not null,
  image text not null default '📦',
  current_stock integer not null default 0,
  reorder_point integer not null default 0,
  optimal_stock integer not null default 0,
  monthly_sales integer not null default 0,
  lead_time_days integer not null default 0,
  days_until_stockout integer,
  suggested_order integer not null default 0,
  urgency text not null default 'basse' check (urgency in ('critique', 'haute', 'moyenne', 'basse')),
  supplier text not null default '',
  last_restock text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_margin_by_platform (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  platform text not null,
  gross_revenue decimal(12,2) not null default 0,
  commission_rate decimal(3,2) not null default 0,
  commission_amount decimal(10,2) not null default 0,
  shipping_cost decimal(10,2) not null default 0,
  fees decimal(10,2) not null default 0,
  net_revenue decimal(12,2) not null default 0,
  cost_price decimal(10,2) not null default 0,
  gross_profit decimal(10,2) not null default 0,
  net_margin decimal(5,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_platform_revenue (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  revenue decimal(12,2) not null default 0,
  profit decimal(12,2) not null default 0,
  change text not null default '+0%',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_subscription_plans (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text not null,
  price decimal(8,2) not null default 0,
  period text not null default '/mois',
  features text[] not null default '{}',
  popular boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ressel_orders_user on public.ressel_orders(user_id);
create index if not exists idx_ressel_products_user on public.ressel_products(user_id);
create index if not exists idx_ressel_suppliers_user on public.ressel_suppliers(user_id);
create index if not exists idx_ressel_shipments_user on public.ressel_shipments(user_id);
create index if not exists idx_ressel_returns_user on public.ressel_returns(user_id);
create index if not exists idx_ressel_clients_user on public.ressel_clients(user_id);
create index if not exists idx_ressel_alerts_user on public.ressel_alerts(user_id);
create index if not exists idx_ressel_orders_date on public.ressel_orders(date desc);
create index if not exists idx_ressel_orders_status on public.ressel_orders(status);
create index if not exists idx_ressel_products_status on public.ressel_products(status);
create index if not exists idx_ressel_alerts_read on public.ressel_alerts(read);
create index if not exists idx_ressel_returns_status on public.ressel_returns(status);
create index if not exists idx_ressel_clients_status on public.ressel_clients(status);

alter table public.ressel_orders               enable row level security;
alter table public.ressel_products             enable row level security;
alter table public.ressel_suppliers            enable row level security;
alter table public.ressel_shipments            enable row level security;
alter table public.ressel_returns              enable row level security;
alter table public.ressel_clients              enable row level security;
alter table public.ressel_alerts               enable row level security;
alter table public.ressel_notification_rules   enable row level security;
alter table public.ressel_platform_connections enable row level security;
alter table public.ressel_revenue_monthly      enable row level security;
alter table public.ressel_tax_reports          enable row level security;
alter table public.ressel_pricing_suggestions  enable row level security;
alter table public.ressel_competitors          enable row level security;
alter table public.ressel_stock_forecasts      enable row level security;
alter table public.ressel_margin_by_platform   enable row level security;
alter table public.ressel_platform_revenue     enable row level security;
alter table public.ressel_subscription_plans   enable row level security;

do $$
declare
  tbl text;
  tables text[] := array[
    'ressel_orders', 'ressel_products', 'ressel_suppliers', 'ressel_shipments',
    'ressel_returns', 'ressel_clients', 'ressel_alerts', 'ressel_notification_rules',
    'ressel_platform_connections', 'ressel_revenue_monthly', 'ressel_tax_reports',
    'ressel_pricing_suggestions', 'ressel_competitors', 'ressel_stock_forecasts',
    'ressel_margin_by_platform', 'ressel_platform_revenue', 'ressel_subscription_plans'
  ];
begin
  foreach tbl in array tables
  loop
    execute format('drop policy if exists "Users can read own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can read own %s" on public.%I for select using (auth.uid() = user_id);', tbl, tbl);

    execute format('drop policy if exists "Users can insert own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can insert own %s" on public.%I for insert with check (auth.uid() = user_id);', tbl, tbl);

    execute format('drop policy if exists "Users can update own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can update own %s" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id);', tbl, tbl);

    execute format('drop policy if exists "Users can delete own %s" on public.%I;', tbl, tbl);
    execute format('create policy "Users can delete own %s" on public.%I for delete using (auth.uid() = user_id);', tbl, tbl);
  end loop;
end $$;

-- =============================================================
-- 5. Ressel Wishlist Tracker (migration 00006)
-- =============================================================
create table if not exists public.ressel_wishlist_brands (
  id text primary key,
  name text not null,
  logo text not null default '',
  item_count integer not null default 0,
  min_price decimal(10,2),
  max_price decimal(10,2),
  tracked boolean not null default true,
  auto_detected boolean not null default false,
  last_deal_price decimal(10,2),
  last_deal_found timestamptz,
  last_checked timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_wishlist_items (
  id text primary key,
  item_id text not null,
  title text not null default '',
  image text not null default '⭐',
  price decimal(10,2) not null default 0,
  original_price decimal(10,2),
  lowest_price decimal(10,2),
  currency text not null default 'EUR',
  platform text not null default 'Vinted',
  seller_name text not null default '',
  seller_id text not null default '',
  url text not null default '',
  status text not null default 'disponible' check (status in ('disponible', 'vendu', 'supprimé', 'indisponible')),
  category text not null default '',
  size text not null default '',
  brand text not null default '',
  color text not null default '',
  condition text not null default '',
  last_checked timestamptz not null default now(),
  price_dropped boolean not null default false,
  price_drop_amount decimal(10,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_wishlist_searches (
  id text primary key,
  name text not null,
  query text not null,
  category_id text not null default '',
  size_ids text[] not null default '{}',
  brand_ids text[] not null default '{}',
  min_price decimal(10,2),
  max_price decimal(10,2),
  platform text not null default 'Vinted',
  last_checked timestamptz not null default now(),
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_wishlist_deals (
  id text primary key,
  wishlist_item_id text references public.ressel_wishlist_items(id) on delete cascade,
  search_id text references public.ressel_wishlist_searches(id) on delete cascade,
  matched_item_id text not null,
  matched_item_title text not null default '',
  matched_item_price decimal(10,2) not null default 0,
  matched_item_url text not null default '',
  matched_item_image text not null default '',
  price_difference decimal(10,2) not null default 0,
  similarity_score decimal(5,2) not null default 0,
  notified boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_wishlist_brands_tracked on public.ressel_wishlist_brands(tracked) where tracked = true;
create index if not exists idx_wishlist_items_status on public.ressel_wishlist_items(status);
create index if not exists idx_wishlist_items_last_checked on public.ressel_wishlist_items(last_checked);
create index if not exists idx_wishlist_items_price_drop on public.ressel_wishlist_items(price_dropped) where price_dropped = true;
create index if not exists idx_wishlist_deals_item on public.ressel_wishlist_deals(wishlist_item_id);
create index if not exists idx_wishlist_deals_notified on public.ressel_wishlist_deals(notified) where notified = false;

alter table public.ressel_wishlist_items    enable row level security;
alter table public.ressel_wishlist_searches enable row level security;
alter table public.ressel_wishlist_deals    enable row level security;
alter table public.ressel_wishlist_brands   enable row level security;

do $$
declare
  tbl text;
  tables text[] := array[
    'ressel_wishlist_items', 'ressel_wishlist_searches', 'ressel_wishlist_deals', 'ressel_wishlist_brands'
  ];
begin
  foreach tbl in array tables
  loop
    execute format('drop policy if exists "Authenticated read %s" on public.%I;', tbl, tbl);
    execute format('create policy "Authenticated read %s" on public.%I for select using (auth.role() = ''authenticated'');', tbl, tbl);

    execute format('drop policy if exists "Authenticated insert %s" on public.%I;', tbl, tbl);
    execute format('create policy "Authenticated insert %s" on public.%I for insert with check (auth.role() = ''authenticated'');', tbl, tbl);

    execute format('drop policy if exists "Authenticated update %s" on public.%I;', tbl, tbl);
    execute format('create policy "Authenticated update %s" on public.%I for update using (auth.role() = ''authenticated'');', tbl, tbl);

    execute format('drop policy if exists "Authenticated delete %s" on public.%I;', tbl, tbl);
    execute format('create policy "Authenticated delete %s" on public.%I for delete using (auth.role() = ''authenticated'');', tbl, tbl);
  end loop;
end $$;

-- =============================================================
-- 6. Telegram bot : canaux + produits scrapés (20260519)
-- =============================================================
create table if not exists public.bot_channels (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  title text,
  enabled boolean default true,
  created_at timestamptz default now(),
  last_scraped_id bigint default 0
);

alter table public.bot_channels enable row level security;

drop policy if exists "Allow service role all bot_channels" on public.bot_channels;
create policy "Allow service role all bot_channels"
  on public.bot_channels for all
  to service_role
  using (true)
  with check (true);

create table if not exists public.scraped_products (
  id text primary key,
  source_channel text not null,
  source_message_id bigint not null,
  source_url text not null,
  scraped_at timestamptz not null default now(),
  brand text,
  model text,
  category text,
  price numeric(10,2),
  currency text default 'EUR',
  best_offer numeric(10,2),
  condition text,
  authenticity text,
  description text,
  raw_text text,
  images text[] default '{}',
  seller_username text,
  seller_name text,
  location text,
  size text,
  tags text[] default '{}',
  unique (source_channel, source_message_id)
);

alter table public.scraped_products enable row level security;

drop policy if exists "Allow anon read scraped_products" on public.scraped_products;
create policy "Allow anon read scraped_products"
  on public.scraped_products for select
  to anon
  using (true);

drop policy if exists "Allow service role upsert scraped_products" on public.scraped_products;
create policy "Allow service role upsert scraped_products"
  on public.scraped_products for all
  to service_role
  using (true)
  with check (true);

create index if not exists idx_scraped_products_channel on public.scraped_products (source_channel, source_message_id desc);
create index if not exists idx_scraped_products_authenticity on public.scraped_products (authenticity);
create index if not exists idx_scraped_products_brand on public.scraped_products (brand);
create index if not exists idx_scraped_products_price on public.scraped_products (price);

-- =============================================================
-- 7. Index de base
-- =============================================================
create index if not exists idx_stores_user_id on public.stores(user_id);
create index if not exists idx_products_store_id on public.products(store_id);
create index if not exists idx_orders_store_id on public.orders(store_id);
create index if not exists idx_order_items_order_id on public.order_items(order_id);
create index if not exists idx_purchases_user_id on public.purchases(user_id);
create index if not exists idx_referrals_referrer_id on public.referrals(referrer_id);
create index if not exists idx_calendar_events_user_id on public.calendar_events(user_id);
create index if not exists idx_call_bookings_user_id on public.call_bookings(user_id);
create index if not exists idx_tickets_customer_email on public.tickets(customer_email);
create index if not exists idx_ticket_replies_ticket_id on public.ticket_replies(ticket_id);
create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_carts_store_id on public.carts(store_id);
create index if not exists idx_carts_email on public.carts(customer_email);

-- =============================================================
-- 8. Inscription automatique d'un utilisateur
-- =============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', ''), 'user')
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status, current_period_end, ai_credits_limit, stores_limit)
  values (new.id, 'free', 'inactive', now() + interval '30 days', 3, 0)
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================
-- 9. Triggers updated_at
-- =============================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'profiles', 'subscriptions', 'stores', 'products', 'orders', 'product_packs',
    'tickets', 'site_settings', 'carts',
    'builder_projects', 'builder_files',
    'ressel_orders', 'ressel_products', 'ressel_suppliers', 'ressel_shipments',
    'ressel_returns', 'ressel_clients', 'ressel_notification_rules',
    'ressel_platform_connections', 'ressel_pricing_suggestions',
    'ressel_stock_forecasts', 'ressel_margin_by_platform', 'ressel_platform_revenue',
    'ressel_wishlist_brands', 'ressel_wishlist_items', 'ressel_wishlist_searches'
  ];
begin
  foreach tbl in array tables
  loop
    execute format('drop trigger if exists trg_%s_updated_at on public.%I;', tbl, tbl);
    execute format(
      'create trigger trg_%s_updated_at before update on public.%I
       for each row execute function public.set_updated_at();',
      tbl, tbl
    );
  end loop;
end $$;

-- =============================================================
-- 10. Permissions
-- =============================================================
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to authenticated, service_role;
grant all on all sequences in schema public to authenticated, service_role;
grant select on all tables in schema public to anon;

-- =============================================================
-- 11. Données par défaut
-- =============================================================
insert into public.site_settings (id, site_name, site_description)
values (1, 'BizFactory', 'Générateur e-commerce IA')
on conflict (id) do nothing;

-- =============================================================
-- FIN DU SCHÉMA
-- =============================================================
