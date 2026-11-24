-- =============================================================
-- 19_pack_activation_rpc.sql
-- Activation d'une clé de pack sans toucher à la licence principale
-- du profil (contrairement à activate_license_key).
--
-- Le navigateur ne fait aucune écriture dans license_keys : il ne
-- transmet que la clé saisie ; l'identité vient de auth.uid().
-- Une clé déjà activée est refusée (une seule activation par clé).
-- =============================================================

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
