-- =============================================================
-- BizFactory — Full Supabase Schema
-- Généré depuis les types TypeScript du projet
-- =============================================================

-- ── Extensions ──
create extension if not exists "pgcrypto";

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
  created_at     timestamptz not null default now()
);
alter table public.profiles enable row level security;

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
  created_at              timestamptz not null default now()
);
alter table public.subscriptions enable row level security;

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
  cover_image_url text,
  status          text not null default 'draft' check (status in ('generating','draft','active','paused')),
  ai_generated    boolean not null default true,
  total_sales     integer not null default 0,
  total_orders    integer not null default 0,
  total_revenue   numeric(12,2) not null default 0,
  pricing_strategy text not null default '',
  target_audience  text not null default '',
  currency         text,
  country          text,
  created_at       timestamptz not null default now()
);
alter table public.stores enable row level security;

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
  created_at      timestamptz not null default now()
);
alter table public.products enable row level security;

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
  created_at        timestamptz not null default now()
);
alter table public.orders enable row level security;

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
alter table public.order_items enable row level security;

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
  created_at        timestamptz not null default now()
);
alter table public.product_packs enable row level security;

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
alter table public.license_keys enable row level security;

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
alter table public.purchases enable row level security;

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
alter table public.coupons enable row level security;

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
alter table public.referrals enable row level security;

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
alter table public.calendar_events enable row level security;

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
alter table public.call_bookings enable row level security;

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
alter table public.tickets enable row level security;

-- ── Ticket Replies ──
create table if not exists public.ticket_replies (
  id          uuid primary key default gen_random_uuid(),
  ticket_id   uuid not null references public.tickets(id) on delete cascade,
  author      text not null check (author in ('admin','customer')),
  message     text not null,
  created_at  timestamptz not null default now()
);
alter table public.ticket_replies enable row level security;

-- ── Team Members ──
create table if not exists public.team_members (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  name        text not null,
  role        text not null default 'member' check (role in ('admin','member')),
  joined_at   timestamptz not null default now()
);
alter table public.team_members enable row level security;

-- ── Team Invites ──
create table if not exists public.team_invites (
  id          uuid primary key default gen_random_uuid(),
  email       text not null,
  invited_by  text not null,
  invited_at  timestamptz not null default now(),
  status      text not null default 'pending' check (status in ('pending','accepted','declined'))
);
alter table public.team_invites enable row level security;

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
alter table public.reviews enable row level security;

-- ── Webhook Logs ──
create table if not exists public.webhook_logs (
  id          uuid primary key default gen_random_uuid(),
  provider    text not null,
  event       text not null,
  payload     text not null default '',
  status      text not null default 'received' check (status in ('received','processed','failed')),
  created_at  timestamptz not null default now()
);
alter table public.webhook_logs enable row level security;

-- ── Activity Logs ──
create table if not exists public.activity_logs (
  id          uuid primary key default gen_random_uuid(),
  action      text not null,
  details     text not null default '',
  user_email  text not null,
  user_name   text not null,
  created_at  timestamptz not null default now()
);
alter table public.activity_logs enable row level security;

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
alter table public.api_keys enable row level security;

-- ── Site Settings (single row) ──
create table if not exists public.site_settings (
  id                  integer primary key default 1 check (id = 1),
  maintenance_mode    boolean not null default false,
  maintenance_message text not null default '',
  registration_open   boolean not null default true,
  site_name           text not null default 'BizFactory',
  site_description    text not null default '',
  announcement        text,
  announcement_type   text check (announcement_type in ('info','warning','success','danger')),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
alter table public.site_settings enable row level security;

-- =============================================================
-- RESSEL TABLES
-- =============================================================

create table if not exists public.ressel_orders (
  id          text primary key,
  product     text not null,
  customer    text not null,
  email       text not null,
  amount      numeric(12,2) not null default 0,
  profit      numeric(12,2) not null default 0,
  status      text not null default 'en attente',
  platform    text not null default '',
  date        date not null
);

create table if not exists public.ressel_products (
  id          text primary key,
  name        text not null,
  image       text not null default '📦',
  cost_price  numeric(12,2) not null default 0,
  sell_price  numeric(12,2) not null default 0,
  stock       integer not null default 0,
  platform    text not null default '',
  category    text not null default '',
  status      text not null default 'actif' check (status in ('actif','rupture','archivé')),
  margin      numeric(5,1) not null default 0,
  added_date  date not null
);

create table if not exists public.ressel_suppliers (
  id            text primary key,
  name          text not null,
  website       text not null default '',
  contact_email text,
  description   text not null default ''
);

create table if not exists public.ressel_shipments (
  id              text primary key,
  order_id        text not null,
  carrier         text not null default '',
  tracking_number text not null default '',
  status          text not null default 'preparation',
  estimated_date  date,
  shipped_date    date,
  delivered_date  date
);

create table if not exists public.ressel_returns (
  id            text primary key,
  order_id      text not null,
  product_id    text not null,
  reason        text not null default '',
  status        text not null default 'ouvert' check (status in ('ouvert','accepté','refusé','remboursé')),
  created_at    timestamptz not null default now()
);

create table if not exists public.ressel_clients (
  id      text primary key,
  name    text not null,
  email   text not null,
  phone   text,
  orders  integer not null default 0,
  total   numeric(12,2) not null default 0
);

create table if not exists public.ressel_alerts (
  id          text primary key,
  type        text not null default 'info' check (type in ('warning','success','error','info')),
  title       text not null,
  message     text not null default '',
  read        boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.ressel_notification_rules (
  id      text primary key,
  name    text not null,
  event   text not null,
  enabled boolean not null default true
);

create table if not exists public.ressel_platform_connections (
  id          text primary key,
  name        text not null,
  platform    text not null,
  connected   boolean not null default false,
  last_sync   timestamptz
);

create table if not exists public.ressel_platform_revenue (
  id      text primary key,
  name    text not null,
  revenue numeric(12,2) not null default 0,
  profit  numeric(12,2) not null default 0,
  change  text not null default '+0%'
);

create table if not exists public.ressel_revenue_monthly (
  id      text primary key,
  month   text not null,
  revenue numeric(12,2) not null default 0,
  profit  numeric(12,2) not null default 0,
  orders  integer not null default 0
);

create table if not exists public.ressel_tax_reports (
  id          text primary key,
  period      text not null,
  revenue     numeric(12,2) not null default 0,
  tax_amount  numeric(12,2) not null default 0,
  status      text not null default 'draft'
);

create table if not exists public.ressel_pricing_suggestions (
  id          text primary key,
  product     text not null,
  current_price numeric(12,2) not null default 0,
  suggested_price numeric(12,2) not null default 0,
  confidence  numeric(5,1) not null default 0,
  reason      text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists public.ressel_competitors (
  id        text primary key,
  name      text not null,
  product   text not null,
  price     numeric(12,2) not null default 0,
  rating    numeric(3,1) not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.ressel_stock_forecasts (
  id          text primary key,
  product_id  text not null,
  product     text not null,
  current_stock integer not null default 0,
  forecast    integer not null default 0,
  confidence  text not null default 'moyenne'
);

create table if not exists public.ressel_margin_by_platform (
  id                text primary key,
  platform          text not null,
  gross_revenue     numeric(12,2) not null default 0,
  commission_rate   numeric(5,3) not null default 0,
  commission_amount numeric(12,2) not null default 0,
  shipping_cost     numeric(12,2) not null default 0,
  fees              numeric(12,2) not null default 0,
  net_revenue       numeric(12,2) not null default 0,
  cost_price        numeric(12,2) not null default 0,
  gross_profit      numeric(12,2) not null default 0,
  net_margin        numeric(5,1) not null default 0
);

create table if not exists public.ressel_subscription_plans (
  id        text primary key,
  name      text not null,
  price     numeric(12,2) not null default 0,
  period    text not null default '/mois',
  features  text[] not null default '{}',
  popular   boolean not null default false
);

create table if not exists public.ressel_wishlist_brands (
  id    text primary key,
  name  text not null
);

create table if not exists public.ressel_wishlist_items (
  id          text primary key,
  name        text not null,
  image       text not null default '📦',
  price       numeric(12,2) not null default 0,
  platform    text not null default '',
  added_date  date not null
);

create table if not exists public.ressel_wishlist_deals (
  id          text primary key,
  name        text not null,
  discount    text not null default '',
  expires_at  date,
  url         text
);

-- =============================================================
-- INDEXES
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

-- =============================================================
-- DEFAULT DATA
-- =============================================================
insert into public.site_settings (id, site_name, site_description) values (1, 'BizFactory', 'Générateur e-commerce IA') on conflict (id) do nothing;
