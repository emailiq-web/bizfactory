-- Ressel Wishlist Tracker - follow Vinted favorites with price & status alerts

-- ===== WISHLIST BRANDS (marques suivies) =====
CREATE TABLE IF NOT EXISTS public.ressel_wishlist_brands (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  logo TEXT NOT NULL DEFAULT '',
  item_count INTEGER NOT NULL DEFAULT 0,
  min_price DECIMAL(10,2),
  max_price DECIMAL(10,2),
  tracked BOOLEAN NOT NULL DEFAULT true,
  auto_detected BOOLEAN NOT NULL DEFAULT false,
  last_deal_price DECIMAL(10,2),
  last_deal_found TIMESTAMPTZ,
  last_checked TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wishlist_brands_tracked ON public.ressel_wishlist_brands(tracked) WHERE tracked = true;

-- ===== WISHLIST ITEMS (favoris Vinted suivis) =====
CREATE TABLE IF NOT EXISTS public.ressel_wishlist_items (
  id TEXT PRIMARY KEY,                      -- "vint_fav_{itemId}"
  item_id TEXT NOT NULL,                    -- Vinted item ID (raw)
  title TEXT NOT NULL DEFAULT '',
  image TEXT NOT NULL DEFAULT '⭐',
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  original_price DECIMAL(10,2),            -- prix au moment de l'ajout
  lowest_price DECIMAL(10,2),              -- prix le plus bas observé
  currency TEXT NOT NULL DEFAULT 'EUR',
  platform TEXT NOT NULL DEFAULT 'Vinted',
  seller_name TEXT NOT NULL DEFAULT '',
  seller_id TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'disponible' CHECK (status IN ('disponible', 'vendu', 'supprimé', 'indisponible')),
  category TEXT NOT NULL DEFAULT '',
  size TEXT NOT NULL DEFAULT '',
  brand TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL DEFAULT '',
  last_checked TIMESTAMPTZ NOT NULL DEFAULT now(),
  price_dropped BOOLEAN NOT NULL DEFAULT false,
  price_drop_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== WISHLIST SEARCH QUERIES (recherches sauvegardées pour alerte similaire) =====
CREATE TABLE IF NOT EXISTS public.ressel_wishlist_searches (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  query TEXT NOT NULL,                      -- texte de recherche
  category_id TEXT NOT NULL DEFAULT '',
  size_ids TEXT[] NOT NULL DEFAULT '{}',
  brand_ids TEXT[] NOT NULL DEFAULT '{}',
  min_price DECIMAL(10,2),
  max_price DECIMAL(10,2),
  platform TEXT NOT NULL DEFAULT 'Vinted',
  last_checked TIMESTAMPTZ NOT NULL DEFAULT now(),
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== WISHLIST FOUND DEALS (bonnes affaires détectées) =====
CREATE TABLE IF NOT EXISTS public.ressel_wishlist_deals (
  id TEXT PRIMARY KEY,
  wishlist_item_id TEXT REFERENCES public.ressel_wishlist_items(id) ON DELETE CASCADE,
  search_id TEXT REFERENCES public.ressel_wishlist_searches(id) ON DELETE CASCADE,
  matched_item_id TEXT NOT NULL,            -- Vinted item ID
  matched_item_title TEXT NOT NULL DEFAULT '',
  matched_item_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  matched_item_url TEXT NOT NULL DEFAULT '',
  matched_item_image TEXT NOT NULL DEFAULT '',
  price_difference DECIMAL(10,2) NOT NULL DEFAULT 0,  -- combien moins cher
  similarity_score DECIMAL(5,2) NOT NULL DEFAULT 0,   -- 0-100
  notified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_wishlist_items_status ON public.ressel_wishlist_items(status);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_last_checked ON public.ressel_wishlist_items(last_checked);
CREATE INDEX IF NOT EXISTS idx_wishlist_items_price_drop ON public.ressel_wishlist_items(price_dropped) WHERE price_dropped = true;
CREATE INDEX IF NOT EXISTS idx_wishlist_deals_item ON public.ressel_wishlist_deals(wishlist_item_id);
CREATE INDEX IF NOT EXISTS idx_wishlist_deals_notified ON public.ressel_wishlist_deals(notified) WHERE notified = false;

-- RLS
ALTER TABLE IF EXISTS public.ressel_wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_wishlist_searches ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_wishlist_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_wishlist_brands ENABLE ROW LEVEL SECURITY;

-- ===== POLICIES =====
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'ressel_wishlist_items', 'ressel_wishlist_searches', 'ressel_wishlist_deals', 'ressel_wishlist_brands'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables
  LOOP
    EXECUTE format('
      DROP POLICY IF EXISTS "Authenticated users can read %s" ON public.%I;
      CREATE POLICY "Authenticated users can read %s"
        ON public.%I FOR SELECT
        USING (auth.role() = ''authenticated'');
    ', tbl, tbl, tbl, tbl);
    EXECUTE format('
      DROP POLICY IF EXISTS "Authenticated users can insert %s" ON public.%I;
      CREATE POLICY "Authenticated users can insert %s"
        ON public.%I FOR INSERT
        WITH CHECK (auth.role() = ''authenticated'');
    ', tbl, tbl, tbl, tbl);
    EXECUTE format('
      DROP POLICY IF EXISTS "Authenticated users can update %s" ON public.%I;
      CREATE POLICY "Authenticated users can update %s"
        ON public.%I FOR UPDATE
        USING (auth.role() = ''authenticated'');
    ', tbl, tbl, tbl, tbl);
    EXECUTE format('
      DROP POLICY IF EXISTS "Authenticated users can delete %s" ON public.%I;
      CREATE POLICY "Authenticated users can delete %s"
        ON public.%I FOR DELETE
        USING (auth.role() = ''authenticated'');
    ', tbl, tbl, tbl, tbl);
  END LOOP;
END $$;
