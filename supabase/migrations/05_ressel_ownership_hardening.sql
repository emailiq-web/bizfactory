-- =============================================================================
-- 05_ressel_ownership_hardening.sql
--
-- Durcissement global du RLS des tables Ressel (suite à l'audit RLS).
--
-- 1) Les données « ownerless » (user_id IS NULL) sont SUPPRIMÉES, jamais
--    réattribuées à l'utilisateur connecté : aucun authentifié ne doit hériter
--    de données sans propriétaire (héritage des policies migration 02 du type
--    `user_id IS NULL OR auth.uid() = user_id`). Les tables concernées sont
--    vides en production, mais le DELETE rend la migration sûre sur un dump.
-- 2) user_id devient NOT NULL sur TOUTES les tables ressel_* qui le portent,
--    avec FK vers auth.users(id) ON DELETE CASCADE si elle n'existe pas déjà.
-- 3) Les 4 tables wishlist (sans user_id jusqu'ici) reçoivent la colonne
--    `user_id UUID NOT NULL DEFAULT auth.uid()` (ajout nullable puis backfill
--    par suppression des lignes ownerless + SET NOT NULL, afin que l'ajout de
--    colonne ne casse pas sur un DEFAULT auth.uid() évalué à NULL hors session
--    authentifiée, cas typique de la Management API).
-- 4) TOUTES les policies existantes des 39 tables du dump sont supprimées,
--    puis remplacées par exactement 4 policies canoniques :
--      SELECT / INSERT / UPDATE / DELETE — TO authenticated — auth.uid() = user_id.
--
-- Règles à respecter après cette migration :
--   * Aucune policy anon / public / USING(true) / auth.role()=... ne doit
--     rester sur une table ressel_*. Toute policy `{public}`, `anon`,
--     `USING (true)` ou `user_id IS NULL OR ...` réintroduite est une
--     régression de sécurité.
--   * L'ingestion serveur (Edge Functions, ex. ressel-vinted-sync) reste le
--     SEUL chemin autorisé pour écrire des lignes avec un user_id explicite :
--     elle passe par le SERVICE ROLE, qui contourne le RLS. Le client
--     `authenticated` ne peut écrire que ses propres lignes
--     (WITH CHECK auth.uid() = user_id).
--
-- Idempotente : peut être rejouée sans effet de bord.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 0) Policies {public} historiques de ressel_wishlist_searches -----------------
--    (balayées à nouveau par l'étape 3, supprimées explicitement ici car
--     c'est la seule wishlist encore en `{public}` + auth.role() dans le dump).
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated read ressel_wishlist_searches"   ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated insert ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated update ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated delete ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can read ressel_wishlist_searches"   ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can insert ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can update ressel_wishlist_searches" ON public.ressel_wishlist_searches;
DROP POLICY IF EXISTS "Authenticated users can delete ressel_wishlist_searches" ON public.ressel_wishlist_searches;

-- -----------------------------------------------------------------------------
-- 1) Ajout de user_id aux 4 tables wishlist ------------------------------------
--    Colonne ajoutée nullable d'abord : DEFAULT auth.uid() est évalué à NULL
--    sans JWT (Management API), donc un `ADD COLUMN ... NOT NULL` échouerait
--    si la table contient des lignes. L'étape 2 supprime ces lignes ownerless
--    puis pose le NOT NULL (et la FK), y compris pour ces 4 tables.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'ressel_wishlist_brands',
    'ressel_wishlist_deals',
    'ressel_wishlist_items',
    'ressel_wishlist_searches'
  ] LOOP
    EXECUTE format(
      'alter table public.%I add column if not exists user_id uuid default auth.uid()',
      t);
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 2) Propriété obligatoire sur TOUTES les tables ressel_* ayant user_id --------
--    DELETE des lignes ownerless, SET NOT NULL, puis FK auth.users ON DELETE
--    CASCADE si absente. Le DELETE ne touche que `user_id IS NULL` : les données
--    démo des tables déjà NOT NULL (ex. ressel_subscription_plans) sont conservées.
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  r record;
  fk_exists boolean;
BEGIN
  FOR r IN
    SELECT c.table_name::text AS table_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.table_name::text ~ '^ressel_'
      AND c.column_name = 'user_id'
      -- Les vues (ex. ressel_margins, ressel_monthly_revenue) exposent aussi
      -- user_id dans information_schema.columns : ALTER COLUMN SET NOT NULL
      -- échoue dessus (42809). On ne touche que les tables de base.
      AND EXISTS (
        SELECT 1 FROM information_schema.tables t
        WHERE t.table_schema = 'public'
          AND t.table_name = c.table_name
          AND t.table_type = 'BASE TABLE'
      )
    ORDER BY c.table_name
  LOOP
    -- 2a. Suppression des données sans propriétaire (jamais de réattribution).
    EXECUTE format('delete from public.%I where user_id is null', r.table_name);

    -- 2b. Propriété obligatoire.
    EXECUTE format('alter table public.%I alter column user_id set not null', r.table_name);

    -- 2c. FK vers auth.users(id) ON DELETE CASCADE si elle n'existe pas déjà
    --     (les tables de 00005 ont déjà cette FK : elle est détectée et conservée).
    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint k
      WHERE k.conrelid = format('%I.%I', 'public', r.table_name)::regclass
        AND k.contype = 'f'
        AND k.confrelid = 'auth.users'::regclass
        AND EXISTS (
          SELECT 1
          FROM unnest(k.conkey) AS x(attnum)
          JOIN pg_attribute a
            ON a.attrelid = k.conrelid
           AND a.attnum = x.attnum
          WHERE a.attname = 'user_id'
        )
    ) INTO fk_exists;

    IF NOT fk_exists THEN
      EXECUTE format(
        'alter table public.%I add constraint %I foreign key (user_id) references auth.users(id) on delete cascade',
        r.table_name,
        r.table_name || '_user_id_fkey');
    END IF;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 3) RLS : suppression de TOUTES les policies puis 4 policies canoniques ------
--    39 tables ressel_* du dump (35 + 4 wishlist). Le balayage pg_policies
--    supprime chaque policy par son nom réel, quelle que soit son ancienne
--    formulation ({public}, anon, USING(true), auth.role(), IS NULL OR ...).
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  tables text[] := ARRAY[
    'ressel_affiliate_referrals',
    'ressel_affiliates',
    'ressel_ai_descriptions',
    'ressel_alerts',
    'ressel_bank_transactions',
    'ressel_chatbot_messages',
    'ressel_clients',
    'ressel_competitors',
    'ressel_coupons',
    'ressel_ecommerce_connectors',
    'ressel_margin_by_platform',
    'ressel_newsletter_campaigns',
    'ressel_notification_rules',
    'ressel_orders',
    'ressel_payment_transactions',
    'ressel_platform_connections',
    'ressel_platform_revenue',
    'ressel_pricing_suggestions',
    'ressel_product_reviews',
    'ressel_products',
    'ressel_purchase_order_items',
    'ressel_purchase_orders',
    'ressel_repricing_rules',
    'ressel_returns',
    'ressel_revenue_monthly',
    'ressel_shipments',
    'ressel_shipping_zones',
    'ressel_stock_forecasts',
    'ressel_subscription_plans',
    'ressel_suppliers',
    'ressel_support_chatbots',
    'ressel_tax_reports',
    'ressel_vat_rates',
    'ressel_warehouse_stock',
    'ressel_warehouses',
    'ressel_wishlist_brands',
    'ressel_wishlist_deals',
    'ressel_wishlist_items',
    'ressel_wishlist_searches'
  ];
  drop_statements text[];
  stmt text;
  t text;
BEGIN
  -- 3a. Matérialisation des DROP avant exécution (catalogue pg_policies lu une
  --     seule fois, puis parcours : pas de curseur invalidé par les DDL).
  SELECT COALESCE(
           array_agg(format('drop policy %I on public.%I', p.policyname, p.tablename)),
           ARRAY[]::text[]
         )
  INTO drop_statements
  FROM pg_policies p
  WHERE p.schemaname = 'public'
    AND p.tablename::text = ANY(tables);

  FOREACH stmt IN ARRAY drop_statements LOOP
    EXECUTE stmt;
  END LOOP;

  -- 3b. Recréation des 4 policies strictement privées par table.
  FOREACH t IN ARRAY tables LOOP
    EXECUTE format('alter table public.%I enable row level security', t);

    -- Défense en profondeur : plus aucun accès anon / PUBLIC sur ces tables.
    EXECUTE format('revoke all on public.%I from anon, public', t);
    EXECUTE format('grant select, insert, update, delete on public.%I to authenticated', t);

    EXECUTE format(
      'create policy %I on public.%I for select to authenticated using (auth.uid() = user_id)',
      'Users can read own ' || t, t);

    EXECUTE format(
      'create policy %I on public.%I for insert to authenticated with check (auth.uid() = user_id)',
      'Users can insert own ' || t, t);

    EXECUTE format(
      'create policy %I on public.%I for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      'Users can update own ' || t, t);

    EXECUTE format(
      'create policy %I on public.%I for delete to authenticated using (auth.uid() = user_id)',
      'Users can delete own ' || t, t);
  END LOOP;
END $$;

COMMIT;
