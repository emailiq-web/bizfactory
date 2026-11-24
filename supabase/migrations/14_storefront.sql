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
