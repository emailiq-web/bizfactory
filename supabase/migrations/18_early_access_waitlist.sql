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
