-- =============================================================
-- BizFactory — Tables manquantes (modules fraîchement branchés)
-- =============================================================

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

-- RLS: enable on all new tables
alter table public.purchases enable row level security;
alter table public.coupons enable row level security;
alter table public.referrals enable row level security;
alter table public.calendar_events enable row level security;
alter table public.call_bookings enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_replies enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;
alter table public.reviews enable row level security;
alter table public.webhook_logs enable row level security;
alter table public.activity_logs enable row level security;
alter table public.api_keys enable row level security;
alter table public.site_settings enable row level security;

-- Indexes
create index if not exists idx_purchases_user_id on public.purchases(user_id);
create index if not exists idx_referrals_referrer_id on public.referrals(referrer_id);
create index if not exists idx_calendar_events_user_id on public.calendar_events(user_id);
create index if not exists idx_call_bookings_user_id on public.call_bookings(user_id);
create index if not exists idx_tickets_customer_email on public.tickets(customer_email);
create index if not exists idx_ticket_replies_ticket_id on public.ticket_replies(ticket_id);

-- Default site settings
insert into public.site_settings (id, site_name, site_description)
values (1, 'BizFactory', 'Générateur e-commerce IA')
on conflict (id) do nothing;
