-- Commandes atomiques : idempotence + décrément de stock concurrent-safe.
-- Idempotente : peut être ré-appliquée sans effet de bord.

alter table public.orders
  add column if not exists idempotency_key text unique,
  add column if not exists payment_mode text not null default 'test';

-- État d'un article (pièces uniques / vintage) : neuf, comme neuf, bon, satisfaisant.
alter table public.products
  add column if not exists condition text not null default '';

-- Décrément conditionnel : la mise à jour n'a lieu que si le stock est suffisant.
-- `update ... where stock >= qty` est atomique sous Postgres : deux ventes
-- simultanées de la dernière unité ne peuvent pas toutes deux réussir.
create or replace function public.decrement_product_stock(
  p_product_id uuid,
  p_quantity integer
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'Quantité invalide';
  end if;

  update public.products
     set stock = stock - p_quantity
   where id = p_product_id
     and stock >= p_quantity;

  if not found then
    raise exception 'Stock insuffisant pour le produit %', p_product_id;
  end if;
end;
$$;

-- Réservé à la function Edge (service role) : un client anonyme ne doit pas
-- pouvoir décrémenter le stock directement.
revoke all on function public.decrement_product_stock(uuid, integer) from public, anon, authenticated;
grant execute on function public.decrement_product_stock(uuid, integer) to service_role;
