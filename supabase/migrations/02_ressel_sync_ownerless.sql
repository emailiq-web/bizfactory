-- =============================================================================
-- 02_ressel_sync_ownerless.sql
--
-- Ressel sync data is written by the `ressel-vinted-sync` Edge Function using
-- the SERVICE ROLE key. Under that role `auth.uid()` is NULL, so the existing
-- `user_id uuid NOT NULL DEFAULT auth.uid()` columns reject every insert.
--
-- Decision: rows produced by the sync are "ownerless" (`user_id IS NULL`) and
-- shared read-only-ish across authenticated users (they can be updated/marked
-- read, exactly like the pre-existing global ressel_wishlist_* tables).
-- Rows created by the app itself keep `user_id = auth.uid()` and stay private.
--
-- Idempotent: safe to replay.
-- =============================================================================

begin;

-- 1) user_id becomes nullable on the 8 sync targets ---------------------------
alter table public.ressel_products          alter column user_id drop not null;
alter table public.ressel_orders            alter column user_id drop not null;
alter table public.ressel_clients           alter column user_id drop not null;
alter table public.ressel_shipments         alter column user_id drop not null;
alter table public.ressel_returns           alter column user_id drop not null;
alter table public.ressel_alerts            alter column user_id drop not null;
alter table public.ressel_revenue_monthly   alter column user_id drop not null;
alter table public.ressel_platform_revenue  alter column user_id drop not null;

-- 2) brand-level deals store a brand id, not a wishlist item id --------------
alter table public.ressel_wishlist_deals
  drop constraint if exists ressel_wishlist_deals_wishlist_item_id_fkey;

-- 3) One ownerless revenue row per month (NULLs are distinct in UNIQUE) ------
create unique index if not exists ressel_revenue_monthly_ownerless_month_key
  on public.ressel_revenue_monthly (month)
  where user_id is null;

-- 4) Policies for the 8 sync tables -----------------------------------------
--    read/update/delete: own rows + ownerless rows
--    insert:            own rows only (app writes; sync uses service role)
do $$
declare
  t text;
begin
  foreach t in array array[
    'ressel_products','ressel_orders','ressel_clients','ressel_shipments',
    'ressel_returns','ressel_alerts','ressel_revenue_monthly','ressel_platform_revenue'
  ] loop
    execute format('drop policy if exists %I on public.%I', 'Users can read own '   || t, t);
    execute format('drop policy if exists %I on public.%I', 'Users can insert own ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Users can update own ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Users can delete own ' || t, t);

    execute format(
      'create policy %I on public.%I for select to authenticated '
      'using (user_id is null or user_id = (select auth.uid()))',
      'Users can read own ' || t, t);

    execute format(
      'create policy %I on public.%I for insert to authenticated '
      'with check (user_id = (select auth.uid()))',
      'Users can insert own ' || t, t);

    execute format(
      'create policy %I on public.%I for update to authenticated '
      'using (user_id is null or user_id = (select auth.uid())) '
      'with check (user_id is null or user_id = (select auth.uid()))',
      'Users can update own ' || t, t);

    -- Deletion of shared (ownerless) rows is reserved to the sync
    -- (service role). Users may only delete their own rows.
    execute format(
      'create policy %I on public.%I for delete to authenticated '
      'using (user_id = (select auth.uid()))',
      'Users can delete own ' || t, t);

    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- 5) Policies for the 3 shared wishlist tables -------------------------------
--    Previously `{public}` + auth.role() check; make the role explicit.
do $$
declare
  t text;
begin
  foreach t in array array[
    'ressel_wishlist_items','ressel_wishlist_brands','ressel_wishlist_deals'
  ] loop
    execute format('drop policy if exists %I on public.%I', 'Authenticated read '   || t, t);
    execute format('drop policy if exists %I on public.%I', 'Authenticated insert ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Authenticated update ' || t, t);
    execute format('drop policy if exists %I on public.%I', 'Authenticated delete ' || t, t);

    execute format('create policy %I on public.%I for select to authenticated using (true)', 'Authenticated read '   || t, t);
    execute format('create policy %I on public.%I for insert to authenticated with check (true)', 'Authenticated insert ' || t, t);
    execute format('create policy %I on public.%I for update to authenticated using (true) with check (true)', 'Authenticated update ' || t, t);
    execute format('create policy %I on public.%I for delete to authenticated using (true)', 'Authenticated delete ' || t, t);

    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

commit;
