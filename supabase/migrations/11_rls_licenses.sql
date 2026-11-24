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
