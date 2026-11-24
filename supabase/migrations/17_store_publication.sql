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
