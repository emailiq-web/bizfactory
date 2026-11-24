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
-- 3b. Clés de licence : aucun privilège d'écriture côté navigateur
--
-- Un grant ALL au niveau table sur license_keys rendait inefficaces les
-- revoke par colonne. Les écritures passent exclusivement par les RPC
-- sécurisées (activate_license_key, activate_pack_key, activate_free_plan)
-- ou par service_role. La lecture reste autorisée aux utilisateurs
-- authentifiés, filtrée par la RLS « Users can read own license key ».
-- ---------------------------------------------------------------------------
revoke all on public.license_keys from anon, authenticated;
grant select on public.license_keys to authenticated;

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
