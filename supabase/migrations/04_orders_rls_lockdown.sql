-- Verrouillage des commandes : plus aucun accès anonyme, plus aucun accès
-- entre marchands. Ces policies remplacement celles de 01_app_compat.sql
-- ("Anyone can ...") qui étaient permissives (OR) et neutralisaient le filtre
-- par boutique des migrations précédentes.
--
-- La création de commande passe exclusivement par la fonction Edge
-- `place-order` (service_role) : ni anon ni authenticated ne peuvent insérer
-- directement une commande ou une ligne de commande.
--
-- Idempotente : peut être ré-appliquée sans effet de bord.

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

-- ---------------------------------------------------------------------------
-- 1. Suppression des policies ouvertes / redondantes
-- ---------------------------------------------------------------------------
drop policy if exists "Anyone can create orders" on public.orders;
drop policy if exists "Anyone can read orders" on public.orders;
drop policy if exists "Anyone can update pending orders" on public.orders;
drop policy if exists "Store owners can manage orders" on public.orders;
drop policy if exists "Merchants can read own store orders" on public.orders;
drop policy if exists "Merchants can update own store orders" on public.orders;

drop policy if exists "Store owners can manage order items" on public.order_items;
drop policy if exists "Merchants can read own store order items" on public.order_items;

-- ---------------------------------------------------------------------------
-- 2. Policies restrictives : le marchand ne voit que SA boutique
-- ---------------------------------------------------------------------------
create policy "Merchants can read own store orders"
  on public.orders for select
  to authenticated
  using (
    exists (
      select 1 from public.stores
      where stores.id = orders.store_id
        and stores.user_id = auth.uid()
    )
  );

create policy "Merchants can update own store orders"
  on public.orders for update
  to authenticated
  using (
    exists (
      select 1 from public.stores
      where stores.id = orders.store_id
        and stores.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.stores
      where stores.id = orders.store_id
        and stores.user_id = auth.uid()
    )
  );

create policy "Merchants can read own store order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders
      join public.stores on stores.id = orders.store_id
      where orders.id = order_items.order_id
        and stores.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Privilèges SQL : anon ne lit plus rien, authenticated ne crée plus rien
--    (le service_role, lui, conserve tous les droits et contourne la RLS).
-- ---------------------------------------------------------------------------
revoke all on public.orders from anon, authenticated;
revoke all on public.order_items from anon, authenticated;

grant select, update on public.orders to authenticated;
grant select on public.order_items to authenticated;
