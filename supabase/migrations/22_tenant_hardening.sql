-- =============================================================
-- 22_tenant_hardening.sql
-- Durcissement final des droits : grants minimaux, policies
-- owner-scoped, RPC admin avec preuve TOTP consommée atomiquement.
--
-- À appliquer APRÈS 21_admin_license_rpc.sql et APRÈS toute
-- réapplication de 00_schema_complete.sql / 01_app_compat.sql qui
-- réintroduisent des grants et policies permissifs. Idempotent.
--
-- NOTE : après toute réapplication de 00_schema_complete.sql ou
-- 01_app_compat.sql, réappliquer 20 → 21 → 22 puis, si la base ne les
-- contient pas encore, 23 à 28. 00_SETUP_ALL.sql concatène tout dans
-- cet ordre.
-- =============================================================

-- =============================================================
-- 0. Helpers owner-scoped
--
-- Les helpers sont security definer : ils peuvent être appelés par les
-- policies sans exposer les tables sous-jacentes au rôle appelant.
-- =============================================================

create or replace function public.can_access_store(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_store_id is not null
    and (
      public.is_admin()
      or exists (
        select 1
        from public.stores s
        where s.id = p_store_id
          and s.user_id = auth.uid()
      )
    );
$$;

revoke all on function public.can_access_store(uuid) from public, anon;
grant execute on function public.can_access_store(uuid) to authenticated, service_role;

-- public.orders n'a PAS de colonne user_id : l'ownership passe
-- exclusivement par la boutique (store_id -> stores.user_id).
create or replace function public.can_access_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    p_order_id is not null
    and (
      public.is_admin()
      or exists (
        select 1
        from public.orders o
        join public.stores s on s.id = o.store_id
        where o.id = p_order_id
          and s.user_id = auth.uid()
      )
    );
$$;

revoke all on function public.can_access_order(uuid) from public, anon;
grant execute on function public.can_access_order(uuid) to authenticated, service_role;

-- =============================================================
-- 1. Neutralisation des grants larges (anonyme)
--
-- 00/01 accordent `select on all tables ... to anon` et des droits
-- d'exécution publics. On repart de zéro pour anon, puis on restaure
-- UNIQUEMENT les lectures anonymes documentées + deux RPC publiques.
-- Les Edge Functions (storefront / place-order) utilisent service_role :
-- elles ne dépendent pas des grants anon ci-dessous.
-- =============================================================

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;

grant usage on schema public to anon;

-- is_admin() doit rester révoqué à anon : aucune policy publique ne peut
-- l'appeler (01 l'accordait à anon, on annule ici après son replay).
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated, service_role;

-- Lectures publiques réellement utilisées par le navigateur :
--   src/App.tsx, MaintenancePage.tsx, featureFlags.ts, waitlist.ts -> site_settings
--   src/pages/Pricing.tsx / queries.ts                         -> packs (vue)
--   src/lib/conversion.ts                                      -> conversion_offers
--   src/components/PlanSelectModal.tsx                         -> coupons actifs
--   src/pages/CheckoutPage.tsx                                 -> stores / produits
--   src/lib/storefront.ts, src/lib/waitlist.ts                 -> RPC publiques
grant select on public.site_settings     to anon;
grant select on public.product_packs     to anon;
grant select on public.packs             to anon;  -- vue security_invoker
grant select on public.conversion_offers to anon;
grant select (id, name, currency, status) on public.stores to anon;
grant select (id, name, price, stock, store_id, status) on public.products to anon;
grant select (code, type, value, active) on public.coupons to anon;
grant execute on function public.get_public_storefront(text) to anon;
grant execute on function public.join_waitlist(text) to anon;

-- RLS complémentaire pour ces lectures anonymes (les policies
-- `to authenticated` seules laisseraient anon sans aucune policy).
drop policy if exists "Anyone can read active stores" on public.stores;
drop policy if exists "Public can read active checkout stores" on public.stores;
create policy "Public can read active checkout stores"
  on public.stores for select
  to anon
  using (status = 'active');

drop policy if exists "Anyone can read active products" on public.products;
drop policy if exists "Public can read active checkout products" on public.products;
create policy "Public can read active checkout products"
  on public.products for select
  to anon
  using (
    status = 'active'
    and exists (
      select 1
      from public.stores s
      where s.id = store_id
        and s.status = 'active'
    )
  );

-- =============================================================
-- 2. Profiles : colonnes minimales, jamais les secrets 2FA
--
-- 20 utilisait des grants par colonne ; 00/01 les écrasent avec
-- `grant all on all tables`. On réapplique ici la liste exacte.
-- =============================================================

drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;

create policy "Users can read own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid());

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

revoke all on public.profiles from anon, authenticated;
grant select (
  id, email, name, role, license_key, license_active,
  referral_code, referred_by, referral_credits, trial_end,
  total_ai_credits_earned, created_at, updated_at
) on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant insert (id, email, name) on public.profiles to authenticated;

-- Écritures serveur uniquement (rejouées après 00/01).
revoke insert, update, delete on public.purchases   from anon, authenticated;
revoke insert, update, delete on public.subscriptions from anon, authenticated;
grant select on public.purchases    to authenticated;
grant select on public.subscriptions to authenticated;

-- État 2FA : service_role uniquement (aucun accès PostgREST navigateur).
revoke all on public.admin_2fa_state from anon, authenticated;
grant all on public.admin_2fa_state to service_role;

-- =============================================================
-- 3. Stores : lecture/écriture restreinte au propriétaire
-- =============================================================

drop policy if exists "Anyone can read stores" on public.stores;
drop policy if exists "Anyone can view stores" on public.stores;
drop policy if exists "Everyone can read stores" on public.stores;
drop policy if exists "Users can CRUD own stores" on public.stores;
drop policy if exists "Users can manage own stores" on public.stores;
drop policy if exists "Users can create own stores" on public.stores;
drop policy if exists "Users can read own stores" on public.stores;
drop policy if exists "Users can update own stores" on public.stores;
drop policy if exists "Users can delete own stores" on public.stores;
drop policy if exists "Admins can manage stores" on public.stores;
drop policy if exists "Tenant read own stores" on public.stores;
drop policy if exists "Tenant insert own stores" on public.stores;
drop policy if exists "Tenant update own stores" on public.stores;
drop policy if exists "Tenant delete own stores" on public.stores;

create policy "Tenant read own stores"
  on public.stores for select
  to authenticated
  using (public.is_admin() or user_id = auth.uid());

create policy "Tenant insert own stores"
  on public.stores for insert
  to authenticated
  with check (public.is_admin() or user_id = auth.uid());

create policy "Tenant update own stores"
  on public.stores for update
  to authenticated
  using (public.is_admin() or user_id = auth.uid())
  with check (public.is_admin() or user_id = auth.uid());

create policy "Tenant delete own stores"
  on public.stores for delete
  to authenticated
  using (public.is_admin() or user_id = auth.uid());

-- Le front utilise select('*') et supprime des boutiques : le grant
-- niveau table est conservé, la RLS porte l'isolation (voir §9).
grant select, insert, update, delete on public.stores to authenticated;

-- =============================================================
-- 4. Products : lecture/écriture restreinte au propriétaire de la boutique
-- =============================================================

drop policy if exists "Anyone can read products" on public.products;
drop policy if exists "Anyone can view products" on public.products;
drop policy if exists "Everyone can read products" on public.products;
drop policy if exists "Users can CRUD own products" on public.products;
drop policy if exists "Users can manage own products" on public.products;
drop policy if exists "Users can create own products" on public.products;
drop policy if exists "Users can read own products" on public.products;
drop policy if exists "Users can update own products" on public.products;
drop policy if exists "Users can delete own products" on public.products;
drop policy if exists "Admins can manage products" on public.products;
drop policy if exists "Tenant read own products" on public.products;
drop policy if exists "Tenant insert own products" on public.products;
drop policy if exists "Tenant update own products" on public.products;
drop policy if exists "Tenant delete own products" on public.products;

create policy "Tenant read own products"
  on public.products for select
  to authenticated
  using (public.can_access_store(store_id));

create policy "Tenant insert own products"
  on public.products for insert
  to authenticated
  with check (public.can_access_store(store_id));

create policy "Tenant update own products"
  on public.products for update
  to authenticated
  using (public.can_access_store(store_id))
  with check (public.can_access_store(store_id));

create policy "Tenant delete own products"
  on public.products for delete
  to authenticated
  using (public.can_access_store(store_id));

grant select, insert, update, delete on public.products to authenticated;

-- =============================================================
-- 5. Orders / order_items : lecture et traitement par le tenant
--
-- Aucune création/suppression côté navigateur : `place-order` écrit
-- avec service_role. On conserve exactement les droits de la
-- migration 20 (select + update sur status/notes seulement).
-- =============================================================

drop policy if exists "Store owners can manage orders" on public.orders;
drop policy if exists "Anyone can create orders" on public.orders;
drop policy if exists "Anyone can read orders" on public.orders;
drop policy if exists "Anyone can update pending orders" on public.orders;
drop policy if exists "Users can manage own orders" on public.orders;
drop policy if exists "Users can read own orders" on public.orders;
drop policy if exists "Users can update own orders" on public.orders;
drop policy if exists "Merchants can read own store orders" on public.orders;
drop policy if exists "Merchants can update own store orders" on public.orders;
drop policy if exists "Admins can manage orders" on public.orders;
drop policy if exists "Tenant read own orders" on public.orders;
drop policy if exists "Tenant insert own orders" on public.orders;
drop policy if exists "Tenant update own orders" on public.orders;
drop policy if exists "Tenant delete own orders" on public.orders;

create policy "Tenant read own orders"
  on public.orders for select
  to authenticated
  using (public.can_access_order(id));

create policy "Tenant update own orders"
  on public.orders for update
  to authenticated
  using (public.can_access_order(id))
  with check (public.can_access_order(id));

revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;
grant update (status, notes) on public.orders to authenticated;

drop policy if exists "Store owners can manage order items" on public.order_items;
drop policy if exists "Merchants can read own store order items" on public.order_items;
drop policy if exists "Users can read own order items" on public.order_items;
drop policy if exists "Anyone can read order items" on public.order_items;
drop policy if exists "Admins can manage order items" on public.order_items;
drop policy if exists "Tenant read own order items" on public.order_items;
drop policy if exists "Tenant insert own order items" on public.order_items;
drop policy if exists "Tenant update own order items" on public.order_items;
drop policy if exists "Tenant delete own order items" on public.order_items;

create policy "Tenant read own order items"
  on public.order_items for select
  to authenticated
  using (public.can_access_order(order_id));

revoke all on public.order_items from anon, authenticated;
grant select on public.order_items to authenticated;

-- =============================================================
-- 6. Coupons : aucune mise à jour anonyme, écritures admin
--
-- public.coupons n'a PAS de colonne store_id : aucune ownership
-- marchande ne peut être inventée ici. Lecture publique des coupons
-- actifs (sans appeler is_admin(), révoqué à anon) et écritures
-- réservées aux admins authentifiés.
-- =============================================================

drop policy if exists "Anyone can read active coupons" on public.coupons;
drop policy if exists "Anyone can increment coupon usage" on public.coupons;
drop policy if exists "Admins can insert coupons" on public.coupons;
drop policy if exists "Admins can update coupons" on public.coupons;
drop policy if exists "Admins can delete coupons" on public.coupons;
drop policy if exists "Users can read own coupons" on public.coupons;
drop policy if exists "Users can manage own coupons" on public.coupons;
drop policy if exists "Tenant read own coupons" on public.coupons;
drop policy if exists "Tenant insert own coupons" on public.coupons;
drop policy if exists "Tenant update own coupons" on public.coupons;
drop policy if exists "Tenant delete own coupons" on public.coupons;

create policy "Public can read active coupons"
  on public.coupons for select
  to anon
  using (active);

create policy "Authenticated can read active coupons"
  on public.coupons for select
  to authenticated
  using (active or public.is_admin());

create policy "Admins can insert coupons"
  on public.coupons for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can update coupons"
  on public.coupons for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete coupons"
  on public.coupons for delete
  to authenticated
  using (public.is_admin());

grant select, insert, update, delete on public.coupons to authenticated;

-- Formulaire de contact public (src/pages/Contact.tsx) : insertion anonyme
-- conservée, sans donner de lecture ni d'écriture sur les autres colonnes.
drop policy if exists "Anyone can create tickets" on public.tickets;
create policy "Anyone can create tickets"
  on public.tickets for insert
  to anon, authenticated
  with check (true);

grant insert (subject, message, customer_name, customer_email, status, priority)
  on public.tickets to anon;

-- Avis approuvés : lecture publique sans appeler is_admin() (révoqué à anon).
drop policy if exists "Anyone can read approved reviews" on public.reviews;
drop policy if exists "Public can read approved reviews" on public.reviews;
drop policy if exists "Authenticated can read approved reviews" on public.reviews;

create policy "Public can read approved reviews"
  on public.reviews for select
  to anon
  using (status = 'approved');

create policy "Authenticated can read approved reviews"
  on public.reviews for select
  to authenticated
  using (status = 'approved' or public.is_admin());

grant select on public.reviews to anon;

-- =============================================================
-- 7. Team members / invites / referrals / activity : owner-scoped
-- =============================================================

drop policy if exists "Authenticated can manage team members" on public.team_members;
drop policy if exists "Users can manage team members" on public.team_members;
drop policy if exists "Users can read team members" on public.team_members;
drop policy if exists "Tenant read own team members" on public.team_members;
drop policy if exists "Tenant insert own team members" on public.team_members;
drop policy if exists "Tenant update own team members" on public.team_members;
drop policy if exists "Tenant delete own team members" on public.team_members;

create policy "Tenant read own team members"
  on public.team_members for select
  to authenticated
  using (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Tenant insert own team members"
  on public.team_members for insert
  to authenticated
  with check (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Tenant update own team members"
  on public.team_members for update
  to authenticated
  using (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  )
  with check (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Tenant delete own team members"
  on public.team_members for delete
  to authenticated
  using (
    public.is_admin()
    or lower(email) = lower((select email from public.profiles where id = auth.uid()))
  );

grant select, insert, update, delete on public.team_members to authenticated;

-- team_invites.invited_by est un text : le cast UUID est protégé par
-- un CASE (évaluation garantie de la branche seulement si le regex
-- correspond) puis on retombe sur l'email pour les valeurs historiques.
create or replace function public.can_access_team_invite(p_invited_by text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_admin()
    or case
         when p_invited_by ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
           then p_invited_by::uuid = auth.uid()
         else false
       end
    or exists (
      select 1
      from public.profiles pr
      where pr.id = auth.uid()
        and lower(pr.email) = lower(p_invited_by)
    );
$$;

revoke all on function public.can_access_team_invite(text) from public, anon;
grant execute on function public.can_access_team_invite(text) to authenticated, service_role;

drop policy if exists "Authenticated can manage team invites" on public.team_invites;
drop policy if exists "Users can manage team invites" on public.team_invites;
drop policy if exists "Users can read team invites" on public.team_invites;
drop policy if exists "Tenant read own team invites" on public.team_invites;
drop policy if exists "Tenant insert own team invites" on public.team_invites;
drop policy if exists "Tenant update own team invites" on public.team_invites;
drop policy if exists "Tenant delete own team invites" on public.team_invites;

create policy "Tenant read own team invites"
  on public.team_invites for select
  to authenticated
  using (public.can_access_team_invite(invited_by));

create policy "Tenant insert own team invites"
  on public.team_invites for insert
  to authenticated
  with check (public.can_access_team_invite(invited_by));

create policy "Tenant update own team invites"
  on public.team_invites for update
  to authenticated
  using (public.can_access_team_invite(invited_by))
  with check (public.can_access_team_invite(invited_by));

create policy "Tenant delete own team invites"
  on public.team_invites for delete
  to authenticated
  using (public.can_access_team_invite(invited_by));

grant select, insert, update, delete on public.team_invites to authenticated;

drop policy if exists "Users can manage own referrals" on public.referrals;
drop policy if exists "Users can read own referrals" on public.referrals;
drop policy if exists "Admins can manage referrals" on public.referrals;
drop policy if exists "Tenant read own referrals" on public.referrals;
-- Les champs `status`, `reward_credited`, `reward_amount` et `converted_at`
-- sont financiers : aucun client navigateur ne peut les écrire. Les seules
-- écritures passent par le serveur (service_role) ou une RPC dédiée.
drop policy if exists "Tenant insert own referrals" on public.referrals;
drop policy if exists "Tenant update own referrals" on public.referrals;
drop policy if exists "Tenant delete own referrals" on public.referrals;

create policy "Tenant read own referrals"
  on public.referrals for select
  to authenticated
  using (public.is_admin() or referrer_id = auth.uid());

revoke all on public.referrals from anon, authenticated;
grant select on public.referrals to authenticated;

-- Admin.tsx : lecture des logs par email + suppression réservée aux admins.
drop policy if exists "Users can read own activity" on public.activity_logs;
drop policy if exists "Tenant read own activity" on public.activity_logs;
drop policy if exists "Admins can delete activity logs" on public.activity_logs;

create policy "Tenant read own activity"
  on public.activity_logs for select
  to authenticated
  using (
    public.is_admin()
    or lower(user_email) = lower((select email from public.profiles where id = auth.uid()))
  );

create policy "Admins can delete activity logs"
  on public.activity_logs for delete
  to authenticated
  using (public.is_admin());

grant select, delete on public.activity_logs to authenticated;

-- webhook_logs : aucune relation owner sûre ; la policy 01 reste
-- "Admins can manage webhook logs" (is_admin). Limite documentée.

-- =============================================================
-- 8. license_keys : lecture seule pour authenticated
-- =============================================================

drop policy if exists "Anyone can read available license keys" on public.license_keys;
drop policy if exists "Anyone can activate a license key" on public.license_keys;
drop policy if exists "Authenticated can create license keys" on public.license_keys;
drop policy if exists "Admin can manage license keys" on public.license_keys;
drop policy if exists "Admins can insert license keys" on public.license_keys;
drop policy if exists "Admins can update license keys" on public.license_keys;
drop policy if exists "Admins can delete license keys" on public.license_keys;
drop policy if exists "Users can read own license key" on public.license_keys;

create policy "Users can read own license key"
  on public.license_keys for select
  to authenticated
  -- activated_by est text : cast explicite (auth.uid() est uuid).
  using (public.is_admin() or activated_by = auth.uid()::text);

revoke all on public.license_keys from anon, authenticated;
grant select on public.license_keys to authenticated;

-- =============================================================
-- 9. Colonnes sensibles
--
-- PostgreSQL ignore un REVOKE de colonne dès qu'un GRANT SELECT au
-- niveau table existe, et un grant uniquement par colonne casserait
-- les select('*') du front. On retire donc l'accès anonyme (§1) et
-- on documente la limite résiduelle pour authenticated :
-- stores.password et products.cost_price restent lisibles par les
-- utilisateurs autorisés sur la table. La protection réelle de ces
-- valeurs doit être faite côté Edge Functions / RPC, hors navigateur.
-- =============================================================

revoke select (password) on public.stores   from anon;
revoke select (cost_price) on public.products from anon;

-- =============================================================
-- 10. RPC admin : preuve 2FA récente + consommation atomique
--
-- Un seul mécanisme TOTP : public.admin_2fa_state et
-- public.has_recent_admin_proof() (migration 20). Aucun nouveau
-- secret, aucune nouvelle table. `verify-email` ne délivre jamais
-- de preuve backend.
-- =============================================================

create or replace function public.consume_admin_proof()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication_required';
  end if;

  -- Une seule instruction : l'UPDATE pose un verrou sur la ligne et réévalue
  -- son prédicat après l'attente d'une transaction concurrente. La preuve ne
  -- peut donc être consommée que par un seul appel, même sous concurrence.
  -- La première transaction qui réussit met `admin_verified_at` à null ; la
  -- seconde ne trouve plus de ligne correspondante et échoue.
  update public.admin_2fa_state
     set admin_verified_at = null
   where user_id = auth.uid()
     and coalesce(totp_enabled, false) = true
     and totp_secret is not null
     and admin_verified_at is not null
     and admin_verified_at > now() - interval '15 minutes';
  if not found then
    raise exception 'admin_2fa_required' using errcode = '42501';
  end if;
end;
$$;

comment on function public.consume_admin_proof() is
  'Vérifie puis consomme atomiquement la preuve TOTP de l''admin courant.';

revoke all on function public.consume_admin_proof() from public, anon;
grant execute on function public.consume_admin_proof() to authenticated, service_role;

-- 10.1 admin_set_user_role(uuid, text)
-- Contrat identique à la migration 20 (rôles + garde-fous), avec
-- consommation de la preuve au lieu d'une simple lecture.
create or replace function public.admin_set_user_role(p_user_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  perform public.consume_admin_proof();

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

revoke all on function public.admin_set_user_role(uuid, text) from public, anon;
grant execute on function public.admin_set_user_role(uuid, text) to authenticated, service_role;

-- 10.2 admin_generate_license_key(text, text, numeric, boolean)
-- Signature ET type de retour de la migration 21 préservés (row),
-- avec ses validations sémantiques + consommation de la preuve.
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

  perform public.consume_admin_proof();

  if p_plan is null or length(trim(p_plan)) not between 1 and 64 then
    raise exception 'invalid_plan';
  end if;
  if coalesce(p_price_paid, -1) < 0 then
    raise exception 'invalid_price';
  end if;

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

revoke all on function public.admin_generate_license_key(text, text, numeric, boolean) from public, anon;
grant execute on function public.admin_generate_license_key(text, text, numeric, boolean) to authenticated, service_role;

-- 10.3 admin_revoke_license_key(uuid)
-- Mêmes signature/retour que 21, avec license_not_found et preuve.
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

  perform public.consume_admin_proof();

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

revoke all on function public.admin_revoke_license_key(uuid) from public, anon;
grant execute on function public.admin_revoke_license_key(uuid) to authenticated, service_role;

-- =============================================================
-- 11. Rafraîchissement du cache PostgREST
-- =============================================================

notify pgrst, 'reload schema';
