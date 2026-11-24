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
