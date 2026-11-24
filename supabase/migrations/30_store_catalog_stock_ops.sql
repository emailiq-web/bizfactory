-- =============================================================
-- 30_store_catalog_stock_ops.sql
-- Section 6 (local, NON APPLIQUÉE sans confirmation) :
-- - écritures catalogue côté serveur (création / modification /
--   archivage) sans suppression dure ;
-- - import CSV idempotent + déduplication ;
-- - transition de statut commande propriétaire + réapprovisionnement
--   idempotent quand une commande PAYÉE est annulée/remboursée.
--
-- Idempotent. À appliquer après 22_tenant_hardening.sql.
-- =============================================================

CREATE TABLE IF NOT EXISTS public.store_catalog_import_writes (
  idempotency_key TEXT PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  result JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_catalog_import_writes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.store_catalog_import_writes FROM public, anon, authenticated;

-- Journal idempotent de réapprovisionnement (annulation/remboursement payé).
CREATE TABLE IF NOT EXISTS public.store_order_stock_releases (
  order_id UUID PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_order_stock_releases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.store_order_stock_releases FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.restock_store_order(p_order_id UUID, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%rowtype;
  v_reason TEXT := btrim(coalesce(p_reason, ''));
  v_item JSONB;
  v_pid UUID;
  v_qty INTEGER;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_restocked JSONB := '[]'::jsonb;
BEGIN
  IF p_order_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_found');
  END IF;
  IF v_reason = '' THEN v_reason := 'restock'; END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_found');
  END IF;

  -- Déjà réapprovisionné : idempotent.
  IF EXISTS (SELECT 1 FROM public.store_order_stock_releases r WHERE r.order_id = p_order_id) THEN
    RETURN jsonb_build_object('ok', true, 'reused', true, 'order_id', p_order_id);
  END IF;

  -- On ne réapprovisionne que les commandes payées (annulation/remboursement après paiement).
  IF coalesce(v_order.payment_status, 'pending') <> 'paid' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_paid');
  END IF;

  FOR v_item IN
    SELECT value FROM jsonb_array_elements(coalesce(v_order.items, '[]'::jsonb))
  LOOP
    BEGIN v_pid := (v_item->>'product_id')::uuid; EXCEPTION WHEN others THEN v_pid := NULL; END;
    BEGIN v_qty := GREATEST(coalesce((v_item->>'quantity')::integer, 0), 0); EXCEPTION WHEN others THEN v_qty := 0; END;
    IF v_pid IS NULL OR v_qty <= 0 THEN CONTINUE; END IF;
    IF v_pid::text = ANY(v_seen) THEN CONTINUE; END IF;
    v_seen := array_append(v_seen, v_pid::text);

    UPDATE public.products
    SET stock = coalesce(stock, 0) + v_qty,
        updated_at = now()
    WHERE id = v_pid AND store_id = v_order.store_id;

    IF FOUND THEN
      v_restocked := v_restocked || jsonb_build_array(jsonb_build_object('product_id', v_pid, 'quantity', v_qty));
    END IF;
  END LOOP;

  INSERT INTO public.store_order_stock_releases (order_id, store_id, reason, items)
  VALUES (p_order_id, v_order.store_id, v_reason, v_restocked)
  ON CONFLICT (order_id) DO NOTHING;

  -- Conflit concurrent = quelqu'un a déjà réapprovisionné.
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'reused', true, 'order_id', p_order_id);
  END IF;

  RETURN jsonb_build_object('ok', true, 'reused', false, 'order_id', p_order_id, 'items', v_restocked);
END;
$$;

-- Résolution par référence paiement Stripe (webhook remboursement).
CREATE OR REPLACE FUNCTION public.restock_store_order_by_payment(p_payment_id TEXT, p_reason TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id UUID;
  v_reason TEXT := btrim(coalesce(p_reason, 'refund'));
BEGIN
  IF btrim(coalesce(p_payment_id, '')) = '' THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'missing_payment_id');
  END IF;

  SELECT id INTO v_order_id
  FROM public.orders
  WHERE stripe_payment_id = p_payment_id
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_order_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'order_not_found');
  END IF;

  RETURN public.restock_store_order(v_order_id, v_reason);
END;
$$;

CREATE OR REPLACE FUNCTION public.transition_store_order(p_order_id UUID, p_status TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_order public.orders%rowtype;
  v_status TEXT := lower(btrim(coalesce(p_status, '')));
  v_allowed CONSTANT TEXT[] := ARRAY['pending','confirmed','shipped','delivered','cancelled','refunded'];
  v_restock JSONB := NULL;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF NOT (v_status = ANY(v_allowed)) THEN RAISE EXCEPTION 'invalid_status'; END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'order_not_found'; END IF;
  IF NOT public.can_access_store(v_order.store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;

  -- Transition no-op.
  IF coalesce(v_order.status, '') = v_status THEN
    RETURN jsonb_build_object('ok', true, 'reused', true, 'order', to_jsonb(v_order), 'restock', NULL);
  END IF;

  -- Ne pas masquer un remboursement réel : "refunded" seulement si le paiement est déjà refunded.
  IF v_status = 'refunded' AND coalesce(v_order.payment_status, '') <> 'refunded' THEN
    RAISE EXCEPTION 'refund_not_confirmed';
  END IF;

  -- Commande payée annulée/remboursée => réapprovisionnement idempotent.
  IF coalesce(v_order.payment_status, '') = 'paid' AND v_status IN ('cancelled', 'refunded') THEN
    v_restock := public.restock_store_order(p_order_id, 'status:' || v_status);
  END IF;

  UPDATE public.orders
  SET status = v_status,
      updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  RETURN jsonb_build_object('ok', true, 'reused', false, 'order', to_jsonb(v_order), 'restock', v_restock);
END;
$$;

-- Création / modification produit (sans écriture directe navigateur).
CREATE OR REPLACE FUNCTION public.upsert_store_product(
  p_store_id UUID,
  p_product_id UUID,
  p_product JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_existing public.products%rowtype;
  v_name TEXT := btrim(coalesce(p_product->>'name', ''));
  v_status TEXT := lower(btrim(coalesce(p_product->>'status', 'draft')));
  v_price NUMERIC;
  v_stock INTEGER;
  v_cost NUMERIC;
  v_compare NUMERIC;
  v_low INTEGER;
  v_weight NUMERIC;
  v_sku TEXT;
  v_saved public.products%rowtype;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF p_store_id IS NULL THEN RAISE EXCEPTION 'invalid_catalog'; END IF;
  IF NOT public.can_access_store(p_store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;
  IF v_name = '' OR length(v_name) > 160 THEN RAISE EXCEPTION 'invalid_catalog'; END IF;
  IF v_status NOT IN ('draft', 'active', 'archived') THEN RAISE EXCEPTION 'invalid_catalog'; END IF;

  BEGIN
    v_price := coalesce((p_product->>'price')::numeric, 0);
    v_stock := coalesce((p_product->>'stock')::integer, 0);
    v_cost := NULLIF(btrim(coalesce(p_product->>'cost_price', '')), '')::numeric;
    v_compare := NULLIF(btrim(coalesce(p_product->>'compare_at_price', '')), '')::numeric;
    v_low := NULLIF(btrim(coalesce(p_product->>'low_stock_threshold', '')), '')::integer;
    v_weight := NULLIF(btrim(coalesce(p_product->>'weight', '')), '')::numeric;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'invalid_catalog';
  END;

  IF v_price < 0 OR v_stock < 0 OR coalesce(v_cost, 0) < 0 OR coalesce(v_compare, 0) < 0 OR coalesce(v_low, 0) < 0 OR coalesce(v_weight, 0) < 0 THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  v_sku := btrim(coalesce(p_product->>'sku', ''));

  IF p_product_id IS NOT NULL THEN
    SELECT * INTO v_existing FROM public.products WHERE id = p_product_id FOR UPDATE;
    IF NOT FOUND OR v_existing.store_id <> p_store_id THEN RAISE EXCEPTION 'product_not_found'; END IF;
    IF NOT public.can_access_store(v_existing.store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;

    UPDATE public.products SET
      name = v_name,
      description = coalesce(p_product->>'description', ''),
      price = v_price,
      compare_at_price = v_compare,
      cost_price = v_cost,
      category = coalesce(nullif(btrim(coalesce(p_product->>'category', '')), ''), 'General'),
      image_url = nullif(btrim(coalesce(p_product->>'image_url', '')), ''),
      stock = v_stock,
      low_stock_threshold = v_low,
      sku = CASE WHEN v_sku = '' THEN coalesce(v_existing.sku, '') ELSE v_sku END,
      status = v_status,
      is_physical = coalesce((p_product->>'is_physical')::boolean, v_existing.is_physical, true),
      weight = v_weight,
      updated_at = now()
    WHERE id = p_product_id
    RETURNING * INTO v_saved;
  ELSE
    IF v_sku = '' THEN
      v_sku := substring(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g') from 1 for 24)
        || '-' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0');
    END IF;

    INSERT INTO public.products (
      store_id, name, description, price, compare_at_price, cost_price,
      category, image_url, stock, low_stock_threshold, sku, status,
      ai_generated, is_physical, weight, tags
    ) VALUES (
      p_store_id,
      v_name,
      coalesce(p_product->>'description', ''),
      v_price,
      v_compare,
      v_cost,
      coalesce(nullif(btrim(coalesce(p_product->>'category', '')), ''), 'General'),
      nullif(btrim(coalesce(p_product->>'image_url', '')), ''),
      v_stock,
      v_low,
      v_sku,
      v_status,
      false,
      coalesce((p_product->>'is_physical')::boolean, true),
      v_weight,
      '{}'::text[]
    ) RETURNING * INTO v_saved;
  END IF;

  RETURN jsonb_build_object('ok', true, 'product', to_jsonb(v_saved));
END;
$$;

-- Archivage (pas de suppression dure).
CREATE OR REPLACE FUNCTION public.archive_store_product(p_product_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_saved public.products%rowtype;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  UPDATE public.products p
  SET status = 'archived', updated_at = now()
  WHERE p.id = p_product_id
    AND public.can_access_store(p.store_id)
  RETURNING p.* INTO v_saved;
  IF NOT FOUND THEN RAISE EXCEPTION 'product_not_found'; END IF;
  RETURN jsonb_build_object('ok', true, 'product', to_jsonb(v_saved));
END;
$$;

-- Import CSV idempotent + déduplication (même boutique).
CREATE OR REPLACE FUNCTION public.import_store_products(
  p_store_id UUID,
  p_products JSONB,
  p_idempotency_key TEXT
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_key TEXT := btrim(coalesce(p_idempotency_key, ''));
  v_existing JSONB;
  v_item JSONB;
  v_name TEXT;
  v_sku TEXT;
  v_price NUMERIC;
  v_stock INTEGER;
  v_norm TEXT;
  v_seen TEXT[] := ARRAY[]::TEXT[];
  v_inserted JSONB := '[]'::jsonb;
  v_skipped INTEGER := 0;
  v_row public.products%rowtype;
  v_count INTEGER := 0;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'auth_required'; END IF;
  IF NOT public.can_access_store(p_store_id) THEN RAISE EXCEPTION 'catalog_access_denied'; END IF;
  IF length(v_key) < 8 OR length(v_key) > 128 OR v_key !~ '^[a-zA-Z0-9_-]+$' THEN
    RAISE EXCEPTION 'invalid_idempotency_key';
  END IF;
  IF jsonb_typeof(coalesce(p_products, '[]'::jsonb)) <> 'array' THEN RAISE EXCEPTION 'invalid_catalog'; END IF;

  SELECT result INTO v_existing FROM public.store_catalog_import_writes WHERE idempotency_key = v_key;
  IF FOUND THEN
    RETURN v_existing || jsonb_build_object('reused', true);
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_products)
  LOOP
    v_count := v_count + 1;
    EXIT WHEN v_count > 200;
    v_name := btrim(coalesce(v_item->>'name', ''));
    IF v_name = '' THEN CONTINUE; END IF;
    v_sku := btrim(coalesce(v_item->>'sku', ''));
    BEGIN
      v_price := coalesce((v_item->>'price')::numeric, 0);
      v_stock := GREATEST(coalesce((v_item->>'stock')::integer, 0), 0);
    EXCEPTION WHEN others THEN
      CONTINUE;
    END;
    IF v_price < 0 THEN CONTINUE; END IF;

    v_norm := lower(v_name) || '|' || lower(v_sku) || '|' || v_price::text;
    IF v_norm = ANY(v_seen) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;
    v_seen := array_append(v_seen, v_norm);

    -- Doublon existant dans la même boutique (nom identique, non archivé).
    IF EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.store_id = p_store_id
        AND lower(btrim(p.name)) = lower(v_name)
        AND coalesce(p.status, 'draft') <> 'archived'
    ) THEN
      v_skipped := v_skipped + 1;
      CONTINUE;
    END IF;

    INSERT INTO public.products (
      store_id, name, description, price, cost_price, compare_at_price,
      category, image_url, stock, low_stock_threshold, sku, status,
      ai_generated, is_physical, weight, tags
    ) VALUES (
      p_store_id,
      v_name,
      coalesce(v_item->>'description', ''),
      v_price,
      NULLIF(btrim(coalesce(v_item->>'cost_price', '')), '')::numeric,
      NULLIF(btrim(coalesce(v_item->>'compare_at_price', '')), '')::numeric,
      coalesce(nullif(btrim(coalesce(v_item->>'category', '')), ''), 'General'),
      nullif(btrim(coalesce(v_item->>'image_url', '')), ''),
      v_stock,
      NULLIF(btrim(coalesce(v_item->>'low_stock_threshold', '')), '')::integer,
      CASE WHEN v_sku = '' THEN substring(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g') from 1 for 24) || '-' || lpad(v_count::text, 3, '0') ELSE v_sku END,
      'draft',
      false,
      coalesce((v_item->>'is_physical')::boolean, true),
      NULLIF(btrim(coalesce(v_item->>'weight', '')), '')::numeric,
      '{}'::text[]
    ) RETURNING * INTO v_row;

    v_inserted := v_inserted || jsonb_build_array(to_jsonb(v_row));
  END LOOP;

  v_existing := jsonb_build_object(
    'ok', true,
    'reused', false,
    'inserted', v_inserted,
    'inserted_count', jsonb_array_length(v_inserted),
    'skipped_count', v_skipped
  );

  INSERT INTO public.store_catalog_import_writes (idempotency_key, store_id, user_id, result)
  VALUES (v_key, p_store_id, v_user, v_existing)
  ON CONFLICT (idempotency_key) DO NOTHING;

  RETURN v_existing;
END;
$$;

REVOKE ALL ON FUNCTION public.restock_store_order(UUID, TEXT) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.restock_store_order_by_payment(TEXT, TEXT) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.transition_store_order(UUID, TEXT) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.upsert_store_product(UUID, UUID, JSONB) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.archive_store_product(UUID) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.import_store_products(UUID, JSONB, TEXT) FROM public, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.transition_store_order(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_store_product(UUID, UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.archive_store_product(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.import_store_products(UUID, JSONB, TEXT) TO authenticated;
-- restock_store_order* est interne/service (pas exposé aux clients).
