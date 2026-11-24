-- =============================================================
-- 16_store_catalog.sql
-- Création du catalogue (boutique + produits) en une seule
-- opération serveur atomique. Le navigateur ne doit plus écrire
-- directement dans `stores` / `products` avec des identifiants
-- fabriqués côté client.
--
-- Idempotent. À appliquer après 00001_initial_schema.sql.
-- =============================================================

-- Journal d'idempotence : une clé de brief ne peut produire qu'un
-- seul catalogue. En cas d'erreur, la transaction entière est
-- annulée, y compris cette ligne : un nouvel essai peut réessayer.
CREATE TABLE IF NOT EXISTS public.store_catalog_writes (
  idempotency_key TEXT PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.store_catalog_writes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.store_catalog_writes FROM public, anon, authenticated;

-- -------------------------------------------------------------
-- save_store_catalog : insère boutique + produits ou retourne le
-- catalogue réellement enregistré lors d'une reprise.
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_store_catalog(
  p_idempotency_key TEXT,
  p_store JSONB,
  p_products JSONB
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_key TEXT := btrim(coalesce(p_idempotency_key, ''));
  v_store_id UUID;
  v_existing_id UUID;
  v_name TEXT;
  v_slug_base TEXT;
  v_slug TEXT;
  v_suffix INTEGER := 1;
  v_item JSONB;
  v_item_name TEXT;
  v_item_price NUMERIC;
  v_item_stock INTEGER;
  v_index INTEGER := 0;
  v_max_products CONSTANT INTEGER := 50;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;

  IF length(v_key) < 12 OR length(v_key) > 128 OR v_key !~ '^[a-zA-Z0-9_-]+$' THEN
    RAISE EXCEPTION 'invalid_idempotency_key';
  END IF;

  -- Reprise : on ne recrée rien, on relit ce qui a réellement été écrit.
  SELECT store_id INTO v_existing_id
  FROM public.store_catalog_writes
  WHERE idempotency_key = v_key;

  IF v_existing_id IS NOT NULL THEN
    SELECT id INTO v_store_id
    FROM public.stores
    WHERE id = v_existing_id AND user_id = v_user;

    IF v_store_id IS NULL THEN
      RAISE EXCEPTION 'catalog_access_denied';
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'reused', true,
      'store', (SELECT to_jsonb(s) FROM public.stores s WHERE s.id = v_store_id),
      'products', (
        SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id), '[]'::jsonb)
        FROM public.products p WHERE p.store_id = v_store_id
      )
    );
  END IF;

  v_name := btrim(coalesce(p_store->>'name', ''));
  IF v_name = '' OR length(v_name) > 120 THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  IF jsonb_typeof(coalesce(p_products, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  IF jsonb_array_length(p_products) = 0 OR jsonb_array_length(p_products) > v_max_products THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  -- Validation complète avant la moindre écriture.
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_products)
  LOOP
    v_index := v_index + 1;
    v_item_name := btrim(coalesce(v_item->>'name', ''));
    IF v_item_name = '' OR length(v_item_name) > 160 THEN
      RAISE EXCEPTION 'invalid_catalog';
    END IF;

    BEGIN
      v_item_price := (v_item->>'price')::numeric;
      v_item_stock := coalesce((v_item->>'stock')::integer, 0);
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'invalid_catalog';
    END;

    IF v_item_price IS NULL OR v_item_price < 0 OR v_item_stock < 0 OR v_item_stock > 1000000 THEN
      RAISE EXCEPTION 'invalid_catalog';
    END IF;
  END LOOP;

  -- Sous-domaine unique, généré côté base : pas de collision ni de
  -- dépendance à un identifiant inventé par le navigateur.
  v_slug_base := regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g');
  v_slug_base := btrim(v_slug_base, '-');
  IF v_slug_base = '' THEN
    v_slug_base := 'boutique';
  END IF;
  v_slug_base := substring(v_slug_base from 1 for 40);
  v_slug := v_slug_base;

  WHILE EXISTS (SELECT 1 FROM public.stores WHERE subdomain = v_slug) LOOP
    v_suffix := v_suffix + 1;
    v_slug := substring(v_slug_base from 1 for (40 - length(v_suffix::text))) || '-' || v_suffix::text;
  END LOOP;

  INSERT INTO public.stores (
    user_id, name, tagline, niche, description, logo_concept,
    primary_color, secondary_color, font_style, subdomain,
    pricing_strategy, target_audience, status, ai_generated
  ) VALUES (
    v_user, v_name,
    coalesce(p_store->>'tagline', ''),
    coalesce(p_store->>'niche', ''),
    coalesce(p_store->>'description', ''),
    coalesce(p_store->>'logo_concept', ''),
    coalesce(nullif(p_store->>'primary_color', ''), '#6366f1'),
    coalesce(nullif(p_store->>'secondary_color', ''), '#8b5cf6'),
    coalesce(nullif(p_store->>'font_style', ''), 'Inter'),
    v_slug,
    coalesce(p_store->>'pricing_strategy', ''),
    coalesce(p_store->>'target_audience', ''),
    'draft', true
  ) RETURNING id INTO v_store_id;

  v_index := 0;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_products)
  LOOP
    v_index := v_index + 1;
    INSERT INTO public.products (
      store_id, name, description, price, compare_at_price, category,
      image_url, stock, sku, status, ai_generated, is_physical, weight, tags
    ) VALUES (
      v_store_id,
      v_item->>'name',
      coalesce(v_item->>'description', ''),
      (v_item->>'price')::numeric,
      (v_item->>'compare_at_price')::numeric,
      coalesce(nullif(v_item->>'category', ''), 'General'),
      nullif(v_item->>'image_url', ''),
      coalesce((v_item->>'stock')::integer, 0),
      substring(regexp_replace(lower(v_item->>'name'), '[^a-z0-9]+', '-', 'g') from 1 for 24)
        || '-' || lpad(v_index::text, 3, '0'),
      'draft',
      coalesce((v_item->>'ai_generated')::boolean, true),
      coalesce((v_item->>'is_physical')::boolean, true),
      (v_item->>'weight')::numeric,
      coalesce(
        (SELECT array_agg(t::text) FROM jsonb_array_elements_text(coalesce(v_item->'tags', '[]'::jsonb)) t),
        '{}'::text[]
      )
    );
  END LOOP;

  INSERT INTO public.store_catalog_writes (idempotency_key, store_id, user_id)
  VALUES (v_key, v_store_id, v_user);

  RETURN jsonb_build_object(
    'ok', true,
    'reused', false,
    'store', (SELECT to_jsonb(s) FROM public.stores s WHERE s.id = v_store_id),
    'products', (
      SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.created_at, p.id), '[]'::jsonb)
      FROM public.products p WHERE p.store_id = v_store_id
    )
  );
END;
$$;

-- -------------------------------------------------------------
-- update_catalog_product_draft : ajuste prix/stock d'un produit
-- encore en brouillon. Le stock n'est pas mis à disposition avant
-- la publication vérifiée (étape suivante du parcours).
-- -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_catalog_product_draft(
  p_product_id UUID,
  p_price NUMERIC,
  p_stock INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user UUID := auth.uid();
  v_row JSONB;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'auth_required';
  END IF;
  IF p_price IS NULL OR p_price < 0 OR p_stock IS NULL OR p_stock < 0 THEN
    RAISE EXCEPTION 'invalid_catalog';
  END IF;

  UPDATE public.products p
  SET price = p_price, stock = p_stock, updated_at = now()
  WHERE p.id = p_product_id
    AND p.status = 'draft'
    AND EXISTS (SELECT 1 FROM public.stores s WHERE s.id = p.store_id AND s.user_id = v_user)
  RETURNING to_jsonb(p) INTO v_row;

  IF v_row IS NULL THEN
    RAISE EXCEPTION 'product_not_found';
  END IF;

  RETURN jsonb_build_object('ok', true, 'product', v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.save_store_catalog(TEXT, JSONB, JSONB) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.save_store_catalog(TEXT, JSONB, JSONB) TO authenticated;
REVOKE ALL ON FUNCTION public.update_catalog_product_draft(UUID, NUMERIC, INTEGER) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.update_catalog_product_draft(UUID, NUMERIC, INTEGER) TO authenticated;
