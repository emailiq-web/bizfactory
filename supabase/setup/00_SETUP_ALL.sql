

-- ########## 00_schema_complete.sql ##########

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


-- ########## 01_app_compat.sql ##########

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


-- ########## 02_ressel_sync_ownerless.sql ##########

-- =============================================================================
-- 02_ressel_sync_ownerless.sql
--
-- Ressel sync data is written by the `ressel-vinted-sync` Edge Function using
-- the SERVICE ROLE key. Under that role `auth.uid()` is NULL, so the existing
-- `user_id uuid NOT NULL DEFAULT auth.uid()` columns reject every insert.
--
-- Decision: rows produced by the sync are "ownerless" (`user_id IS NULL`) and
-- shared read-only-ish across authenticated users (they can be updated/marked
-- read, exactly like the pre-existing global ressel_wishlist_* tables).
-- Rows created by the app itself keep `user_id = auth.uid()` and stay private.
--
-- Idempotent: safe to replay.
-- =============================================================================

begin;

-- 1) user_id becomes nullable on the 8 sync targets ---------------------------
alter table public.ressel_products          alter column user_id drop not null;
alter table public.ressel_orders            alter column user_id drop not null;
alter table public.ressel_clients           alter column user_id drop not null;
alter table public.ressel_shipments         alter column user_id drop not null;
alter table public.ressel_returns           alter column user_id drop not null;
alter table public.ressel_alerts            alter column user_id drop not null;
alter table public.ressel_revenue_monthly   alter column user_id drop not null;
alter table public.ressel_platform_revenue  alter column user_id drop not null;

-- 2) brand-level deals store a brand id, not a wishlist item id --------------
alter table public.ressel_wishlist_deals
  drop constraint if exists ressel_wishlist_deals_wishlist_item_id_fkey;

-- 3) One ownerless revenue row per month (NULLs are distinct in UNIQUE) ------
create unique index if not exists ressel_revenue_monthly_ownerless_month_key
  on public.ressel_revenue_monthly (month)
  where user_id is null;

-- 4) Policies for the 8 sync tables -----------------------------------------
--    read/update/delete: own rows + ownerless rows
--    insert:            own rows only (app writes; sync uses service role)
do $$
declare
  t text;
begin
  foreach t in array array[
    'ressel_products','ressel_orders','ressel_clients','ressel_shipments',
    'ressel_returns','ressel_alerts','ressel_revenue_monthly','ressel_platform_revenue'
  ] loop
    execute format('drop policy if exists %I on public.%I', 'Users can read own '   || t, t);
    execute format('drop policy if exists %I on public.%I', 'Users can insert own ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Users can update own ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Users can delete own ' || t, t);

    execute format(
      'create policy %I on public.%I for select to authenticated '
      'using (user_id is null or user_id = (select auth.uid()))',
      'Users can read own ' || t, t);

    execute format(
      'create policy %I on public.%I for insert to authenticated '
      'with check (user_id = (select auth.uid()))',
      'Users can insert own ' || t, t);

    execute format(
      'create policy %I on public.%I for update to authenticated '
      'using (user_id is null or user_id = (select auth.uid())) '
      'with check (user_id is null or user_id = (select auth.uid()))',
      'Users can update own ' || t, t);

    -- Deletion of shared (ownerless) rows is reserved to the sync
    -- (service role). Users may only delete their own rows.
    execute format(
      'create policy %I on public.%I for delete to authenticated '
      'using (user_id = (select auth.uid()))',
      'Users can delete own ' || t, t);

    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- 5) Policies for the 3 shared wishlist tables -------------------------------
--    Previously `{public}` + auth.role() check; make the role explicit.
do $$
declare
  t text;
begin
  foreach t in array array[
    'ressel_wishlist_items','ressel_wishlist_brands','ressel_wishlist_deals'
  ] loop
    execute format('drop policy if exists %I on public.%I', 'Authenticated read '   || t, t);
    execute format('drop policy if exists %I on public.%I', 'Authenticated insert ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Authenticated update ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Authenticated delete ' || t, t);

    execute format('create policy %I on public.%I for select to authenticated using (true)', 'Authenticated read '   || t, t);
    execute format('create policy %I on public.%I for insert to authenticated with check (true)', 'Authenticated insert ' || t, t);
    execute format('create policy %I on public.%I for update to authenticated using (true) with check (true)', 'Authenticated update ' || t, t);
    execute format('create policy %I on public.%I for delete to authenticated using (true)', 'Authenticated delete ' || t, t);

    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

commit;


-- ########## 03_orders_atomic.sql ##########

-- Commandes atomiques : idempotence + décrément de stock concurrent-safe.
-- Idempotente : peut être ré-appliquée sans effet de bord.

alter table public.orders
  add column if not exists idempotency_key text unique,
  add column if not exists payment_mode text not null default 'test';

-- État d'un article (pièces uniques / vintage) : neuf, comme neuf, bon, satisfaisant.
alter table public.products
  add column if not exists condition text not null default '';

-- Décrément conditionnel : la mise à jour n'a lieu que si le stock est suffisant.
-- `update ... where stock >= qty` est atomique sous Postgres : deux ventes
-- simultanées de la dernière unité ne peuvent pas toutes deux réussir.
create or replace function public.decrement_product_stock(
  p_product_id uuid,
  p_quantity integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantité invalide';
  end if;

  update public.products
     set stock = stock - p_quantity
   where id = p_product_id
     and stock >= p_quantity;

  if not found then
    raise exception 'Stock insuffisant pour le produit %', p_product_id;
  end if;
end;
$$;

-- Réservé à la function Edge (service role) : un client anonyme ne doit pas
-- pouvoir décrémenter le stock directement.
revoke all on function public.decrement_product_stock(uuid, integer) from public, anon, authenticated;
grant execute on function public.decrement_product_stock(uuid, integer) to service_role;


-- ########## 04_orders_rls_lockdown.sql ##########

-- Verrouillage des commandes : plus aucun accès anonyme, plus aucun accès
-- entre marchands. Ces policies remplacement celles de 01_app_compat.sql
-- ("Anyone can ...") qui étaient permissives (OR) et neutralisaient le filtre
-- par boutique des migrations précédentes.
--
-- La création de commande passe exclusivement par la fonction Edge
-- `place-order` (service_role) : ni anon ni authenticated ne peuvent insérer
-- directement une commande ou une ligne de commande.
--
-- Idempotente : peut être ré-appliquée sans effet de bord.

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- ---------------------------------------------------------------------------
-- 1. Suppression des policies ouvertes / redondantes
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone can create orders" on public.orders;
drop policy if exists "Anyone can read orders" on public.orders;
drop policy if exists "Anyone can update pending orders" on public.orders;
drop policy if exists "Store owners can manage orders" on public.orders;
drop policy if exists "Merchants can read own store orders" on public.orders;
drop policy if exists "Merchants can update own store orders" on public.orders;

drop policy if exists "Store owners can manage order items" on public.order_items;
drop policy if exists "Merchants can read own store order items" on public.order_items;

-- ---------------------------------------------------------------------------
-- 2. Policies restrictives : le marchand ne voit que SA boutique
-- ---------------------------------------------------------------------------
create policy "Merchants can read own store orders"
  on public.orders for select
  to authenticated
  using (
    exists (
      select 1 from public.stores
      where stores.id = orders.store_id
        and stores.user_id = auth.uid()
    )
  );

create policy "Merchants can update own store orders"
  on public.orders for update
  to authenticated
  using (
    exists (
      select 1 from public.stores
      where stores.id = orders.store_id
        and stores.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.stores
      where stores.id = orders.store_id
        and stores.user_id = auth.uid()
    )
  );

create policy "Merchants can read own store order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders
      join public.stores on stores.id = orders.store_id
      where orders.id = order_items.order_id
        and stores.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Privilèges SQL : anon ne lit plus rien, authenticated ne crée plus rien
--    (le service_role, lui, conserve tous les droits et contourne la RLS).
-- ---------------------------------------------------------------------------
revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;

grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;


-- ########## 05_ressel_ownership_hardening.sql ##########

-- =============================================================================
-- 05_ressel_ownership_hardening.sql
--
-- Durcissement global du RLS des tables Ressel (suite à l'audit RLS).
--
-- 1) Les données « ownerless » (user_id IS NULL) sont SUPPRIMÉES, jamais
--    réattribuées à l'utilisateur connecté : aucun authentifié ne doit hériter
--    de données sans propriétaire (héritage des policies migration 02 du type
--    `user_id IS NULL OR auth.uid() = user_id`). Les tables concernées sont
--    vides en production, mais le DELETE rend la migration sûre sur un dump.
-- 2) user_id devient NOT NULL sur TOUTES les tables ressel_* qui le portent,
--    avec FK vers auth.users(id) ON DELETE CASCADE si elle n'existe pas déjà.
-- 3) Les 4 tables wishlist (sans user_id jusqu'ici) reçoivent la colonne
--    `user_id UUID NOT NULL DEFAULT auth.uid()` (ajout nullable puis backfill
--    par suppression des lignes ownerless + SET NOT NULL, afin que l'ajout de
--    colonne ne casse pas sur un DEFAULT auth.uid() évalué à NULL hors session
--    authentifiée, cas typique de la Management API).
-- 4) TOUTES les policies existantes des 39 tables du dump sont supprimées,
--    puis remplacées par exactement 4 policies canoniques :
--      SELECT / INSERT / UPDATE / DELETE — TO authenticated — auth.uid() = user_id.
--
-- Règles à respecter après cette migration :
--   * Aucune policy anon / public / USING(true) / auth.role()=... ne doit
--     rester sur une table ressel_*. Toute policy `{public}`, `anon`,
--     `USING (true)` ou `user_id IS NULL OR ...` réintroduite est une
--     régression de sécurité.
--   * L'ingestion serveur (Edge Functions, ex. ressel-vinted-sync) reste le
--     SEUL chemin autorisé pour écrire des lignes avec un user_id explicite :
--     elle passe par le SERVICE ROLE, qui contourne le RLS. Le client
--     `authenticated` ne peut écrire que ses propres lignes
--     (WITH CHECK auth.uid() = user_id).
--
-- Idempotente : peut être rejouée sans effet de bord.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0) Policies {public} historiques de ressel_wishlist_searches -----------------
--    (balayées à nouveau par l'étape 3, supprimées explicitement ici car
--     c'est la seule wishlist encore en `{public}` + auth.role() dans le dump).
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated read ressel_wishlist_searches"   ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated insert ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated update ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated delete ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can read ressel_wishlist_searches"   ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can insert ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can update ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can delete ressel_wishlist_searches" ON public.ressel_wishlist_searches;

-- -----------------------------------------------------------------------------
-- 1) Ajout de user_id aux 4 tables wishlist ------------------------------------
--    Colonne ajoutée nullable d'abord : DEFAULT auth.uid() est évalué à NULL
--    sans JWT (Management API), donc un `ADD COLUMN ... NOT NULL` échouerait
--    si la table contient des lignes. L'étape 2 supprime ces lignes ownerless
--    puis pose le NOT NULL (et la FK), y compris pour ces 4 tables.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'ressel_wishlist_brands',
    'ressel_wishlist_deals',
    'ressel_wishlist_items',
    'ressel_wishlist_searches'
  ] LOOP
    EXECUTE format(
      'alter table public.%I add column if not exists user_id uuid default auth.uid()',
      t);
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 2) Propriété obligatoire sur TOUTES les tables ressel_* ayant user_id --------
--    DELETE des lignes ownerless, SET NOT NULL, puis FK auth.users ON DELETE
--    CASCADE si absente. Le DELETE ne touche que `user_id IS NULL` : les données
--    démo des tables déjà NOT NULL (ex. ressel_subscription_plans) sont conservées.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
  fk_exists boolean;
BEGIN
  FOR r IN
    SELECT c.table_name::text AS table_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name::text ~ '^ressel_'
      AND c.column_name = 'user_id'
      -- Les vues (ex. ressel_margins, ressel_monthly_revenue) exposent aussi
      -- user_id dans information_schema.columns : ALTER COLUMN SET NOT NULL
      -- échoue dessus (42809). On ne touche que les tables de base.
      AND EXISTS (
        SELECT 1 FROM information_schema.tables t
        WHERE t.table_schema = 'public'
          AND t.table_name = c.table_name
          AND t.table_type = 'BASE TABLE'
      )
    ORDER BY c.table_name
  LOOP
    -- 2a. Suppression des données sans propriétaire (jamais de réattribution).
    EXECUTE format('delete from public.%I where user_id is null', r.table_name);

    -- 2b. Propriété obligatoire.
    EXECUTE format('alter table public.%I alter column user_id set not null', r.table_name);

    -- 2c. FK vers auth.users(id) ON DELETE CASCADE si elle n'existe pas déjà
    --     (les tables de 00005 ont déjà cette FK : elle est détectée et conservée).
    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint k
      WHERE k.conrelid = format('%I.%I', 'public', r.table_name)::regclass
        AND k.contype = 'f'
        AND k.confrelid = 'auth.users'::regclass
        AND EXISTS (
          SELECT 1
          FROM unnest(k.conkey) AS x(attnum)
          JOIN pg_attribute a
            ON a.attrelid = k.conrelid
           AND a.attnum = x.attnum
          WHERE a.attname = 'user_id'
        )
    ) INTO fk_exists;

    IF NOT fk_exists THEN
      EXECUTE format(
        'alter table public.%I add constraint %I foreign key (user_id) references auth.users(id) on delete cascade',
        r.table_name,
        r.table_name || '_user_id_fkey');
    END IF;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 3) RLS : suppression de TOUTES les policies puis 4 policies canoniques ------
--    39 tables ressel_* du dump (35 + 4 wishlist). Le balayage pg_policies
--    supprime chaque policy par son nom réel, quelle que soit son ancienne
--    formulation ({public}, anon, USING(true), auth.role(), IS NULL OR ...).
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tables text[] := ARRAY[
    'ressel_affiliate_referrals',
    'ressel_affiliates',
    'ressel_ai_descriptions',
    'ressel_alerts',
    'ressel_bank_transactions',
    'ressel_chatbot_messages',
    'ressel_clients',
    'ressel_competitors',
    'ressel_coupons',
    'ressel_ecommerce_connectors',
    'ressel_margin_by_platform',
    'ressel_newsletter_campaigns',
    'ressel_notification_rules',
    'ressel_orders',
    'ressel_payment_transactions',
    'ressel_platform_connections',
    'ressel_platform_revenue',
    'ressel_pricing_suggestions',
    'ressel_product_reviews',
    'ressel_products',
    'ressel_purchase_order_items',
    'ressel_purchase_orders',
    'ressel_repricing_rules',
    'ressel_returns',
    'ressel_revenue_monthly',
    'ressel_shipments',
    'ressel_shipping_zones',
    'ressel_stock_forecasts',
    'ressel_subscription_plans',
    'ressel_suppliers',
    'ressel_support_chatbots',
    'ressel_tax_reports',
    'ressel_vat_rates',
    'ressel_warehouse_stock',
    'ressel_warehouses',
    'ressel_wishlist_brands',
    'ressel_wishlist_deals',
    'ressel_wishlist_items',
    'ressel_wishlist_searches'
  ];
  drop_statements text[];
  stmt text;
  t text;
BEGIN
  -- 3a. Matérialisation des DROP avant exécution (catalogue pg_policies lu une
  --     seule fois, puis parcours : pas de curseur invalidé par les DDL).
  SELECT COALESCE(
           array_agg(format('drop policy %I on public.%I', p.policyname, p.tablename)),
           ARRAY[]::text[]
         )
  INTO drop_statements
  FROM pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename::text = ANY(tables);

  FOREACH stmt IN ARRAY drop_statements LOOP
    EXECUTE stmt;
  END LOOP;

  -- 3b. Recréation des 4 policies strictement privées par table.
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('alter table public.%I enable row level security', t);

    -- Défense en profondeur : plus aucun accès anon / PUBLIC sur ces tables.
    EXECUTE format('revoke all on public.%I from anon, public', t);
    EXECUTE format('grant select, insert, update, delete on public.%I to authenticated', t);

    EXECUTE format(
      'create policy %I on public.%I for select to authenticated using (auth.uid() = user_id)',
      'Users can read own ' || t, t);

    EXECUTE format(
      'create policy %I on public.%I for insert to authenticated with check (auth.uid() = user_id)',
      'Users can insert own ' || t, t);

    EXECUTE format(
      'create policy %I on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      'Users can update own ' || t, t);

    EXECUTE format(
      'create policy %I on public.%I for delete to authenticated using (auth.uid() = user_id)',
      'Users can delete own ' || t, t);
  END LOOP;
END $$;

COMMIT;


-- ########## 06_ressel_unknown_margin_nullable.sql ##########

-- =============================================================================
-- 06 — Valeurs de marge inconnues = NULL (et non 0)
--
-- Le schéma initial imposait `not null default 0` sur les champs de coût/gain.
-- Un import (Vinted, CSV, marketplace) qui ne connaît pas le coût d'achat
-- devait donc écrire 0, ce qui était ensuite affiché comme un vrai gain de 0 €
-- dans les KPI — un chiffre inventé.
--
-- Cette migration rend ces colonnes nullable afin de distinguer :
--   NULL → coût/gain non renseigné (KPI « gain inconnu », jamais 0 €)
--   0    → valeur réellement saisie par le marchand
--
-- Aucune policy RLS n'est modifiée : ces tables restent protégées par la
-- migration 05 (`auth.uid() = user_id`, TO authenticated, REVOKE anon/PUBLIC).
-- =============================================================================

alter table public.ressel_orders
  alter column profit drop not null;

alter table public.ressel_products
  alter column cost_price drop not null,
  alter column margin drop not null;

alter table public.ressel_revenue_monthly
  alter column profit drop not null;

alter table public.ressel_platform_revenue
  alter column profit drop not null;

-- Les lignes historiques éventuelles écrites avec le sentinel 0 deviennent
-- inconnues : on ne peut pas prouver qu'un 0 était un vrai gain saisi.
update public.ressel_orders set profit = null where profit = 0;
update public.ressel_products set cost_price = null where cost_price = 0;
update public.ressel_products set margin = null where margin = 0;
update public.ressel_revenue_monthly set profit = null where profit = 0;
update public.ressel_platform_revenue set profit = null where profit = 0;


-- ########## 07_ressel_public_product_link.sql ##########

-- =============================================================================
-- 07 — Lien entre un article Ressel et sa fiche publique
--
-- `ressel_products` reste strictement privé (RLS 05, authenticated uniquement).
-- Pour qu'un article « publié » soit réellement visible et commandable par un
-- visiteur, on le duplication volontairement dans `public.products` (catalogue
-- public de la boutique, déjà lisible en anon sur les lignes `status='active'`).
--
-- Cette colonne mémorise l'uuid de la fiche publique afin que :
--   • republier mette à jour la même fiche (pas de doublon) ;
--   • archiver retire l'article du catalogue public ;
--   • le lien copié `/store/:id/products/:publicId` résolve vraiment.
--
-- Aucune policy n'est assouplie : aucun accès anon n'est ajouté à Ressel.
-- =============================================================================

alter table public.ressel_products
  add column if not exists public_product_id uuid references public.products(id) on delete set null;

create index if not exists ressel_products_public_product_id_idx
  on public.ressel_products (public_product_id)
  where public_product_id is not null;


-- ########## 08_profiles_role_hardening.sql ##########

-- =============================================================
-- 08 — Durcissement du rôle profiles (anti élévation de privilèges)
-- =============================================================
-- Contexte : la policy "Users can update own profile" autorise un
-- utilisateur authentifié à écrire toutes les colonnes de sa ligne,
-- y compris `role`. Un PATCH REST avec un JWT normal a permis de
-- passer un compte de 'user' à 'ressel' (200 OK), puis potentiellement
-- à 'admin'. Le champ `role` pilote l'accès à /admin, /ressel et aux
-- policies SQL `is_admin()` : c'est donc un contrôle de sécurité.
--
-- Correctif : un trigger BEFORE verrouille l'écriture de `role` pour
-- tout appelant JWT `authenticated` ou `anon`. Les changements de rôle
-- légitimes restent possibles via `service_role` (Edge Functions,
-- scripts d'admin) ou via SQL direct (Studio / Management API /
-- psql), où aucun claim JWT n'est positionné.
--
-- Note : `src/components/PlanSelectModal.tsx` faisait un
-- `update({ role: plan.id })` côté navigateur. Ce composant n'est
-- plus utilisé (aucun import) ; ce chemin restera bloqué, ce qui est
-- souhaitable : l'octroi d'un plan doit être validé côté serveur.
-- =============================================================

create or replace function public.enforce_profiles_role_server_side()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller text := nullif(current_setting('request.jwt.claim.role', true), '');
begin
  -- SQL direct / service_role : aucun claim ou rôle privilégié -> laisser passer.
  if v_caller not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'UPDATE' and new.role is distinct from old.role then
    raise exception 'Le rôle du profil ne peut pas être modifié depuis le client.'
      using errcode = '42501';
  end if;

  if tg_op = 'INSERT' and new.role is distinct from 'user' then
    raise exception 'Le rôle du profil ne peut pas être défini depuis le client.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

comment on function public.enforce_profiles_role_server_side() is
  'Bloque toute écriture client de profiles.role (élévation de privilèges).';

drop trigger if exists trg_enforce_profiles_role on public.profiles;
create trigger trg_enforce_profiles_role
  before insert or update of role on public.profiles
  for each row execute function public.enforce_profiles_role_server_side();


-- ########## 09_quota_rpc.sql ##########

-- Quotas serveur : une seule source de vérité, non contournable depuis le front.
-- Chaque Edge Function facturée appelle consume_quota_credit AVANT tout service tiers.

create table if not exists public.quotas_usage (
  user_id       uuid        not null references auth.users(id) on delete cascade,
  bucket        text        not null default 'ai',
  minute_bucket timestamptz not null,
  minute_count  integer     not null default 0,
  month_bucket  timestamptz not null,
  month_count   integer     not null default 0,
  updated_at    timestamptz not null default now(),
  primary key (user_id, bucket)
);

alter table public.quotas_usage enable row level security;

-- Aucun accès direct : seules les Edge Functions (service_role) écrivent ici.
revoke all on public.quotas_usage from anon, authenticated;

create or replace function public.consume_quota_credit(
  p_user_id       uuid,
  p_bucket        text    default 'ai',
  p_monthly_limit integer default null,
  p_rate_limit    integer default 20
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_minute        timestamptz := date_trunc('minute', now());
  v_month         timestamptz := date_trunc('month', now());
  v_minute_bucket timestamptz;
  v_minute_count  integer;
  v_month_bucket  timestamptz;
  v_month_count   integer;
begin
  if p_bucket is null or length(p_bucket) > 32 then
    return jsonb_build_object('allowed', false, 'reason', 'invalid_bucket');
  end if;

  insert into public.quotas_usage (user_id, bucket, minute_bucket, minute_count, month_bucket, month_count)
  values (p_user_id, p_bucket, v_minute, 0, v_month, 0)
  on conflict (user_id, bucket) do nothing;

  -- Verrouille la ligne : les appels concurrents sont sérialisés.
  select minute_bucket, minute_count, month_bucket, month_count
    into v_minute_bucket, v_minute_count, v_month_bucket, v_month_count
    from public.quotas_usage
   where user_id = p_user_id and bucket = p_bucket
   for update;

  if v_minute_bucket <> v_minute then
    v_minute_count := 0;
  end if;
  if v_month_bucket <> v_month then
    v_month_count := 0;
  end if;

  if v_minute_count >= p_rate_limit then
    return jsonb_build_object('allowed', false, 'reason', 'rate_limit');
  end if;
  if p_monthly_limit is not null and v_month_count >= p_monthly_limit then
    return jsonb_build_object('allowed', false, 'reason', 'monthly_quota');
  end if;

  update public.quotas_usage
     set minute_bucket = v_minute, minute_count = v_minute_count + 1,
         month_bucket  = v_month,  month_count  = v_month_count + 1,
         updated_at    = now()
   where user_id = p_user_id and bucket = p_bucket;

  return jsonb_build_object('allowed', true, 'remaining_minute', p_rate_limit - v_minute_count - 1);
end;
$$;

revoke all on function public.consume_quota_credit(uuid, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_quota_credit(uuid, text, integer, integer) to service_role;


-- ########## 10_sandbox_instances.sql ##########

-- Les sandboxes E2B sont détenus par un utilisateur : un tiers ne peut pas
-- reconnecter ou détruire le sandbox d'autrui (vérification dans l'Edge Function).
create table if not exists public.sandbox_instances (
  sandbox_id  text        primary key,
  user_id     uuid        not null references auth.users(id) on delete cascade,
  preview_url text,
  created_at  timestamptz not null default now()
);

alter table public.sandbox_instances enable row level security;
revoke all on public.sandbox_instances from anon, authenticated;

create index if not exists sandbox_instances_user_id_idx
  on public.sandbox_instances (user_id);


-- ########## 11_rls_licenses.sql ##########

-- =============================================================
-- 11_rls_licenses.sql
-- Durcissement des licences : l'activation est une opération serveur
-- atomique. Le navigateur ne peut plus lire les clés disponibles,
-- ni créer ou activer une clé directement.
--
-- À appliquer APRÈS 01_app_compat.sql. Idempotent.
-- =============================================================

-- 1. Supprimer les policies permissives de 01_app_compat.sql / 00001_initial_schema.sql
drop policy if exists "Anyone can read available license keys" on public.license_keys;
drop policy if exists "Anyone can activate a license key" on public.license_keys;
drop policy if exists "Authenticated can create license keys" on public.license_keys;
drop policy if exists "Admin can manage license keys" on public.license_keys;
drop policy if exists "Admins can delete license keys" on public.license_keys;

-- 2. Policies strictes.
--    Un utilisateur ne voit que SA propre clé (liée à son uid), jamais
--    le catalogue des clés disponibles. L'admin garde la gestion.
create policy "Users can read own license key"
  on public.license_keys for select
  to authenticated
  using (activated_by = auth.uid()::text);

create policy "Admins can read all license keys"
  on public.license_keys for select
  to authenticated
  using (public.is_admin());

-- L'insertion reste possible pour l'admin (onglet Licences) mais uniquement
-- en statut « available » : toute valeur de statut favorable est refusée.
create policy "Admins can insert license keys"
  on public.license_keys for insert
  to authenticated
  with check (public.is_admin() and status = 'available');

create policy "Admins can update license keys"
  on public.license_keys for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete license keys"
  on public.license_keys for delete
  to authenticated
  using (public.is_admin());

-- 3. Activation atomique côté serveur.
--    - l'appelant est toujours auth.uid() : aucun uid transmis par le client ;
--    - SELECT ... FOR UPDATE sérialise les activations concurrentes ;
--    - la clé et le profil sont mis à jour dans la même transaction ;
--    - security definer permet l'écriture même si l'utilisateur n'a pas de
--      policy UPDATE (c'est précisément le but).
create or replace function public.activate_license_key(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.license_keys%rowtype;
begin
  if v_uid is null then
    raise exception using message = 'auth_required';
  end if;

  if p_key is null or length(trim(p_key)) not between 8 and 64 then
    raise exception using message = 'invalid_license_key';
  end if;

  select *
    into v_row
    from public.license_keys
   where key = upper(trim(p_key))
   for update;

  if not found then
    raise exception using message = 'invalid_license_key';
  end if;

  if v_row.status <> 'available' then
    raise exception using message = 'license_already_used';
  end if;

  update public.license_keys
     set status       = 'active',
         activated_by = v_uid::text,
         activated_at = now()
   where id = v_row.id;

  update public.profiles
     set license_key    = v_row.key,
         license_active = true
   where id = v_uid;

  if not found then
    raise exception using message = 'profile_missing';
  end if;

  return jsonb_build_object(
    'ok', true,
    'key', v_row.key,
    'plan', v_row.plan,
    'plan_label', v_row.plan_label,
    'is_lifetime', v_row.is_lifetime
  );
end;
$$;

revoke all on function public.activate_license_key(text) from public, anon;
grant execute on function public.activate_license_key(text) to authenticated;


-- ########## 12_admin_2fa_hardening.sql ##########

-- =============================================================
-- 12_admin_2fa_hardening.sql
-- Support serveur de la 2FA admin : plus de secret en mémoire ni de
-- code de vérification en clair, et plus d'activation possible depuis
-- le navigateur. Idempotent.
-- =============================================================

alter table public.profiles
  add column if not exists totp_pending_secret text,
  add column if not exists totp_failed_attempts integer not null default 0,
  add column if not exists totp_locked_until timestamptz,
  add column if not exists verify_code_hash text,
  add column if not exists verify_attempts integer not null default 0,
  add column if not exists email_verified_at timestamptz;

-- Ces colonnes ne peuvent être écrites que par la Edge Function
-- (service_role). Les autres colonnes du profil restent modifiables
-- par l'utilisateur selon les policies RLS existantes.
revoke update (totp_secret, totp_enabled, totp_pending_secret, totp_failed_attempts, totp_locked_until) on public.profiles from authenticated;
revoke update (verify_code, verify_code_hash, verify_code_expires, verify_attempts, last_verify_sent_at, email_verified_at) on public.profiles from authenticated;

-- Les codes en clair historiques ne doivent plus être utilisés.
update public.profiles
   set verify_code = null
 where verify_code is not null;


-- ########## 13_webhook_events.sql ##########

-- =============================================================
-- 13_webhook_events.sql
-- Webhooks Stripe : idempotence + écriture atomique de l'abonnement.
-- Un événement signé ne doit produire qu'une seule écriture, et le
-- plan ne peut être écrit que par une valeur de price Stripe configurée
-- côté serveur (jamais par le navigateur). Idempotent.
-- =============================================================

create table if not exists public.webhook_events (
  id text primary key,
  type text not null,
  received_at timestamptz not null default now()
);

alter table public.webhook_events enable row level security;

-- Aucune policy : seul service_role (Edge Function) peut lire/écrire.
-- Le RPC ci-dessous est le seul point d'entrée autorisé.

create or replace function public.record_webhook_event(
  p_event_id text,
  p_type text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inserted integer;
begin
  if p_event_id is null or length(p_event_id) = 0 then
    raise exception 'event id required';
  end if;

  insert into public.webhook_events (id, type)
  values (p_event_id, p_type)
  on conflict (id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted = 1;
end;
$$;

revoke all on function public.record_webhook_event(text, text) from public, anon, authenticated;
grant execute on function public.record_webhook_event(text, text) to service_role;

-- Rétention : 90 jours couvrent largement les rejouages Stripe.
create index if not exists idx_webhook_events_received_at
  on public.webhook_events (received_at);

-- -------------------------------------------------------------
-- Écriture atomique abonnement + profil. Le plan est validé côté SQL
-- (liste blanche), ce qui interdit toute valeur venue du client.
-- -------------------------------------------------------------
create or replace function public.sync_stripe_subscription(
  p_user_id uuid,
  p_stripe_subscription_id text,
  p_status text,
  p_plan text default null,
  p_stripe_customer_id text default null,
  p_period_start timestamptz default null,
  p_period_end timestamptz default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := p_user_id;
  v_plan text;
  v_credits integer;
  v_stores integer;
  v_active boolean;
  v_updated integer;
begin
  if p_status not in ('active', 'cancelled', 'past_due', 'trialing') then
    raise exception 'invalid subscription status';
  end if;
  v_active := p_status in ('active', 'trialing');

  if p_plan is not null then
    if p_plan not in ('starter', 'pro', 'enterprise') then
      raise exception 'invalid plan';
    end if;
    v_plan := p_plan;
    v_credits := case p_plan when 'enterprise' then 999 when 'pro' then 50 else 10 end;
    v_stores := case p_plan when 'enterprise' then 999 when 'pro' then 3 else 1 end;
  end if;

  if v_user_id is null and p_stripe_subscription_id is not null then
    select s.user_id into v_user_id
      from public.subscriptions s
     where s.stripe_subscription_id = p_stripe_subscription_id
     limit 1;
  end if;

  if v_user_id is null then
    return null;
  end if;

  update public.subscriptions
     set status = p_status,
         plan = coalesce(v_plan, plan),
         stripe_subscription_id = coalesce(p_stripe_subscription_id, stripe_subscription_id),
         stripe_customer_id = coalesce(p_stripe_customer_id, stripe_customer_id),
         current_period_start = coalesce(p_period_start, current_period_start),
         current_period_end = coalesce(p_period_end, current_period_end),
         ai_credits_limit = coalesce(v_credits, ai_credits_limit),
         stores_limit = coalesce(v_stores, stores_limit),
         updated_at = now()
   where user_id = v_user_id;
  get diagnostics v_updated = row_count;

  if v_updated = 0 then
    if v_plan is null then
      -- Aucun abonnement connu et aucun plan vérifié : ne rien inventer.
      return null;
    end if;
    insert into public.subscriptions (
      user_id, plan, status, stripe_subscription_id, stripe_customer_id,
      current_period_start, current_period_end, ai_credits_limit, stores_limit
    ) values (
      v_user_id, v_plan, p_status, p_stripe_subscription_id, p_stripe_customer_id,
      coalesce(p_period_start, now()), coalesce(p_period_end, now()), v_credits, v_stores
    );
  end if;

  update public.profiles
     set license_active = v_active
   where id = v_user_id;

  return v_user_id;
end;
$$;

revoke all on function public.sync_stripe_subscription(uuid, text, text, text, text, timestamptz, timestamptz)
  from public, anon, authenticated;
grant execute on function public.sync_stripe_subscription(uuid, text, text, text, text, timestamptz, timestamptz)
  to service_role;


-- ########## 14_storefront.sql ##########

-- Vitrine publique des boutiques : remplace l'appel au backend custom
-- (VITE_BACKEND_URL) par une RPC unique, avec allowlist explicite de colonnes.
-- Aucun secret n'est exposé : ni mot de passe de boutique, ni coût/marge produit,
-- ni métriques financières, ni identifiant du propriétaire.

-- Limite de fréquence par visiteur (la clé est un hash SHA-256 de l'IP, calculé
-- côté Edge Function : l'IP brute n'est jamais persistée).
create table if not exists public.storefront_rate_limit (
  client_key    text        primary key,
  minute_bucket timestamptz not null,
  minute_count  integer     not null default 0,
  updated_at    timestamptz not null default now()
);

alter table public.storefront_rate_limit enable row level security;
revoke all on public.storefront_rate_limit from anon, authenticated;

create or replace function public.consume_public_rate_limit(
  p_client_key text,
  p_limit      integer default 60
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_minute timestamptz := date_trunc('minute', now());
  v_limit  integer     := greatest(1, least(coalesce(p_limit, 60), 300));
  v_count  integer     := 0;
begin
  if p_client_key is null or length(p_client_key) <> 64 then
    return jsonb_build_object('allowed', false, 'reason', 'invalid_key');
  end if;

  insert into public.storefront_rate_limit (client_key, minute_bucket, minute_count)
  values (p_client_key, v_minute, 1)
  on conflict (client_key) do update
    set minute_count = case
          when public.storefront_rate_limit.minute_bucket = excluded.minute_bucket
          then public.storefront_rate_limit.minute_count + 1
          else 1
        end,
        minute_bucket = excluded.minute_bucket,
        updated_at = now()
  returning minute_count into v_count;

  if v_count > v_limit then
    return jsonb_build_object('allowed', false, 'reason', 'rate_limit');
  end if;

  return jsonb_build_object('allowed', true, 'remaining', v_limit - v_count);
end;
$$;

revoke all on function public.consume_public_rate_limit(text, integer) from public;
grant execute on function public.consume_public_rate_limit(text, integer) to service_role;

-- Lecture publique : une seule RPC, security definer, colonnes filtrées.
-- Elle ne renvoie que les boutiques 'active' et les produits 'active'.
create or replace function public.get_public_storefront(p_subdomain text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store    jsonb;
  v_products jsonb;
begin
  if p_subdomain is null or p_subdomain !~ '^[a-z0-9][a-z0-9-]{1,62}$' then
    return null;
  end if;

  select jsonb_build_object(
    'id', s.id,
    'name', s.name,
    'tagline', s.tagline,
    'niche', s.niche,
    'description', s.description,
    'logo_concept', s.logo_concept,
    'primary_color', s.primary_color,
    'secondary_color', s.secondary_color,
    'font_style', s.font_style,
    'subdomain', s.subdomain,
    'cover_image_url', s.cover_image_url,
    'currency', s.currency,
    'target_audience', s.target_audience,
    'pricing_strategy', s.pricing_strategy
  )
  into v_store
  from public.stores s
  where lower(s.subdomain) = lower(p_subdomain)
    and s.status = 'active'
  limit 1;

  if v_store is null then
    return null;
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'store_id', p.store_id,
      'name', p.name,
      'description', p.description,
      'price', p.price,
      'compare_at_price', p.compare_at_price,
      'category', p.category,
      'image_url', p.image_url,
      'stock', p.stock,
      'sku', p.sku,
      'is_physical', p.is_physical,
      'tags', p.tags
    )
    order by p.created_at desc
  ), '[]'::jsonb)
  into v_products
  from public.products p
  where p.store_id = (v_store->>'id')::uuid
    and p.status = 'active';

  return jsonb_build_object('store', v_store, 'products', v_products);
end;
$$;

-- La RPC de vitrine est une lecture publique : aucun secret n'est retourné.
-- Le repli front l'appelle directement si l'Edge Function n'est pas déployée.
revoke all on function public.get_public_storefront(text) from public;
grant execute on function public.get_public_storefront(text) to anon, authenticated, service_role;


-- ########## 15_conversion_offers.sql ##########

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


-- ########## 20260519_bot_channels.sql ##########

-- Table for bot channel configuration
CREATE TABLE IF NOT EXISTS bot_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  title TEXT,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  last_scraped_id BIGINT DEFAULT 0
);

ALTER TABLE bot_channels ENABLE ROW LEVEL SECURITY;

-- Allow service role full access
CREATE POLICY "Allow service role all"
  ON bot_channels
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Insert the default channel from env
-- This will be done programmatically by the bot


-- ########## 20260519_scraped_products.sql ##########

CREATE TABLE IF NOT EXISTS scraped_products (
  id TEXT PRIMARY KEY,
  source_channel TEXT NOT NULL,
  source_message_id BIGINT NOT NULL,
  source_url TEXT NOT NULL,
  scraped_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  brand TEXT,
  model TEXT,
  category TEXT,
  price NUMERIC(10,2),
  currency TEXT DEFAULT 'EUR',
  best_offer NUMERIC(10,2),
  condition TEXT,
  authenticity TEXT,
  description TEXT,
  raw_text TEXT,
  images TEXT[] DEFAULT '{}',
  seller_username TEXT,
  seller_name TEXT,
  location TEXT,
  size TEXT,
  tags TEXT[] DEFAULT '{}',
  UNIQUE(source_channel, source_message_id)
);

-- Enable RLS
ALTER TABLE scraped_products ENABLE ROW LEVEL SECURITY;

-- Allow read access to anon (for the dashboard)
CREATE POLICY "Allow anon read"
  ON scraped_products
  FOR SELECT
  TO anon
  USING (true);

-- Allow insert/update from service role only
CREATE POLICY "Allow service role upsert"
  ON scraped_products
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Index for lookups
CREATE INDEX IF NOT EXISTS idx_scraped_products_channel
  ON scraped_products (source_channel, source_message_id DESC);

CREATE INDEX IF NOT EXISTS idx_scraped_products_authenticity
  ON scraped_products (authenticity);

CREATE INDEX IF NOT EXISTS idx_scraped_products_brand
  ON scraped_products (brand);

CREATE INDEX IF NOT EXISTS idx_scraped_products_price
  ON scraped_products (price);


-- ########## 20260525_store_deploy.sql ##########

ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS deploy_status TEXT NOT NULL DEFAULT 'none'
    CHECK (deploy_status IN ('none', 'deploying', 'deployed', 'error')),
  ADD COLUMN IF NOT EXISTS deploy_url TEXT,
  ADD COLUMN IF NOT EXISTS deployed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'brand'
    CHECK (theme IN ('brand', 'minimal', 'bold')),
  ADD COLUMN IF NOT EXISTS password TEXT,
  ADD COLUMN IF NOT EXISTS visit_count INTEGER NOT NULL DEFAULT 0;

-- ########## 16_store_catalog.sql ##########

-- =============================================================
-- 16_store_catalog.sql
-- Création du catalogue (boutique + produits) en une seule
-- opération serveur atomique. Le navigateur ne doit plus écrire
-- directement dans `stores` / `products` avec des identifiants
-- fabriqués côté client.
--
-- Idempotent. À appliquer après 00001_initial_schema.sql.
-- =============================================================

-- Journal d'idempotence : une clé de brief ne peut produire qu'un
-- seul catalogue. En cas d'erreur, la transaction entière est
-- annulée, y compris cette ligne : un nouvel essai peut réessayer.
CREATE TABLE IF NOT EXISTS public.store_catalog_writes (
  idempotency_key TEXT PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_catalog_writes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.store_catalog_writes FROM public, anon, authenticated;

-- -------------------------------------------------------------
-- save_store_catalog : insère boutique + produits ou retourne le
-- catalogue réellement enregistré lors d'une reprise.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_store_catalog(
  p_idempotency_key TEXT,
  p_store JSONB,
  p_products JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_key TEXT := btrim(coalesce(p_idempotency_key, ''));
  v_store_id UUID;
  v_existing_id UUID;
  v_name TEXT;
  v_slug_base TEXT;
  v_slug TEXT;
  v_suffix INTEGER := 1;
  v_item JSONB;
  v_item_name TEXT;
  v_item_price NUMERIC;
  v_item_stock INTEGER;
  v_index INTEGER := 0;
  v_max_products CONSTANT INTEGER := 50;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;

  IF length(v_key) < 12 OR length(v_key) > 128 OR v_key !~ '^[a-zA-Z0-9_-]+$' THEN
    RAISE EXCEPTION 'invalid_idempotency_key';
  END IF;

  -- Reprise : on ne recrée rien, on relit ce qui a réellement été écrit.
  SELECT store_id INTO v_existing_id
  FROM public.store_catalog_writes
  WHERE idempotency_key = v_key;

  IF v_existing_id IS NOT NULL THEN
    SELECT id INTO v_store_id
    FROM public.stores
    WHERE id = v_existing_id AND user_id = v_user;

    IF v_store_id IS NULL THEN
      RAISE EXCEPTION 'catalog_access_denied';
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'reused', true,
      'store', (SELECT to_jsonb(s) FROM public.stores s WHERE s.id = v_store_id),
      'products', (
        SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id), '[]'::jsonb)
        FROM public.products p WHERE p.store_id = v_store_id
      )
    );
  END IF;

  v_name := btrim(coalesce(p_store->>'name', ''));
  IF v_name = '' OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  IF jsonb_typeof(coalesce(p_products, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  IF jsonb_array_length(p_products) = 0 OR jsonb_array_length(p_products) > v_max_products THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  -- Validation complète avant la moindre écriture.
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_products)
  LOOP
    v_index := v_index + 1;
    v_item_name := btrim(coalesce(v_item->>'name', ''));
    IF v_item_name = '' OR length(v_item_name) > 160 THEN
      RAISE EXCEPTION 'invalid_catalog';
    END IF;

    BEGIN
      v_item_price := (v_item->>'price')::numeric;
      v_item_stock := coalesce((v_item->>'stock')::integer, 0);
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'invalid_catalog';
    END;

    IF v_item_price IS NULL OR v_item_price < 0 OR v_item_stock < 0 OR v_item_stock > 1000000 THEN
      RAISE EXCEPTION 'invalid_catalog';
    END IF;
  END LOOP;

  -- Sous-domaine unique, généré côté base : pas de collision ni de
  -- dépendance à un identifiant inventé par le navigateur.
  v_slug_base := regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g');
  v_slug_base := btrim(v_slug_base, '-');
  IF v_slug_base = '' THEN
    v_slug_base := 'boutique';
  END IF;
  v_slug_base := substring(v_slug_base from 1 for 40);
  v_slug := v_slug_base;

  WHILE EXISTS (SELECT 1 FROM public.stores WHERE subdomain = v_slug) LOOP
    v_suffix := v_suffix + 1;
    v_slug := substring(v_slug_base from 1 for (40 - length(v_suffix::text))) || '-' || v_suffix::text;
  END LOOP;

  INSERT INTO public.stores (
    user_id, name, tagline, niche, description, logo_concept,
    primary_color, secondary_color, font_style, subdomain,
    pricing_strategy, target_audience, status, ai_generated
  ) VALUES (
    v_user, v_name,
    coalesce(p_store->>'tagline', ''),
    coalesce(p_store->>'niche', ''),
    coalesce(p_store->>'description', ''),
    coalesce(p_store->>'logo_concept', ''),
    coalesce(nullif(p_store->>'primary_color', ''), '#6366f1'),
    coalesce(nullif(p_store->>'secondary_color', ''), '#8b5cf6'),
    coalesce(nullif(p_store->>'font_style', ''), 'Inter'),
    v_slug,
    coalesce(p_store->>'pricing_strategy', ''),
    coalesce(p_store->>'target_audience', ''),
    'draft', true
  ) RETURNING id INTO v_store_id;

  v_index := 0;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_products)
  LOOP
    v_index := v_index + 1;
    INSERT INTO public.products (
      store_id, name, description, price, compare_at_price, category,
      image_url, stock, sku, status, ai_generated, is_physical, weight, tags
    ) VALUES (
      v_store_id,
      v_item->>'name',
      coalesce(v_item->>'description', ''),
      (v_item->>'price')::numeric,
      (v_item->>'compare_at_price')::numeric,
      coalesce(nullif(v_item->>'category', ''), 'General'),
      nullif(v_item->>'image_url', ''),
      coalesce((v_item->>'stock')::integer, 0),
      substring(regexp_replace(lower(v_item->>'name'), '[^a-z0-9]+', '-', 'g') from 1 for 24)
        || '-' || lpad(v_index::text, 3, '0'),
      'draft',
      coalesce((v_item->>'ai_generated')::boolean, true),
      coalesce((v_item->>'is_physical')::boolean, true),
      (v_item->>'weight')::numeric,
      coalesce(
        (SELECT array_agg(t::text) FROM jsonb_array_elements_text(coalesce(v_item->'tags', '[]'::jsonb)) t),
        '{}'::text[]
      )
    );
  END LOOP;

  INSERT INTO public.store_catalog_writes (idempotency_key, store_id, user_id)
  VALUES (v_key, v_store_id, v_user);

  RETURN jsonb_build_object(
    'ok', true,
    'reused', false,
    'store', (SELECT to_jsonb(s) FROM public.stores s WHERE s.id = v_store_id),
    'products', (
      SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id), '[]'::jsonb)
      FROM public.products p WHERE p.store_id = v_store_id
    )
  );
END;
$$;

-- -------------------------------------------------------------
-- update_catalog_product_draft : ajuste prix/stock d'un produit
-- encore en brouillon. Le stock n'est pas mis à disposition avant
-- la publication vérifiée (étape suivante du parcours).
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_catalog_product_draft(
  p_product_id UUID,
  p_price NUMERIC,
  p_stock INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_row JSONB;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;
  IF p_price IS NULL OR p_price < 0 OR p_stock IS NULL OR p_stock < 0 THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  UPDATE public.products p
  SET price = p_price, stock = p_stock, updated_at = now()
  WHERE p.id = p_product_id
    AND p.status = 'draft'
    AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id = p.store_id AND s.user_id = v_user)
  RETURNING to_jsonb(p) INTO v_row;

  IF v_row IS NULL THEN
    RAISE EXCEPTION 'product_not_found';
  END IF;

  RETURN jsonb_build_object('ok', true, 'product', v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.save_store_catalog(TEXT, JSONB, JSONB) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_store_catalog(TEXT, JSONB, JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.update_catalog_product_draft(UUID, NUMERIC, INTEGER) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.update_catalog_product_draft(UUID, NUMERIC, INTEGER) TO authenticated;

-- ########## 17_store_publication.sql ##########

-- Publication vérifiable d'un catalogue enregistré.
--
-- Deux mécanismes distincts ne doivent pas être confondus :
--   * la vitrine BizFactory est régie par stores.status / products.status
--     et lue par get_public_storefront ; c'est ce que cette RPC pilote.
--   * le déploiement Vercel du builder écrit ailleurs (deploy_status /
--     deploy_url) et ne rend pas une boutique visible dans la vitrine.
--
-- La vérification est faite dans la même transaction : si les prédicats
-- publics ne sont pas remplis, l'exception annule les mises à jour.

create or replace function public.publish_store_catalog(p_store_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user   uuid := auth.uid();
  v_store  public.stores%rowtype;
  v_total  integer;
  v_active integer;
begin
  if v_user is null then
    raise exception 'auth_required';
  end if;

  select * into v_store
  from public.stores
  where id = p_store_id and user_id = v_user;

  if not found then
    raise exception 'catalog_access_denied';
  end if;

  if v_store.subdomain is null
     or v_store.subdomain !~ '^[a-z0-9][a-z0-9-]{1,62}$' then
    raise exception 'invalid_subdomain';
  end if;

  -- Un produit archivé n'est plus à vendre : la publication ne doit ni le
  -- compter, ni le valider, ni le réactiver. Seuls « draft » et « active »
  -- font partie du catalogue publiable.
  select count(*) into v_total
  from public.products
  where store_id = p_store_id and status <> 'archived';

  if v_total = 0 then
    raise exception 'empty_catalog';
  end if;

  if exists (
    select 1 from public.products
    where store_id = p_store_id
      and status <> 'archived'
      and (price is null or price < 0 or stock is null or stock < 0)
  ) then
    raise exception 'invalid_catalog';
  end if;

  update public.stores
  set status = 'active'
  where id = p_store_id and user_id = v_user;

  update public.products
  set status = 'active'
  where store_id = p_store_id and status <> 'archived';

  -- Mêmes prédicats que get_public_storefront : la boutique et ses produits
  -- publiable doivent être effectivement lisibles comme vitrine publique.
  -- Les produits archivés restent archivés et n'entrent pas dans ce compte.
  select count(*) into v_active
  from public.products
  where store_id = p_store_id and status = 'active';

  if v_active <> v_total then
    raise exception 'publication_not_verified';
  end if;

  if not exists (
    select 1 from public.stores
    where id = p_store_id and user_id = v_user and status = 'active'
  ) then
    raise exception 'publication_not_verified';
  end if;

  return jsonb_build_object(
    'ok', true,
    'store', jsonb_build_object(
      'id', v_store.id,
      'name', v_store.name,
      'subdomain', v_store.subdomain,
      'status', 'active'
    ),
    'products', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id,
        'name', p.name,
        'price', p.price,
        'stock', p.stock,
        'status', p.status
      ) order by p.created_at, p.id), '[]'::jsonb)
      from public.products p
      where p.store_id = p_store_id and p.status = 'active'
    ),
    'published_at', now()
  );
end;
$$;

revoke all on function public.publish_store_catalog(uuid) from public;
grant execute on function public.publish_store_catalog(uuid) to authenticated;

-- Retrait de la vitrine : remplace l'écriture directe de stores.status
-- par le navigateur, et vérifie que la boutique n'est plus lisible.
create or replace function public.pause_store_catalog(p_store_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user  uuid := auth.uid();
  v_store public.stores%rowtype;
begin
  if v_user is null then
    raise exception 'auth_required';
  end if;

  select * into v_store
  from public.stores
  where id = p_store_id and user_id = v_user;

  if not found then
    raise exception 'catalog_access_denied';
  end if;

  update public.stores
  set status = 'paused'
  where id = p_store_id and user_id = v_user;

  if exists (
    select 1 from public.stores
    where id = p_store_id and user_id = v_user and status = 'active'
  ) then
    raise exception 'publication_not_verified';
  end if;

  return jsonb_build_object(
    'ok', true,
    'store', jsonb_build_object(
      'id', v_store.id,
      'name', v_store.name,
      'subdomain', v_store.subdomain,
      'status', 'paused'
    )
  );
end;
$$;

revoke all on function public.pause_store_catalog(uuid) from public;
grant execute on function public.pause_store_catalog(uuid) to authenticated;


-- ########## 18_early_access_waitlist.sql ##########

-- =============================================================
-- 18_early_access_waitlist.sql
-- Liste d'attente et accès anticipé : sources de vérité côté serveur.
--
-- Le navigateur ne peut plus décider qu'une adresse est enregistrée ni
-- qu'un achat donne droit à la remise. L'éligibilité n'est accordée que
-- par une Edge Function services_role, après vérification d'un
-- PaymentIntent Stripe réellement payé. Idempotent.
-- =============================================================

-- -------------------------------------------------------------
-- 1. Liste d'attente : e-mails récupérables côté serveur.
--    Aucune policy SELECT/INSERT : seul le RPC security definer
--    ci-dessous est exposé, afin de normaliser et valider l'e-mail.
-- -------------------------------------------------------------
create table if not exists public.waitlist_entries (
  id uuid primary key default uuid_generate_v4(),
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.waitlist_entries enable row level security;

create or replace function public.join_waitlist(p_email text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_inserted integer;
begin
  if v_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' or length(v_email) > 254 then
    raise exception using message = 'invalid_email';
  end if;

  insert into public.waitlist_entries (email)
  values (v_email)
  on conflict (email) do nothing;

  get diagnostics v_inserted = row_count;
  -- Un nouvel enregistrement et un doublon sont tous deux une réussite :
  -- l'adresse est bien présente côté serveur dans les deux cas.
  return true;
end;
$$;

revoke all on function public.join_waitlist(text) from public;
grant execute on function public.join_waitlist(text) to anon, authenticated;

-- -------------------------------------------------------------
-- 2. Achats d'accès anticipé confirmés par Stripe.
--    Une seule ligne par PaymentIntent : webhook et confirmation
--    client ne peuvent pas accorder deux fois le même achat.
-- -------------------------------------------------------------
create table if not exists public.early_access_purchases (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  payment_intent_id text not null unique,
  amount_cents integer not null check (amount_cents = 3500),
  currency text not null check (currency = 'eur'),
  reference text not null unique,
  granted_at timestamptz not null default now()
);

alter table public.early_access_purchases enable row level security;

drop policy if exists "Users can read their own early access" on public.early_access_purchases;
create policy "Users can read their own early access"
  on public.early_access_purchases
  for select
  to authenticated
  using (user_id = auth.uid());

-- Lecture du statut par l'utilisateur connecté. Aucune écriture possible.
create or replace function public.get_early_access_status()
returns table (granted boolean, granted_at timestamptz, reference text)
language sql
stable
security invoker
set search_path = public
as $$
  select true, e.granted_at, e.reference
    from public.early_access_purchases e
   where e.user_id = auth.uid()
$$;

revoke all on function public.get_early_access_status() from public, anon;
grant execute on function public.get_early_access_status() to authenticated;

-- Écriture réservée à la vérification serveur d'un paiement Stripe.
create or replace function public.grant_early_access(
  p_payment_intent_id text,
  p_user_id uuid,
  p_amount_cents integer,
  p_currency text
)
returns table (reference text, granted_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reference text;
  v_granted_at timestamptz;
begin
  if p_payment_intent_id is null or p_payment_intent_id !~ '^pi_[A-Za-z0-9]+$' then
    raise exception using message = 'invalid_payment_intent';
  end if;
  if p_amount_cents <> 3500 or p_currency <> 'eur' then
    raise exception using message = 'invalid_amount';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception using message = 'profile_missing';
  end if;

  v_reference := 'BF-EARLY-' || upper(substr(md5(p_payment_intent_id), 1, 8));

  insert into public.early_access_purchases (
    user_id, payment_intent_id, amount_cents, currency, reference
  ) values (
    p_user_id, p_payment_intent_id, p_amount_cents, p_currency, v_reference
  )
  on conflict (payment_intent_id) do nothing;

  select e.reference, e.granted_at
    into v_reference, v_granted_at
    from public.early_access_purchases e
   where e.payment_intent_id = p_payment_intent_id;

  return query select v_reference, v_granted_at;
end;
$$;

revoke all on function public.grant_early_access(text, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.grant_early_access(text, uuid, integer, text) to service_role;

-- -------------------------------------------------------------
-- 3. Licences émises après paiement confirmé : plus de fausse clé
--    générée dans le navigateur.
-- -------------------------------------------------------------
alter table public.license_keys add column if not exists payment_intent_id text unique;

create or replace function public.issue_payment_license(
  p_payment_intent_id text,
  p_user_id uuid,
  p_plan text,
  p_plan_label text,
  p_amount_cents integer,
  p_is_lifetime boolean
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base integer;
  v_lifetime integer;
  v_eligible boolean := false;
  v_key text;
begin
  if p_payment_intent_id is null or p_payment_intent_id !~ '^pi_[A-Za-z0-9]+$' then
    raise exception using message = 'invalid_payment_intent';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception using message = 'profile_missing';
  end if;

  v_base := case p_plan
    when 'starter' then 2900 when 'pro' then 7900 when 'enterprise' then 19900 else null end;
  v_lifetime := case p_plan
    when 'pack_fashion' then 9900 when 'pack_tech' then 14900
    when 'pack_wellness' then 8900 when 'pack_home' then 7900 else null end;

  if coalesce(p_is_lifetime, false) then
    if v_lifetime is null or p_amount_cents <> v_lifetime then
      raise exception using message = 'invalid_amount';
    end if;
  else
    if v_base is null then
      raise exception using message = 'invalid_plan';
    end if;
    select exists (
      select 1 from public.early_access_purchases e where e.user_id = p_user_id
    ) into v_eligible;
    if p_amount_cents <> v_base
       and not (v_eligible and p_amount_cents = round(v_base * 0.4)::integer) then
      raise exception using message = 'invalid_amount';
    end if;
  end if;

  select l.key into v_key
    from public.license_keys l
   where l.payment_intent_id = p_payment_intent_id;
  if found then
    return v_key;
  end if;

  v_key := 'BF-' || upper(substr(md5(p_payment_intent_id || random()::text), 1, 6))
        || '-' || upper(substr(md5(p_payment_intent_id || clock_timestamp()::text), 1, 6))
        || '-' || upper(substr(md5(p_payment_intent_id || uuid_generate_v4()::text), 1, 6));

  insert into public.license_keys (
    key, plan, plan_label, price_paid, is_lifetime,
    status, activated_by, activated_at, payment_intent_id
  ) values (
    v_key, p_plan, p_plan_label, p_amount_cents / 100.0, coalesce(p_is_lifetime, false),
    'active', p_user_id::text, now(), p_payment_intent_id
  );

  update public.profiles
     set license_key = v_key, license_active = true
   where id = p_user_id;

  return v_key;
end;
$$;

revoke all on function public.issue_payment_license(text, uuid, text, text, integer, boolean)
  from public, anon, authenticated;
grant execute on function public.issue_payment_license(text, uuid, text, text, integer, boolean)
  to service_role;

-- ########## 19_pack_activation_rpc.sql ##########

-- Activation d'une clé de pack sans toucher à la licence principale
-- du profil (contrairement à activate_license_key).
--
-- Le navigateur ne fait aucune écriture dans license_keys : il ne
-- transmet que la clé saisie ; l'identité vient de auth.uid().
-- Une clé déjà activée est refusée (une seule activation par clé).

create or replace function public.activate_pack_key(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.license_keys%rowtype;
begin
  if v_uid is null then
    raise exception using message = 'auth_required';
  end if;

  if p_key is null or length(trim(p_key)) not between 8 and 64 then
    raise exception using message = 'invalid_license_key';
  end if;

  select *
    into v_row
    from public.license_keys
   where key = upper(trim(p_key))
   for update;

  if not found then
    raise exception using message = 'invalid_license_key';
  end if;

  if v_row.status <> 'available' then
    raise exception using message = 'license_already_used';
  end if;

  -- Une clé d'abonnement ne doit pas pouvoir être activée depuis la
  -- boîte de dialogue « Activer un pack ».
  if not coalesce(v_row.is_lifetime, false) and v_row.plan not like 'pack_%' then
    raise exception using message = 'invalid_pack_key';
  end if;

  update public.license_keys
     set status       = 'active',
         activated_by = v_uid::text,
         activated_at = now()
   where id = v_row.id;

  return jsonb_build_object(
    'ok', true,
    'key', v_row.key,
    'plan', v_row.plan,
    'plan_label', coalesce(v_row.plan_label, v_row.plan)
  );
end;
$$;

revoke all on function public.activate_pack_key(text) from public, anon;
grant execute on function public.activate_pack_key(text) to authenticated;


-- ########## 20_security_hardening.sql ##########
-- =============================================================
-- 20_security_hardening.sql
-- Durcissement des autorisations et des droits de paiement.
-- Idempotent : peut être rejoué sans effet de bord.
--
-- Principe : les droits (plan, abonnement, achat, paiement, rôle
-- administrateur) sont toujours déduits d'une écriture serveur vérifiée.
-- Le navigateur ne peut jamais les revendiquer lui-même.
-- =============================================================

-- ---------------------------------------------------------------------------
-- 1. Abonnements et achats : écritures réservées au serveur (service_role)
-- ---------------------------------------------------------------------------
drop policy if exists "Users can insert own purchases" on public.purchases;
drop policy if exists "Users can update own purchases" on public.purchases;
drop policy if exists "Users can delete own purchases" on public.purchases;
drop policy if exists "Users can insert own subscription" on public.subscriptions;
drop policy if exists "Users can update own subscription" on public.subscriptions;

revoke insert, update, delete on public.purchases from anon, authenticated;
revoke insert, update, delete on public.subscriptions from anon, authenticated;
grant select on public.purchases to authenticated;
grant select on public.subscriptions to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Commandes : le marchand peut gérer le traitement, jamais l'encaissement
--
-- Important : un `grant update on public.orders` (niveau table) rendait
-- inefficaces les `revoke update(colonne)`. On retire donc tout privilège
-- niveau table, puis on n'accorde que les colonnes de traitement autorisées.
-- ---------------------------------------------------------------------------
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;
grant update (status, notes) on public.orders to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Profils : rôle, licence et secrets 2FA hors de portée du navigateur
--
-- Même logique que pour `orders` : les grants génériques
-- (`grant all on all tables ...`) doivent être remplacés par une liste
-- explicite de colonnes lisibles / écrivables.
-- ---------------------------------------------------------------------------
revoke all on public.profiles from anon, authenticated;
grant select (
  id, email, name, role, license_key, license_active,
  referral_code, referred_by, referral_credits, trial_end,
  total_ai_credits_earned, created_at, updated_at
) on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant insert (id, email, name) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 4. État 2FA dans une table dédiée, inaccessible aux clients PostgREST
-- ---------------------------------------------------------------------------
create table if not exists public.admin_2fa_state (
  user_id             uuid primary key references auth.users(id) on delete cascade,
  totp_secret         text,
  totp_enabled        boolean not null default false,
  totp_pending_secret text,
  totp_failed_attempts integer not null default 0,
  totp_locked_until   timestamptz,
  verify_code_hash    text,
  verify_code_expires timestamptz,
  verify_attempts     integer not null default 0,
  email_verified_at   timestamptz,
  last_verify_sent_at timestamptz,
  admin_verified_at   timestamptz,
  updated_at          timestamptz not null default now()
);

alter table public.admin_2fa_state enable row level security;
revoke all on public.admin_2fa_state from anon, authenticated;
grant all on public.admin_2fa_state to service_role;

-- Migration unique des secrets historiques, puis effacement dans profiles.
insert into public.admin_2fa_state (
  user_id, totp_secret, totp_enabled, totp_pending_secret, totp_failed_attempts,
  totp_locked_until, verify_code_hash, verify_code_expires, verify_attempts,
  email_verified_at, last_verify_sent_at
)
select
  p.id,
  p.totp_secret,
  coalesce(p.totp_enabled, false),
  p.totp_pending_secret,
  coalesce(p.totp_failed_attempts, 0),
  p.totp_locked_until,
  p.verify_code_hash,
  null,
  coalesce(p.verify_attempts, 0),
  p.email_verified_at,
  null
from public.profiles p
where p.role = 'admin'
  and (p.totp_secret is not null or p.totp_pending_secret is not null or p.verify_code_hash is not null)
on conflict (user_id) do update set
  totp_secret = coalesce(public.admin_2fa_state.totp_secret, excluded.totp_secret),
  totp_enabled = public.admin_2fa_state.totp_enabled or excluded.totp_enabled,
  totp_pending_secret = coalesce(public.admin_2fa_state.totp_pending_secret, excluded.totp_pending_secret),
  admin_verified_at = public.admin_2fa_state.admin_verified_at;

update public.profiles
set totp_secret = null,
    totp_enabled = false,
    totp_pending_secret = null,
    totp_failed_attempts = 0,
    totp_locked_until = null,
    verify_code = null,
    verify_code_hash = null,
    verify_code_expires = null,
    verify_attempts = 0,
    email_verified_at = null,
    last_verify_sent_at = null
where totp_secret is not null
   or totp_enabled is true
   or totp_pending_secret is not null
   or verify_code is not null
   or verify_code_hash is not null
   or email_verified_at is not null;

-- ---------------------------------------------------------------------------
-- 5. Preuve 2FA récente, lue côté base par les fonctions sensibles
--
-- Seule l'action `verify-totp` de la Edge Function écrit `admin_verified_at`.
-- `verify-email` ne délivre jamais cette preuve. La validity est alignée sur
-- `PROOF_VALIDITY_MS = 15 minutes` côté front.
-- ---------------------------------------------------------------------------
create or replace function public.has_recent_admin_proof()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
      from public.admin_2fa_state s
     where s.user_id = auth.uid()
       and coalesce(s.totp_enabled, false) = true
       and s.totp_secret is not null
       and s.admin_verified_at is not null
       and s.admin_verified_at > now() - interval '15 minutes'
  );
$$;

comment on function public.has_recent_admin_proof() is
  'Vrai uniquement après une vérification TOTP récente (15 min) de l’admin courant.';

revoke all on function public.has_recent_admin_proof() from anon, public;
grant execute on function public.has_recent_admin_proof() to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Changement de rôle : admin + preuve 2FA récente, jamais d'écriture directe
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_user_role(
  p_user_id uuid,
  p_role text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if not public.has_recent_admin_proof() then
    raise exception 'admin_2fa_required' using errcode = '42501';
  end if;
  if p_role not in ('user', 'admin', 'free', 'starter', 'pro', 'enterprise') then
    raise exception 'invalid_role';
  end if;
  if p_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'cannot_downgrade_self';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
  if not found then
    raise exception 'user_not_found';
  end if;
end;
$$;

revoke all on function public.admin_set_user_role(uuid, text) from anon, public;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Offre gratuite : délivrance par RPC, jamais par écriture navigateur
-- ---------------------------------------------------------------------------
-- Le client ne peut plus insérer dans license_keys ni modifier
-- profiles.license_key/license_active. L'offre `free` est donc émise par une
-- fonction security definer, idempotente par utilisateur.
create or replace function public.activate_free_plan()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_existing text;
  v_key text;
begin
  if v_uid is null then
    raise exception 'auth_required';
  end if;

  select license_key into v_existing from public.profiles where id = v_uid;
  if not found then
    raise exception 'profile_missing';
  end if;
  if v_existing is not null and length(v_existing) > 0 then
    return jsonb_build_object('ok', true, 'key', v_existing, 'already_active', true);
  end if;

  v_key := 'BF-FREE-' || upper(substr(md5(v_uid::text || random()::text), 1, 6))
        || '-' || upper(substr(md5(clock_timestamp()::text || random()::text), 1, 6))
        || '-' || upper(substr(md5(uuid_generate_v4()::text || random()::text), 1, 6));

  insert into public.license_keys (
    key, plan, plan_label, price_paid, is_lifetime,
    status, activated_by, activated_at
  ) values (
    v_key, 'free', 'Free', 0, false,
    'active', v_uid::text, now()
  );

  update public.profiles
     set license_key = v_key, license_active = true
   where id = v_uid;

  return jsonb_build_object('ok', true, 'key', v_key, 'already_active', false);
end;
$$;

revoke all on function public.activate_free_plan() from anon, public;
grant execute on function public.activate_free_plan() to authenticated;



-- ########## 21_admin_license_rpc.sql ##########
-- =============================================================
-- 21_admin_license_rpc.sql
-- Génération et révocation des clés réservées à l'administration.
--
-- Depuis le durcissement des grants sur license_keys (migration 20),
-- le navigateur ne peut plus écrire directement dans cette table.
-- Les seules écritures autorisées passent par des RPC security definer
-- qui vérifient le rôle admin depuis profiles (jamais user_metadata).
-- =============================================================

create or replace function public.admin_generate_license_key(
  p_plan text,
  p_plan_label text,
  p_price_paid numeric,
  p_is_lifetime boolean
)
returns public.license_keys
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_row public.license_keys%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_plan is null or length(trim(p_plan)) not between 1 and 64 then
    raise exception 'invalid_plan';
  end if;
  if coalesce(p_price_paid, -1) < 0 then
    raise exception 'invalid_price';
  end if;

  -- Génération serveur : le navigateur ne choisit ni le hasard ni le format.
  v_key := 'BF-'
        || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 6)) || '-'
        || upper(substr(md5(gen_random_uuid()::text || random()::text), 1, 6)) || '-'
        || upper(substr(md5(gen_random_uuid()::text || random()::text), 1, 6));

  insert into public.license_keys (
    key, plan, plan_label, price_paid, is_lifetime, status
  ) values (
    v_key, trim(p_plan), coalesce(nullif(trim(p_plan_label), ''), trim(p_plan)),
    p_price_paid, coalesce(p_is_lifetime, false), 'available'
  )
  returning * into v_row;

  return v_row;
end;
$$;

comment on function public.admin_generate_license_key(text, text, numeric, boolean) is
  'Génère une clé disponible uniquement pour un admin authentifié.';

revoke all on function public.admin_generate_license_key(text, text, numeric, boolean) from anon, public;
grant execute on function public.admin_generate_license_key(text, text, numeric, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Révocation : l'admin ne peut révoquer qu'une clé existante. La révocation
-- d'une clé activée n'efface pas l'historique (activated_by / activated_at).
-- ---------------------------------------------------------------------------
create or replace function public.admin_revoke_license_key(p_key_id uuid)
returns public.license_keys
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.license_keys%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  update public.license_keys
     set status = 'revoked'
   where id = p_key_id
  returning * into v_row;

  if not found then
    raise exception 'license_not_found';
  end if;

  return v_row;
end;
$$;

comment on function public.admin_revoke_license_key(uuid) is
  'Révoque une clé uniquement pour un admin authentifié.';

revoke all on function public.admin_revoke_license_key(uuid) from anon, public;
grant execute on function public.admin_revoke_license_key(uuid) to authenticated;


-- ########## 22_tenant_hardening.sql ##########
-- =============================================================
-- 22_tenant_hardening.sql
-- Durcissement final des droits : grants minimaux, policies
-- owner-scoped, RPC admin avec preuve TOTP consommée atomiquement.
--
-- À appliquer APRÈS 21_admin_license_rpc.sql et APRÈS toute
-- réapplication de 00_schema_complete.sql / 01_app_compat.sql qui
-- réintroduisent des grants et policies permissifs. Idempotent.
--
-- NOTE : après toute réapplication de 00_schema_complete.sql ou
-- 01_app_compat.sql, réappliquer 20 → 21 → 22 puis, si la base ne les
-- contient pas encore, 23 à 28. 00_SETUP_ALL.sql concatène tout dans
-- cet ordre.
-- =============================================================

-- =============================================================
-- 0. Helpers owner-scoped
--
-- Les helpers sont security definer : ils peuvent être appelés par les
-- policies sans exposer les tables sous-jacentes au rôle appelant.
-- =============================================================

create or replace function public.can_access_store(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_store_id is not null
    and (
      public.is_admin()
      or exists (
        select 1
        from public.stores s
        where s.id = p_store_id
          and s.user_id = auth.uid()
      )
    );
$$;

revoke all on function public.can_access_store(uuid) from public, anon;
grant execute on function public.can_access_store(uuid) to authenticated, service_role;

-- public.orders n'a PAS de colonne user_id : l'ownership passe
-- exclusivement par la boutique (store_id -> stores.user_id).
create or replace function public.can_access_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_order_id is not null
    and (
      public.is_admin()
      or exists (
        select 1
        from public.orders o
        join public.stores s on s.id = o.store_id
        where o.id = p_order_id
          and s.user_id = auth.uid()
      )
    );
$$;

revoke all on function public.can_access_order(uuid) from public, anon;
grant execute on function public.can_access_order(uuid) to authenticated, service_role;

-- =============================================================
-- 1. Neutralisation des grants larges (anonyme)
--
-- 00/01 accordent `select on all tables ... to anon` et des droits
-- d'exécution publics. On repart de zéro pour anon, puis on restaure
-- UNIQUEMENT les lectures anonymes documentées + deux RPC publiques.
-- Les Edge Functions (storefront / place-order) utilisent service_role :
-- elles ne dépendent pas des grants anon ci-dessous.
-- =============================================================

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;

grant usage on schema public to anon;

-- is_admin() doit rester révoqué à anon : aucune policy publique ne peut
-- l'appeler (01 l'accordait à anon, on annule ici après son replay).
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Lectures publiques réellement utilisées par le navigateur :
--   src/App.tsx, MaintenancePage.tsx, featureFlags.ts, waitlist.ts -> site_settings
--   src/pages/Pricing.tsx / queries.ts                         -> packs (vue)
--   src/lib/conversion.ts                                      -> conversion_offers
--   src/components/PlanSelectModal.tsx                         -> coupons actifs
--   src/pages/CheckoutPage.tsx                                 -> stores / produits
--   src/lib/storefront.ts, src/lib/waitlist.ts                 -> RPC publiques
grant select on public.site_settings     to anon;
grant select on public.product_packs     to anon;
grant select on public.packs             to anon;  -- vue security_invoker
grant select on public.conversion_offers to anon;
grant select (id, name, currency, status) on public.stores to anon;
grant select (id, name, price, stock, store_id, status) on public.products to anon;
grant select (code, type, value, active) on public.coupons to anon;
grant execute on function public.get_public_storefront(text) to anon;
grant execute on function public.join_waitlist(text) to anon;

-- RLS complémentaire pour ces lectures anonymes (les policies
-- `to authenticated` seules laisseraient anon sans aucune policy).
drop policy if exists "Anyone can read active stores" on public.stores;
drop policy if exists "Public can read active checkout stores" on public.stores;
create policy "Public can read active checkout stores"
  on public.stores for select
  to anon
  using (status = 'active');

drop policy if exists "Anyone can read active products" on public.products;
drop policy if exists "Public can read active checkout products" on public.products;
create policy "Public can read active checkout products"
  on public.products for select
  to anon
  using (
    status = 'active'
    and exists (
      select 1
      from public.stores s
      where s.id = store_id
        and s.status = 'active'
    )
  );

-- =============================================================
-- 2. Profiles : colonnes minimales, jamais les secrets 2FA
--
-- 20 utilisait des grants par colonne ; 00/01 les écrasent avec
-- `grant all on all tables`. On réapplique ici la liste exacte.
-- =============================================================

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;

create policy "Users can read own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

revoke all on public.profiles from anon, authenticated;
grant select (
  id, email, name, role, license_key, license_active,
  referral_code, referred_by, referral_credits, trial_end,
  total_ai_credits_earned, created_at, updated_at
) on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant insert (id, email, name) on public.profiles to authenticated;

-- Écritures serveur uniquement (rejouées après 00/01).
revoke insert, update, delete on public.purchases   from anon, authenticated;
revoke insert, update, delete on public.subscriptions from anon, authenticated;
grant select on public.purchases    to authenticated;
grant select on public.subscriptions to authenticated;

-- État 2FA : service_role uniquement (aucun accès PostgREST navigateur).
revoke all on public.admin_2fa_state from anon, authenticated;
grant all on public.admin_2fa_state to service_role;

-- =============================================================
-- 3. Stores : lecture/écriture restreinte au propriétaire
-- =============================================================

drop policy if exists "Anyone can read stores" on public.stores;
drop policy if exists "Anyone can view stores" on public.stores;
drop policy if exists "Everyone can read stores" on public.stores;
drop policy if exists "Users can CRUD own stores" on public.stores;
drop policy if exists "Users can manage own stores" on public.stores;
drop policy if exists "Users can create own stores" on public.stores;
drop policy if exists "Users can read own stores" on public.stores;
drop policy if exists "Users can update own stores" on public.stores;
drop policy if exists "Users can delete own stores" on public.stores;
drop policy if exists "Admins can manage stores" on public.stores;
drop policy if exists "Tenant read own stores" on public.stores;
drop policy if exists "Tenant insert own stores" on public.stores;
drop policy if exists "Tenant update own stores" on public.stores;
drop policy if exists "Tenant delete own stores" on public.stores;

create policy "Tenant read own stores"
  on public.stores for select
  to authenticated
  using (public.is_admin() or user_id = auth.uid());

create policy "Tenant insert own stores"
  on public.stores for insert
  to authenticated
  with check (public.is_admin() or user_id = auth.uid());

create policy "Tenant update own stores"
  on public.stores for update
  to authenticated
  using (public.is_admin() or user_id = auth.uid())
  with check (public.is_admin() or user_id = auth.uid());

create policy "Tenant delete own stores"
  on public.stores for delete
  to authenticated
  using (public.is_admin() or user_id = auth.uid());

-- Le front utilise select('*') et supprime des boutiques : le grant
-- niveau table est conservé, la RLS porte l'isolation (voir §9).
grant select, insert, update, delete on public.stores to authenticated;

-- =============================================================
-- 4. Products : lecture/écriture restreinte au propriétaire de la boutique
-- =============================================================

drop policy if exists "Anyone can read products" on public.products;
drop policy if exists "Anyone can view products" on public.products;
drop policy if exists "Everyone can read products" on public.products;
drop policy if exists "Users can CRUD own products" on public.products;
drop policy if exists "Users can manage own products" on public.products;
drop policy if exists "Users can create own products" on public.products;
drop policy if exists "Users can read own products" on public.products;
drop policy if exists "Users can update own products" on public.products;
drop policy if exists "Users can delete own products" on public.products;
drop policy if exists "Admins can manage products" on public.products;
drop policy if exists "Tenant read own products" on public.products;
drop policy if exists "Tenant insert own products" on public.products;
drop policy if exists "Tenant update own products" on public.products;
drop policy if exists "Tenant delete own products" on public.products;

create policy "Tenant read own products"
  on public.products for select
  to authenticated
  using (public.can_access_store(store_id));

create policy "Tenant insert own products"
  on public.products for insert
  to authenticated
  with check (public.can_access_store(store_id));

create policy "Tenant update own products"
  on public.products for update
  to authenticated
  using (public.can_access_store(store_id))
  with check (public.can_access_store(store_id));

create policy "Tenant delete own products"
  on public.products for delete
  to authenticated
  using (public.can_access_store(store_id));

grant select, insert, update, delete on public.products to authenticated;

-- =============================================================
-- 5. Orders / order_items : lecture et traitement par le tenant
--
-- Aucune création/suppression côté navigateur : `place-order` écrit
-- avec service_role. On conserve exactement les droits de la
-- migration 20 (select + update sur status/notes seulement).
-- =============================================================

drop policy if exists "Store owners can manage orders" on public.orders;
drop policy if exists "Anyone can create orders" on public.orders;
drop policy if exists "Anyone can read orders" on public.orders;
drop policy if exists "Anyone can update pending orders" on public.orders;
drop policy if exists "Users can manage own orders" on public.orders;
drop policy if exists "Users can read own orders" on public.orders;
drop policy if exists "Users can update own orders" on public.orders;
drop policy if exists "Merchants can read own store orders" on public.orders;
drop policy if exists "Merchants can update own store orders" on public.orders;
drop policy if exists "Admins can manage orders" on public.orders;
drop policy if exists "Tenant read own orders" on public.orders;
drop policy if exists "Tenant insert own orders" on public.orders;
drop policy if exists "Tenant update own orders" on public.orders;
drop policy if exists "Tenant delete own orders" on public.orders;

create policy "Tenant read own orders"
  on public.orders for select
  to authenticated
  using (public.can_access_order(id));

create policy "Tenant update own orders"
  on public.orders for update
  to authenticated
  using (public.can_access_order(id))
  with check (public.can_access_order(id));

revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;
grant update (status, notes) on public.orders to authenticated;

drop policy if exists "Store owners can manage order items" on public.order_items;
drop policy if exists "Merchants can read own store order items" on public.order_items;
drop policy if exists "Users can read own order items" on public.order_items;
drop policy if exists "Anyone can read order items" on public.order_items;
drop policy if exists "Admins can manage order items" on public.order_items;
drop policy if exists "Tenant read own order items" on public.order_items;
drop policy if exists "Tenant insert own order items" on public.order_items;
drop policy if exists "Tenant update own order items" on public.order_items;
drop policy if exists "Tenant delete own order items" on public.order_items;

create policy "Tenant read own order items"
  on public.order_items for select
  to authenticated
  using (public.can_access_order(order_id));

revoke all on public.order_items from anon, authenticated;
grant select on public.order_items to authenticated;

-- =============================================================
-- 6. Coupons : aucune mise à jour anonyme, écritures admin
--
-- public.coupons n'a PAS de colonne store_id : aucune ownership
-- marchande ne peut être inventée ici. Lecture publique des coupons
-- actifs (sans appeler is_admin(), révoqué à anon) et écritures
-- réservées aux admins authentifiés.
-- =============================================================

drop policy if exists "Anyone can read active coupons" on public.coupons;
drop policy if exists "Anyone can increment coupon usage" on public.coupons;
drop policy if exists "Admins can insert coupons" on public.coupons;
drop policy if exists "Admins can update coupons" on public.coupons;
drop policy if exists "Admins can delete coupons" on public.coupons;
drop policy if exists "Users can read own coupons" on public.coupons;
drop policy if exists "Users can manage own coupons" on public.coupons;
drop policy if exists "Tenant read own coupons" on public.coupons;
drop policy if exists "Tenant insert own coupons" on public.coupons;
drop policy if exists "Tenant update own coupons" on public.coupons;
drop policy if exists "Tenant delete own coupons" on public.coupons;

create policy "Public can read active coupons"
  on public.coupons for select
  to anon
  using (active);

create policy "Authenticated can read active coupons"
  on public.coupons for select
  to authenticated
  using (active or public.is_admin());

create policy "Admins can insert coupons"
  on public.coupons for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can update coupons"
  on public.coupons for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete coupons"
  on public.coupons for delete
  to authenticated
  using (public.is_admin());

grant select, insert, update, delete on public.coupons to authenticated;

-- Formulaire de contact public (src/pages/Contact.tsx) : insertion anonyme
-- conservée, sans donner de lecture ni d'écriture sur les autres colonnes.
drop policy if exists "Anyone can create tickets" on public.tickets;
create policy "Anyone can create tickets"
  on public.tickets for insert
  to anon, authenticated
  with check (true);

grant insert (subject, message, customer_name, customer_email, status, priority)
  on public.tickets to anon;

-- Avis approuvés : lecture publique sans appeler is_admin() (révoqué à anon).
drop policy if exists "Anyone can read approved reviews" on public.reviews;
drop policy if exists "Public can read approved reviews" on public.reviews;
drop policy if exists "Authenticated can read approved reviews" on public.reviews;

create policy "Public can read approved reviews"
  on public.reviews for select
  to anon
  using (status = 'approved');

create policy "Authenticated can read approved reviews"
  on public.reviews for select
  to authenticated
  using (status = 'approved' or public.is_admin());

grant select on public.reviews to anon;

-- =============================================================
-- 7. Team members / invites / referrals / activity : owner-scoped
-- =============================================================

drop policy if exists "Authenticated can manage team members" on public.team_members;
drop policy if exists "Users can manage team members" on public.team_members;
drop policy if exists "Users can read team members" on public.team_members;
drop policy if exists "Tenant read own team members" on public.team_members;
drop policy if exists "Tenant insert own team members" on public.team_members;
drop policy if exists "Tenant update own team members" on public.team_members;
drop policy if exists "Tenant delete own team members" on public.team_members;

create policy "Tenant read own team members"
  on public.team_members for select
  to authenticated
  using (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Tenant insert own team members"
  on public.team_members for insert
  to authenticated
  with check (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Tenant update own team members"
  on public.team_members for update
  to authenticated
  using (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  )
  with check (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Tenant delete own team members"
  on public.team_members for delete
  to authenticated
  using (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

grant select, insert, update, delete on public.team_members to authenticated;

-- team_invites.invited_by est un text : le cast UUID est protégé par
-- un CASE (évaluation garantie de la branche seulement si le regex
-- correspond) puis on retombe sur l'email pour les valeurs historiques.
create or replace function public.can_access_team_invite(p_invited_by text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_admin()
    or case
         when p_invited_by ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
           then p_invited_by::uuid = auth.uid()
         else false
       end
    or exists (
      select 1
      from public.profiles pr
      where pr.id = auth.uid()
        and lower(pr.email) = lower(p_invited_by)
    );
$$;

revoke all on function public.can_access_team_invite(text) from public, anon;
grant execute on function public.can_access_team_invite(text) to authenticated, service_role;

drop policy if exists "Authenticated can manage team invites" on public.team_invites;
drop policy if exists "Users can manage team invites" on public.team_invites;
drop policy if exists "Users can read team invites" on public.team_invites;
drop policy if exists "Tenant read own team invites" on public.team_invites;
drop policy if exists "Tenant insert own team invites" on public.team_invites;
drop policy if exists "Tenant update own team invites" on public.team_invites;
drop policy if exists "Tenant delete own team invites" on public.team_invites;

create policy "Tenant read own team invites"
  on public.team_invites for select
  to authenticated
  using (public.can_access_team_invite(invited_by));

create policy "Tenant insert own team invites"
  on public.team_invites for insert
  to authenticated
  with check (public.can_access_team_invite(invited_by));

create policy "Tenant update own team invites"
  on public.team_invites for update
  to authenticated
  using (public.can_access_team_invite(invited_by))
  with check (public.can_access_team_invite(invited_by));

create policy "Tenant delete own team invites"
  on public.team_invites for delete
  to authenticated
  using (public.can_access_team_invite(invited_by));

grant select, insert, update, delete on public.team_invites to authenticated;

drop policy if exists "Users can manage own referrals" on public.referrals;
drop policy if exists "Users can read own referrals" on public.referrals;
drop policy if exists "Admins can manage referrals" on public.referrals;
drop policy if exists "Tenant read own referrals" on public.referrals;
-- Les champs `status`, `reward_credited`, `reward_amount` et `converted_at`
-- sont financiers : aucun client navigateur ne peut les écrire. Les seules
-- écritures passent par le serveur (service_role) ou une RPC dédiée.
drop policy if exists "Tenant insert own referrals" on public.referrals;
drop policy if exists "Tenant update own referrals" on public.referrals;
drop policy if exists "Tenant delete own referrals" on public.referrals;

create policy "Tenant read own referrals"
  on public.referrals for select
  to authenticated
  using (public.is_admin() or referrer_id = auth.uid());

revoke all on public.referrals from anon, authenticated;
grant select on public.referrals to authenticated;

-- Admin.tsx : lecture des logs par email + suppression réservée aux admins.
drop policy if exists "Users can read own activity" on public.activity_logs;
drop policy if exists "Tenant read own activity" on public.activity_logs;
drop policy if exists "Admins can delete activity logs" on public.activity_logs;

create policy "Tenant read own activity"
  on public.activity_logs for select
  to authenticated
  using (
    public.is_admin()
    or lower(user_email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Admins can delete activity logs"
  on public.activity_logs for delete
  to authenticated
  using (public.is_admin());

grant select, delete on public.activity_logs to authenticated;

-- webhook_logs : aucune relation owner sûre ; la policy 01 reste
-- "Admins can manage webhook logs" (is_admin). Limite documentée.

-- =============================================================
-- 8. license_keys : lecture seule pour authenticated
-- =============================================================

drop policy if exists "Anyone can read available license keys" on public.license_keys;
drop policy if exists "Anyone can activate a license key" on public.license_keys;
drop policy if exists "Authenticated can create license keys" on public.license_keys;
drop policy if exists "Admin can manage license keys" on public.license_keys;
drop policy if exists "Admins can insert license keys" on public.license_keys;
drop policy if exists "Admins can update license keys" on public.license_keys;
drop policy if exists "Admins can delete license keys" on public.license_keys;
drop policy if exists "Users can read own license key" on public.license_keys;

create policy "Users can read own license key"
  on public.license_keys for select
  to authenticated
  -- activated_by est text : cast explicite (auth.uid() est uuid).
  using (public.is_admin() or activated_by = auth.uid()::text);

revoke all on public.license_keys from anon, authenticated;
grant select on public.license_keys to authenticated;

-- =============================================================
-- 9. Colonnes sensibles
--
-- PostgreSQL ignore un REVOKE de colonne dès qu'un GRANT SELECT au
-- niveau table existe, et un grant uniquement par colonne casserait
-- les select('*') du front. On retire donc l'accès anonyme (§1) et
-- on documente la limite résiduelle pour authenticated :
-- stores.password et products.cost_price restent lisibles par les
-- utilisateurs autorisés sur la table. La protection réelle de ces
-- valeurs doit être faite côté Edge Functions / RPC, hors navigateur.
-- =============================================================

revoke select (password) on public.stores   from anon;
revoke select (cost_price) on public.products from anon;

-- =============================================================
-- 10. RPC admin : preuve 2FA récente + consommation atomique
--
-- Un seul mécanisme TOTP : public.admin_2fa_state et
-- public.has_recent_admin_proof() (migration 20). Aucun nouveau
-- secret, aucune nouvelle table. `verify-email` ne délivre jamais
-- de preuve backend.
-- =============================================================

create or replace function public.consume_admin_proof()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  -- Une seule instruction : l'UPDATE pose un verrou sur la ligne et réévalue
  -- son prédicat après l'attente d'une transaction concurrente. La preuve ne
  -- peut donc être consommée que par un seul appel, même sous concurrence.
  -- La première transaction qui réussit met `admin_verified_at` à null ; la
  -- seconde ne trouve plus de ligne correspondante et échoue.
  update public.admin_2fa_state
     set admin_verified_at = null
   where user_id = auth.uid()
     and coalesce(totp_enabled, false) = true
     and totp_secret is not null
     and admin_verified_at is not null
     and admin_verified_at > now() - interval '15 minutes';
  if not found then
    raise exception 'admin_2fa_required' using errcode = '42501';
  end if;
end;
$$;

comment on function public.consume_admin_proof() is
  'Vérifie puis consomme atomiquement la preuve TOTP de l''admin courant.';

revoke all on function public.consume_admin_proof() from public, anon;
grant execute on function public.consume_admin_proof() to authenticated, service_role;

-- 10.1 admin_set_user_role(uuid, text)
-- Contrat identique à la migration 20 (rôles + garde-fous), avec
-- consommation de la preuve au lieu d'une simple lecture.
create or replace function public.admin_set_user_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform public.consume_admin_proof();

  if p_role not in ('user', 'admin', 'free', 'starter', 'pro', 'enterprise') then
    raise exception 'invalid_role';
  end if;
  if p_user_id = auth.uid() and p_role <> 'admin' then
    raise exception 'cannot_downgrade_self';
  end if;

  update public.profiles set role = p_role where id = p_user_id;
  if not found then
    raise exception 'user_not_found';
  end if;
end;
$$;

revoke all on function public.admin_set_user_role(uuid, text) from public, anon;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated, service_role;

-- 10.2 admin_generate_license_key(text, text, numeric, boolean)
-- Signature ET type de retour de la migration 21 préservés (row),
-- avec ses validations sémantiques + consommation de la preuve.
create or replace function public.admin_generate_license_key(
  p_plan text,
  p_plan_label text,
  p_price_paid numeric,
  p_is_lifetime boolean
)
returns public.license_keys
language plpgsql
security definer
set search_path = public
as $$
declare
  v_key text;
  v_row public.license_keys%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform public.consume_admin_proof();

  if p_plan is null or length(trim(p_plan)) not between 1 and 64 then
    raise exception 'invalid_plan';
  end if;
  if coalesce(p_price_paid, -1) < 0 then
    raise exception 'invalid_price';
  end if;

  v_key := 'BF-'
        || upper(substr(md5(gen_random_uuid()::text || clock_timestamp()::text), 1, 6)) || '-'
        || upper(substr(md5(gen_random_uuid()::text || random()::text), 1, 6)) || '-'
        || upper(substr(md5(gen_random_uuid()::text || random()::text), 1, 6));

  insert into public.license_keys (
    key, plan, plan_label, price_paid, is_lifetime, status
  ) values (
    v_key, trim(p_plan), coalesce(nullif(trim(p_plan_label), ''), trim(p_plan)),
    p_price_paid, coalesce(p_is_lifetime, false), 'available'
  )
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.admin_generate_license_key(text, text, numeric, boolean) from public, anon;
grant execute on function public.admin_generate_license_key(text, text, numeric, boolean) to authenticated, service_role;

-- 10.3 admin_revoke_license_key(uuid)
-- Mêmes signature/retour que 21, avec license_not_found et preuve.
create or replace function public.admin_revoke_license_key(p_key_id uuid)
returns public.license_keys
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.license_keys%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform public.consume_admin_proof();

  update public.license_keys
     set status = 'revoked'
   where id = p_key_id
  returning * into v_row;

  if not found then
    raise exception 'license_not_found';
  end if;

  return v_row;
end;
$$;

revoke all on function public.admin_revoke_license_key(uuid) from public, anon;
grant execute on function public.admin_revoke_license_key(uuid) to authenticated, service_role;

-- =============================================================
-- 11. Rafraîchissement du cache PostgREST
-- =============================================================

notify pgrst, 'reload schema';


-- ########## 23_ressel_admin_settings.sql ##########
-- Réglage commun au module et journal des modifications confirmées.
-- Idempotent : peut être rejoué sans erreur (IF NOT EXISTS / ON CONFLICT /
-- DROP POLICY IF EXISTS / CREATE OR REPLACE).
-- À appliquer APRÈS 22_tenant_hardening.sql (dépend de public.is_admin()
-- et public.consume_admin_proof()). La migration 24 (dédoublonnage des
-- imports bancaires) est indépendante et peut être appliquée ensuite.

create table if not exists public.ressel_admin_settings (
  id smallint primary key check (id = 1),
  maintenance_enabled boolean not null default false
);

insert into public.ressel_admin_settings (id) values (1)
  on conflict (id) do nothing;

create table if not exists public.ressel_admin_audit (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid not null,
  actor_name text not null,
  maintenance_enabled boolean not null,
  created_at timestamptz not null default now()
);

alter table public.ressel_admin_settings enable row level security;
alter table public.ressel_admin_audit enable row level security;
revoke all on public.ressel_admin_settings, public.ressel_admin_audit from public, anon, authenticated;
grant select on public.ressel_admin_settings, public.ressel_admin_audit to authenticated;

drop policy if exists "Ressel members read maintenance" on public.ressel_admin_settings;
create policy "Ressel members read maintenance" on public.ressel_admin_settings
  for select to authenticated
  using (exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'ressel')
  ));

drop policy if exists "Administrators read Ressel audit" on public.ressel_admin_audit;
create policy "Administrators read Ressel audit" on public.ressel_admin_audit
  for select to authenticated using ((select public.is_admin()));

create or replace function public.admin_set_ressel_maintenance(
  p_expected boolean,
  p_enabled boolean
) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(public.is_admin(), false) then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if p_expected is null or p_enabled is null or p_expected = p_enabled then
    raise exception 'invalid_maintenance_status' using errcode = '22023';
  end if;

  perform public.consume_admin_proof();
  update public.ressel_admin_settings set maintenance_enabled = p_enabled
    where id = 1 and maintenance_enabled = p_expected;
  if not found then
    raise exception 'maintenance_status_changed' using errcode = '40001';
  end if;

  insert into public.ressel_admin_audit (actor_id, actor_name, maintenance_enabled)
    select id, coalesce(nullif(name, ''), 'Administrateur'), p_enabled
    from public.profiles where id = auth.uid();
  return p_enabled;
end;
$$;

revoke all on function public.admin_set_ressel_maintenance(boolean, boolean) from public, anon;
grant execute on function public.admin_set_ressel_maintenance(boolean, boolean) to authenticated;

-- L'admin peut suivre les inscriptions. Le formulaire public garde sa RPC d'écriture.
grant select (id, email, created_at) on public.waitlist_entries to authenticated;
drop policy if exists "Administrators read waitlist entries" on public.waitlist_entries;
create policy "Administrators read waitlist entries" on public.waitlist_entries
  for select to authenticated using ((select public.is_admin()));

notify pgrst, 'reload schema';


-- ########## 24_bank_import_fingerprints.sql ##########
-- Dédoublonnage des imports manuels de relevés, par propriétaire.
ALTER TABLE public.ressel_bank_transactions
  ADD COLUMN IF NOT EXISTS import_fingerprint text;

CREATE UNIQUE INDEX IF NOT EXISTS ressel_bank_transactions_user_fingerprint_uidx
  ON public.ressel_bank_transactions (user_id, import_fingerprint)
  WHERE import_fingerprint IS NOT NULL;


-- ########## 25_scraped_products_authenticated_read.sql ##########
-- La recherche Ressel utilise un JWT. L'ancienne policy anon ne s'applique
-- pas à authenticated, et la migration 22 a retiré le grant anon global.
alter table public.scraped_products enable row level security;

drop policy if exists "Allow anon read" on public.scraped_products;
drop policy if exists "Allow anon read scraped_products" on public.scraped_products;
drop policy if exists "Authenticated read scraped_products" on public.scraped_products;

revoke all on public.scraped_products from anon, authenticated;
grant select (
  id, brand, model, category, price, currency, best_offer, source_channel,
  source_message_id, source_url, scraped_at, condition, description, raw_text,
  images, tags, authenticity, size, location
) on public.scraped_products to authenticated;

create policy "Authenticated read scraped_products"
  on public.scraped_products for select to authenticated using (true);


-- ########## 26_newsletter.sql ##########
-- Marketing requires a separate, verified opt-in. Existing waitlist entries
-- are deliberately not imported into this table.
create table if not exists public.newsletter_subscribers (
  email text primary key,
  status text not null check (status in ('pending', 'confirmed', 'unsubscribed')),
  confirmation_hash text,
  confirmation_expires_at timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid(),
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  unsubscribed_at timestamptz
);

create table if not exists public.newsletter_campaigns (
  id uuid primary key default gen_random_uuid(),
  subject text not null check (char_length(subject) between 1 and 150),
  body text not null check (char_length(body) between 1 and 10000),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.newsletter_deliveries (
  campaign_id uuid not null references public.newsletter_campaigns(id),
  email text not null,
  status text not null check (status in ('queued', 'sending', 'sent', 'failed', 'skipped')),
  attempted_at timestamptz not null default now(),
  primary key (campaign_id, email)
);

alter table public.newsletter_subscribers enable row level security;
alter table public.newsletter_campaigns enable row level security;
alter table public.newsletter_deliveries enable row level security;

revoke all on public.newsletter_subscribers from public, anon, authenticated;
revoke all on public.newsletter_campaigns from public, anon, authenticated;
revoke all on public.newsletter_deliveries from public, anon, authenticated;
-- Access is service_role only, inside authenticated/admin-checked Edge Functions.
grant select, insert, update, delete on public.newsletter_subscribers to service_role;
grant select, insert, update, delete on public.newsletter_campaigns to service_role;
grant select, insert, update, delete on public.newsletter_deliveries to service_role;

-- Atomic claim prevents two admin requests from sending the same campaign
-- to the same subscriber at the same time. Resend also gets a stable key.
create or replace function public.create_newsletter_campaign(
  p_subject text, p_body text, p_created_by uuid
)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if nullif(btrim(p_subject), '') is null or char_length(p_subject) > 150
     or nullif(btrim(p_body), '') is null or char_length(p_body) > 10000 then
    raise exception 'invalid_campaign';
  end if;
  insert into public.newsletter_campaigns (subject, body, created_by)
  values (p_subject, p_body, p_created_by) returning id into v_id;
  insert into public.newsletter_deliveries (campaign_id, email, status)
  select v_id, email, 'queued' from public.newsletter_subscribers
  where status = 'confirmed';
  return v_id;
end;
$$;
revoke all on function public.create_newsletter_campaign(text, text, uuid) from public, anon, authenticated;
grant execute on function public.create_newsletter_campaign(text, text, uuid) to service_role;

create or replace function public.claim_newsletter_delivery(p_campaign_id uuid, p_email text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_claimed boolean;
begin
  update public.newsletter_deliveries
     set status = 'sending', attempted_at = now()
   where campaign_id = p_campaign_id and email = p_email
     and (status in ('queued', 'failed')
          or (status = 'sending' and attempted_at < now() - interval '5 minutes'))
  returning true into v_claimed;
  return coalesce(v_claimed, false);
end;
$$;
revoke all on function public.claim_newsletter_delivery(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_newsletter_delivery(uuid, text) to service_role;


-- ########## 27_payment_receipt_delivery.sql ##########
-- A Stripe webhook can be retried after the payment was recorded but before
-- its receipt was accepted by Resend. Keep receipt state by payment reference,
-- independently of the webhook event id.
create table if not exists public.payment_receipt_deliveries (
  payment_reference text primary key,
  status text not null check (status in ('sending', 'failed', 'sent', 'needs_review')),
  first_attempt_at timestamptz not null default now(),
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts integer not null default 1 check (attempts > 0)
);

alter table public.payment_receipt_deliveries enable row level security;
revoke all on public.payment_receipt_deliveries from public, anon, authenticated;
grant select, insert, update on public.payment_receipt_deliveries to service_role;

-- Historical paid references may already have received an email before this
-- ledger existed. Do not send them again on an old Stripe event replay.
insert into public.payment_receipt_deliveries (payment_reference, status)
select payment_reference, 'needs_review' from (
  select stripe_payment_id as payment_reference from public.orders
    where payment_status = 'paid' and stripe_payment_id is not null
  union
  select payment_intent_id from public.early_access_purchases
    where payment_intent_id is not null
  union
  select payment_intent_id from public.license_keys
    where payment_intent_id is not null
) historical
on conflict (payment_reference) do nothing;

-- Resend deduplicates an idempotency key for 24 hours. An unresolved send
-- older than that is left for manual review to avoid a possible duplicate.
create or replace function public.claim_payment_receipt(p_reference text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_state text;
begin
  if p_reference is null or length(p_reference) not between 4 and 255 then
    raise exception 'invalid_payment_reference';
  end if;

  insert into public.payment_receipt_deliveries (payment_reference, status)
  values (p_reference, 'sending')
  on conflict (payment_reference) do update
    set status = 'sending', claimed_at = now(), attempts = payment_receipt_deliveries.attempts + 1
    where payment_receipt_deliveries.sent_at is null
      and payment_receipt_deliveries.status in ('failed', 'sending')
      and payment_receipt_deliveries.first_attempt_at > now() - interval '24 hours'
      and (payment_receipt_deliveries.status = 'failed'
        or payment_receipt_deliveries.claimed_at < now() - interval '5 minutes')
  returning 'claimed' into v_state;
  if found then return v_state; end if;

  update public.payment_receipt_deliveries
     set status = 'needs_review'
   where payment_reference = p_reference and sent_at is null
     and first_attempt_at <= now() - interval '24 hours'
     and status <> 'needs_review';

  select case status
    when 'sent' then 'sent'
    when 'needs_review' then 'needs_review'
    else 'busy'
  end into v_state
  from public.payment_receipt_deliveries
  where payment_reference = p_reference;
  return coalesce(v_state, 'busy');
end;
$$;

create or replace function public.finish_payment_receipt(p_reference text, p_accepted boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_updated boolean;
begin
  update public.payment_receipt_deliveries
     set status = case when p_accepted then 'sent' else 'failed' end,
         sent_at = case when p_accepted then now() else null end
   where payment_reference = p_reference and status = 'sending' and sent_at is null
  returning true into v_updated;
  return coalesce(v_updated, false);
end;
$$;

revoke all on function public.claim_payment_receipt(text) from public, anon, authenticated;
revoke all on function public.finish_payment_receipt(text, boolean) from public, anon, authenticated;
grant execute on function public.claim_payment_receipt(text) to service_role;
grant execute on function public.finish_payment_receipt(text, boolean) to service_role;


-- ########## 28_waitlist_email_confirmation.sql ##########
-- Existing addresses remain unverified until their owner clicks a new link.
alter table public.waitlist_entries
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmation_hash text,
  add column if not exists confirmation_expires_at timestamptz,
  add column if not exists confirmation_requested_at timestamptz;

create unique index if not exists waitlist_confirmation_hash_unique
  on public.waitlist_entries (confirmation_hash)
  where confirmation_hash is not null;

-- The admin can count and export confirmed addresses under the existing
-- is_admin() SELECT policy. Tokens remain inaccessible to authenticated users.
grant select (confirmed_at) on public.waitlist_entries to authenticated;


-- ########## 29_newsletter_delivery_retry_window.sql ##########
-- A provider acknowledgement can be lost after the message was accepted.
-- Keep retries within the provider's 24-hour idempotency window; older
-- unresolved deliveries require manual review instead of another send.
alter table public.newsletter_deliveries
  add column if not exists first_attempt_at timestamptz;

alter table public.newsletter_deliveries
  drop constraint if exists newsletter_deliveries_status_check;
alter table public.newsletter_deliveries
  add constraint newsletter_deliveries_status_check
  check (status in ('queued', 'sending', 'sent', 'failed', 'skipped', 'needs_review'));

-- The first attempt of historical unresolved deliveries is unknown.
update public.newsletter_deliveries
   set status = 'needs_review'
 where status in ('sending', 'failed') and first_attempt_at is null;

create or replace function public.claim_newsletter_delivery(p_campaign_id uuid, p_email text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_claimed boolean;
begin
  update public.newsletter_deliveries
     set status = 'needs_review'
   where campaign_id = p_campaign_id and email = p_email
     and status in ('failed', 'sending')
     and first_attempt_at <= now() - interval '24 hours';

  update public.newsletter_deliveries
     set status = 'sending', attempted_at = now(),
         first_attempt_at = coalesce(first_attempt_at, now())
   where campaign_id = p_campaign_id and email = p_email
     and (status = 'queued'
       or (status = 'failed' and first_attempt_at > now() - interval '24 hours')
       or (status = 'sending' and first_attempt_at > now() - interval '24 hours'
           and attempted_at < now() - interval '5 minutes'))
  returning true into v_claimed;
  return coalesce(v_claimed, false);
end;
$$;

revoke all on function public.claim_newsletter_delivery(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_newsletter_delivery(uuid, text) to service_role;


-- ########## 30_store_catalog_stock_ops.sql ##########
-- =============================================================
-- 30_store_catalog_stock_ops.sql
-- Section 6 (local, NON APPLIQUÉE sans confirmation) :
-- - écritures catalogue côté serveur (création / modification /
--   archivage) sans suppression dure ;
-- - import CSV idempotent + déduplication ;
-- - transition de statut commande propriétaire + réapprovisionnement
--   idempotent quand une commande PAYÉE est annulée/remboursée.
--
-- Idempotent. À appliquer après 22_tenant_hardening.sql.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.store_catalog_import_writes (
  idempotency_key TEXT PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_catalog_import_writes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.store_catalog_import_writes FROM public, anon, authenticated;

-- Journal idempotent de réapprovisionnement (annulation/remboursement payé).
CREATE TABLE IF NOT EXISTS public.store_order_stock_releases (
  order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_order_stock_releases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.store_order_stock_releases FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.restock_store_order(p_order_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%rowtype;
  v_reason TEXT := btrim(coalesce(p_reason, ''));
  v_item JSONB;
  v_pid UUID;
  v_qty INTEGER;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_restocked JSONB := '[]'::jsonb;
BEGIN
  IF p_order_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_found');
  END IF;
  IF v_reason = '' THEN v_reason := 'restock'; END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_found');
  END IF;

  -- Déjà réapprovisionné : idempotent.
  IF EXISTS (SELECT 1 FROM public.store_order_stock_releases r WHERE r.order_id = p_order_id) THEN
    RETURN jsonb_build_object('ok', true, 'reused', true, 'order_id', p_order_id);
  END IF;

  -- On ne réapprovisionne que les commandes payées (annulation/remboursement après paiement).
  IF coalesce(v_order.payment_status, 'pending') <> 'paid' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_paid');
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb))
  LOOP
    BEGIN v_pid := (v_item->>'product_id')::uuid; EXCEPTION WHEN others THEN v_pid := NULL; END;
    BEGIN v_qty := GREATEST(coalesce((v_item->>'quantity')::integer, 0), 0); EXCEPTION WHEN others THEN v_qty := 0; END;
    IF v_pid IS NULL OR v_qty <= 0 THEN CONTINUE; END IF;
    IF v_pid::text = ANY(v_seen) THEN CONTINUE; END IF;
    v_seen := array_append(v_seen, v_pid::text);

    UPDATE public.products
    SET stock = coalesce(stock, 0) + v_qty,
        updated_at = now()
    WHERE id = v_pid AND store_id = v_order.store_id;

    IF FOUND THEN
      v_restocked := v_restocked || jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', v_qty));
    END IF;
  END LOOP;

  INSERT INTO public.store_order_stock_releases (order_id, store_id, reason, items)
  VALUES (p_order_id, v_order.store_id, v_reason, v_restocked)
  ON CONFLICT (order_id) DO NOTHING;

  -- Conflit concurrent = quelqu'un a déjà réapprovisionné.
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'reused', true, 'order_id', p_order_id);
  END IF;

  RETURN jsonb_build_object('ok', true, 'reused', false, 'order_id', p_order_id, 'items', v_restocked);
END;
$$;

-- Résolution par référence paiement Stripe (webhook remboursement).
CREATE OR REPLACE FUNCTION public.restock_store_order_by_payment(p_payment_id TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id UUID;
  v_reason TEXT := btrim(coalesce(p_reason, 'refund'));
BEGIN
  IF btrim(coalesce(p_payment_id, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'missing_payment_id');
  END IF;

  SELECT id INTO v_order_id
  FROM public.orders
  WHERE stripe_payment_id = p_payment_id
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_order_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_found');
  END IF;

  RETURN public.restock_store_order(v_order_id, v_reason);
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_store_order(p_order_id UUID, p_status TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_order public.orders%rowtype;
  v_status TEXT := lower(btrim(coalesce(p_status, '')));
  v_allowed CONSTANT TEXT[] := ARRAY['pending','confirmed','shipped','delivered','cancelled','refunded'];
  v_restock JSONB := NULL;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF NOT (v_status = ANY(v_allowed)) THEN RAISE EXCEPTION 'invalid_status'; END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF NOT public.can_access_store(v_order.store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;

  -- Transition no-op.
  IF coalesce(v_order.status, '') = v_status THEN
    RETURN jsonb_build_object('ok', true, 'reused', true, 'order', to_jsonb(v_order), 'restock', NULL);
  END IF;

  -- Ne pas masquer un remboursement réel : "refunded" seulement si le paiement est déjà refunded.
  IF v_status = 'refunded' AND coalesce(v_order.payment_status, '') <> 'refunded' THEN
    RAISE EXCEPTION 'refund_not_confirmed';
  END IF;

  -- Commande payée annulée/remboursée => réapprovisionnement idempotent.
  IF coalesce(v_order.payment_status, '') = 'paid' AND v_status IN ('cancelled', 'refunded') THEN
    v_restock := public.restock_store_order(p_order_id, 'status:' || v_status);
  END IF;

  UPDATE public.orders
  SET status = v_status,
      updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object('ok', true, 'reused', false, 'order', to_jsonb(v_order), 'restock', v_restock);
END;
$$;

-- Création / modification produit (sans écriture directe navigateur).
CREATE OR REPLACE FUNCTION public.upsert_store_product(
  p_store_id UUID,
  p_product_id UUID,
  p_product JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_existing public.products%rowtype;
  v_name TEXT := btrim(coalesce(p_product->>'name', ''));
  v_status TEXT := lower(btrim(coalesce(p_product->>'status', 'draft')));
  v_price NUMERIC;
  v_stock INTEGER;
  v_cost NUMERIC;
  v_compare NUMERIC;
  v_low INTEGER;
  v_weight NUMERIC;
  v_sku TEXT;
  v_saved public.products%rowtype;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF p_store_id IS NULL THEN RAISE EXCEPTION 'invalid_catalog'; END IF;
  IF NOT public.can_access_store(p_store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;
  IF v_name = '' OR length(v_name) > 160 THEN RAISE EXCEPTION 'invalid_catalog'; END IF;
  IF v_status NOT IN ('draft', 'active', 'archived') THEN RAISE EXCEPTION 'invalid_catalog'; END IF;

  BEGIN
    v_price := coalesce((p_product->>'price')::numeric, 0);
    v_stock := coalesce((p_product->>'stock')::integer, 0);
    v_cost := NULLIF(btrim(coalesce(p_product->>'cost_price', '')), '')::numeric;
    v_compare := NULLIF(btrim(coalesce(p_product->>'compare_at_price', '')), '')::numeric;
    v_low := NULLIF(btrim(coalesce(p_product->>'low_stock_threshold', '')), '')::integer;
    v_weight := NULLIF(btrim(coalesce(p_product->>'weight', '')), '')::numeric;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'invalid_catalog';
  END;

  IF v_price < 0 OR v_stock < 0 OR coalesce(v_cost, 0) < 0 OR coalesce(v_compare, 0) < 0 OR coalesce(v_low, 0) < 0 OR coalesce(v_weight, 0) < 0 THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  v_sku := btrim(coalesce(p_product->>'sku', ''));

  IF p_product_id IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.products WHERE id = p_product_id FOR UPDATE;
    IF NOT FOUND OR v_existing.store_id <> p_store_id THEN RAISE EXCEPTION 'product_not_found'; END IF;
    IF NOT public.can_access_store(v_existing.store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;

    UPDATE public.products SET
      name = v_name,
      description = coalesce(p_product->>'description', ''),
      price = v_price,
      compare_at_price = v_compare,
      cost_price = v_cost,
      category = coalesce(nullif(btrim(coalesce(p_product->>'category', '')), ''), 'General'),
      image_url = nullif(btrim(coalesce(p_product->>'image_url', '')), ''),
      stock = v_stock,
      low_stock_threshold = v_low,
      sku = CASE WHEN v_sku = '' THEN coalesce(v_existing.sku, '') ELSE v_sku END,
      status = v_status,
      is_physical = coalesce((p_product->>'is_physical')::boolean, v_existing.is_physical, true),
      weight = v_weight,
      updated_at = now()
    WHERE id = p_product_id
    RETURNING * INTO v_saved;
  ELSE
    IF v_sku = '' THEN
      v_sku := substring(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g') from 1 for 24)
        || '-' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
    END IF;

    INSERT INTO public.products (
      store_id, name, description, price, compare_at_price, cost_price,
      category, image_url, stock, low_stock_threshold, sku, status,
      ai_generated, is_physical, weight, tags
    ) VALUES (
      p_store_id,
      v_name,
      coalesce(p_product->>'description', ''),
      v_price,
      v_compare,
      v_cost,
      coalesce(nullif(btrim(coalesce(p_product->>'category', '')), ''), 'General'),
      nullif(btrim(coalesce(p_product->>'image_url', '')), ''),
      v_stock,
      v_low,
      v_sku,
      v_status,
      false,
      coalesce((p_product->>'is_physical')::boolean, true),
      v_weight,
      '{}'::text[]
    ) RETURNING * INTO v_saved;
  END IF;

  RETURN jsonb_build_object('ok', true, 'product', to_jsonb(v_saved));
END;
$$;

-- Archivage (pas de suppression dure).
CREATE OR REPLACE FUNCTION public.archive_store_product(p_product_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_saved public.products%rowtype;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  UPDATE public.products p
  SET status = 'archived', updated_at = now()
  WHERE p.id = p_product_id
    AND public.can_access_store(p.store_id)
  RETURNING p.* INTO v_saved;
  IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;
  RETURN jsonb_build_object('ok', true, 'product', to_jsonb(v_saved));
END;
$$;

-- Import CSV idempotent + déduplication (même boutique).
CREATE OR REPLACE FUNCTION public.import_store_products(
  p_store_id UUID,
  p_products JSONB,
  p_idempotency_key TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_key TEXT := btrim(coalesce(p_idempotency_key, ''));
  v_existing JSONB;
  v_item JSONB;
  v_name TEXT;
  v_sku TEXT;
  v_price NUMERIC;
  v_stock INTEGER;
  v_norm TEXT;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_inserted JSONB := '[]'::jsonb;
  v_skipped INTEGER := 0;
  v_row public.products%rowtype;
  v_count INTEGER := 0;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF NOT public.can_access_store(p_store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;
  IF length(v_key) < 8 OR length(v_key) > 128 OR v_key !~ '^[a-zA-Z0-9_-]+$' THEN
    RAISE EXCEPTION 'invalid_idempotency_key';
  END IF;
  IF jsonb_typeof(coalesce(p_products, '[]'::jsonb)) <> 'array' THEN RAISE EXCEPTION 'invalid_catalog'; END IF;

  SELECT result INTO v_existing FROM public.store_catalog_import_writes WHERE idempotency_key = v_key;
  IF FOUND THEN
    RETURN v_existing || jsonb_build_object('reused', true);
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_products)
  LOOP
    v_count := v_count + 1;
    EXIT WHEN v_count > 200;
    v_name := btrim(coalesce(v_item->>'name', ''));
    IF v_name = '' THEN CONTINUE; END IF;
    v_sku := btrim(coalesce(v_item->>'sku', ''));
    BEGIN
      v_price := coalesce((v_item->>'price')::numeric, 0);
      v_stock := GREATEST(coalesce((v_item->>'stock')::integer, 0), 0);
    EXCEPTION WHEN others THEN
      CONTINUE;
    END;
    IF v_price < 0 THEN CONTINUE; END IF;

    v_norm := lower(v_name) || '|' || lower(v_sku) || '|' || v_price::text;
    IF v_norm = ANY(v_seen) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;
    v_seen := array_append(v_seen, v_norm);

    -- Doublon existant dans la même boutique (nom identique, non archivé).
    IF EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.store_id = p_store_id
        AND lower(btrim(p.name)) = lower(v_name)
        AND coalesce(p.status, 'draft') <> 'archived'
    ) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    INSERT INTO public.products (
      store_id, name, description, price, cost_price, compare_at_price,
      category, image_url, stock, low_stock_threshold, sku, status,
      ai_generated, is_physical, weight, tags
    ) VALUES (
      p_store_id,
      v_name,
      coalesce(v_item->>'description', ''),
      v_price,
      NULLIF(btrim(coalesce(v_item->>'cost_price', '')), '')::numeric,
      NULLIF(btrim(coalesce(v_item->>'compare_at_price', '')), '')::numeric,
      coalesce(nullif(btrim(coalesce(v_item->>'category', '')), ''), 'General'),
      nullif(btrim(coalesce(v_item->>'image_url', '')), ''),
      v_stock,
      NULLIF(btrim(coalesce(v_item->>'low_stock_threshold', '')), '')::integer,
      CASE WHEN v_sku = '' THEN substring(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g') from 1 for 24) || '-' || lpad(v_count::text, 3, '0') ELSE v_sku END,
      'draft',
      false,
      coalesce((v_item->>'is_physical')::boolean, true),
      NULLIF(btrim(coalesce(v_item->>'weight', '')), '')::numeric,
      '{}'::text[]
    ) RETURNING * INTO v_row;

    v_inserted := v_inserted || jsonb_build_array(to_jsonb(v_row));
  END LOOP;

  v_existing := jsonb_build_object(
    'ok', true,
    'reused', false,
    'inserted', v_inserted,
    'inserted_count', jsonb_array_length(v_inserted),
    'skipped_count', v_skipped
  );

  INSERT INTO public.store_catalog_import_writes (idempotency_key, store_id, user_id, result)
  VALUES (v_key, p_store_id, v_user, v_existing)
  ON CONFLICT (idempotency_key) DO NOTHING;

  RETURN v_existing;
END;
$$;

REVOKE ALL ON FUNCTION public.restock_store_order(UUID, TEXT) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.restock_store_order_by_payment(TEXT, TEXT) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.transition_store_order(UUID, TEXT) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.upsert_store_product(UUID, UUID, JSONB) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.archive_store_product(UUID) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.import_store_products(UUID, JSONB, TEXT) FROM public, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.transition_store_order(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_store_product(UUID, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_store_product(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_store_products(UUID, JSONB, TEXT) TO authenticated;
-- restock_store_order* est interne/service (pas exposé aux clients).
