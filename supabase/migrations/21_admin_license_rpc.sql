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
