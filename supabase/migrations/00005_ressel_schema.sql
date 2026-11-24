-- Ressel Module - Full Schema (empty tables, ready for real data)

-- ===== RESSEL ORDERS =====
CREATE TABLE IF NOT EXISTS public.ressel_orders (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  product TEXT NOT NULL,
  customer TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  profit DECIMAL(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'en attente' CHECK (status IN ('livré', 'expédié', 'en attente', 'remboursé')),
  platform TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL PRODUCTS =====
CREATE TABLE IF NOT EXISTS public.ressel_products (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '📦',
  cost_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  sell_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  platform TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'actif' CHECK (status IN ('actif', 'rupture', 'archivé')),
  margin DECIMAL(5,2) NOT NULL DEFAULT 0,
  added_date TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL SUPPLIERS =====
CREATE TABLE IF NOT EXISTS public.ressel_suppliers (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL,
  logo TEXT NOT NULL DEFAULT '',
  contact TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  categories TEXT[] NOT NULL DEFAULT '{}',
  lead_time TEXT NOT NULL DEFAULT '',
  min_order INTEGER NOT NULL DEFAULT 0,
  payment_terms TEXT NOT NULL DEFAULT '',
  rating DECIMAL(3,1) NOT NULL DEFAULT 0,
  total_orders INTEGER NOT NULL DEFAULT 0,
  total_spent DECIMAL(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'actif' CHECK (status IN ('actif', 'inactif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL SHIPMENTS =====
CREATE TABLE IF NOT EXISTS public.ressel_shipments (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  carrier TEXT NOT NULL DEFAULT '',
  carrier_logo TEXT NOT NULL DEFAULT '',
  tracking_number TEXT NOT NULL DEFAULT '',
  product TEXT NOT NULL DEFAULT '',
  destination TEXT NOT NULL DEFAULT '',
  weight TEXT NOT NULL DEFAULT '',
  cost DECIMAL(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'en préparation' CHECK (status IN ('en préparation', 'expédié', 'en transit', 'livré', 'retardé')),
  estimated_date TEXT NOT NULL DEFAULT '',
  actual_date TEXT,
  origin TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL RETURNS =====
CREATE TABLE IF NOT EXISTS public.ressel_returns (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  order_id TEXT NOT NULL,
  product TEXT NOT NULL DEFAULT '',
  customer TEXT NOT NULL DEFAULT '',
  reason TEXT NOT NULL DEFAULT '',
  amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'en attente' CHECK (status IN ('en attente', 'approuvé', 'remboursé', 'refusé')),
  condition TEXT NOT NULL DEFAULT '',
  date_requested TEXT NOT NULL DEFAULT '',
  date_processed TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL CLIENTS =====
CREATE TABLE IF NOT EXISTS public.ressel_clients (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  total_orders INTEGER NOT NULL DEFAULT 0,
  total_spent DECIMAL(10,2) NOT NULL DEFAULT 0,
  last_order TEXT NOT NULL DEFAULT '',
  joined_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'nouveau' CHECK (status IN ('régulier', 'nouveau', 'fidèle', 'perdu')),
  favorite_platform TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL ALERTS IA =====
CREATE TABLE IF NOT EXISTS public.ressel_alerts (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  type TEXT NOT NULL CHECK (type IN ('opportunité', 'baisse_prix', 'rupture', 'info')),
  message TEXT NOT NULL DEFAULT '',
  product TEXT NOT NULL DEFAULT '',
  date TEXT NOT NULL DEFAULT '',
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL NOTIFICATION RULES =====
CREATE TABLE IF NOT EXISTS public.ressel_notification_rules (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT '',
  condition TEXT NOT NULL DEFAULT '',
  enabled BOOLEAN NOT NULL DEFAULT true,
  channel TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL PLATFORM CONNECTIONS =====
CREATE TABLE IF NOT EXISTS public.ressel_platform_connections (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL,
  logo TEXT NOT NULL DEFAULT '',
  connected BOOLEAN NOT NULL DEFAULT false,
  email TEXT NOT NULL DEFAULT '',
  sync_status TEXT NOT NULL DEFAULT 'disconnected',
  last_sync TEXT NOT NULL DEFAULT '',
  total_listings INTEGER NOT NULL DEFAULT 0,
  total_sales INTEGER NOT NULL DEFAULT 0,
  api_calls_used INTEGER NOT NULL DEFAULT 0,
  api_calls_limit INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL MONTHLY REVENUE =====
CREATE TABLE IF NOT EXISTS public.ressel_revenue_monthly (
  month TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
  profit DECIMAL(12,2) NOT NULL DEFAULT 0,
  orders INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL TAX REPORTS =====
CREATE TABLE IF NOT EXISTS public.ressel_tax_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  period TEXT NOT NULL,
  gross_revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
  commission_fees DECIMAL(10,2) NOT NULL DEFAULT 0,
  shipping_costs DECIMAL(10,2) NOT NULL DEFAULT 0,
  product_costs DECIMAL(12,2) NOT NULL DEFAULT 0,
  net_profit DECIMAL(12,2) NOT NULL DEFAULT 0,
  estimated_tva DECIMAL(10,2) NOT NULL DEFAULT 0,
  estimated_social_charges DECIMAL(10,2) NOT NULL DEFAULT 0,
  estimated_income_tax DECIMAL(10,2) NOT NULL DEFAULT 0,
  net_after_tax DECIMAL(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL PRICING SUGGESTIONS =====
CREATE TABLE IF NOT EXISTS public.ressel_pricing_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  product TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '📦',
  current_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  suggested_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  min_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  max_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  confidence DECIMAL(5,2) NOT NULL DEFAULT 0,
  trend TEXT NOT NULL DEFAULT '📈',
  reason TEXT NOT NULL DEFAULT '',
  demand TEXT NOT NULL DEFAULT '',
  seasonality TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL COMPETITOR ANALYSIS =====
CREATE TABLE IF NOT EXISTS public.ressel_competitors (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  platform TEXT NOT NULL,
  product TEXT NOT NULL,
  competitor_name TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  shipping DECIMAL(10,2) NOT NULL DEFAULT 0,
  rating DECIMAL(3,1) NOT NULL DEFAULT 0,
  reviews INTEGER NOT NULL DEFAULT 0,
  seller_rank TEXT NOT NULL DEFAULT '',
  last_updated TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL STOCK FORECASTS =====
CREATE TABLE IF NOT EXISTS public.ressel_stock_forecasts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  product TEXT NOT NULL,
  image TEXT NOT NULL DEFAULT '📦',
  current_stock INTEGER NOT NULL DEFAULT 0,
  reorder_point INTEGER NOT NULL DEFAULT 0,
  optimal_stock INTEGER NOT NULL DEFAULT 0,
  monthly_sales INTEGER NOT NULL DEFAULT 0,
  lead_time_days INTEGER NOT NULL DEFAULT 0,
  days_until_stockout INTEGER,
  suggested_order INTEGER NOT NULL DEFAULT 0,
  urgency TEXT NOT NULL DEFAULT 'basse' CHECK (urgency IN ('critique', 'haute', 'moyenne', 'basse')),
  supplier TEXT NOT NULL DEFAULT '',
  last_restock TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL MARGIN BY PLATFORM =====
CREATE TABLE IF NOT EXISTS public.ressel_margin_by_platform (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  platform TEXT NOT NULL,
  gross_revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
  commission_rate DECIMAL(3,2) NOT NULL DEFAULT 0,
  commission_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  shipping_cost DECIMAL(10,2) NOT NULL DEFAULT 0,
  fees DECIMAL(10,2) NOT NULL DEFAULT 0,
  net_revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
  cost_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  gross_profit DECIMAL(10,2) NOT NULL DEFAULT 0,
  net_margin DECIMAL(5,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL PLATFORM REVENUE =====
CREATE TABLE IF NOT EXISTS public.ressel_platform_revenue (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL,
  revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
  profit DECIMAL(12,2) NOT NULL DEFAULT 0,
  change TEXT NOT NULL DEFAULT '+0%',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL SUBSCRIPTION PLANS =====
CREATE TABLE IF NOT EXISTS public.ressel_subscription_plans (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  name TEXT NOT NULL,
  price DECIMAL(8,2) NOT NULL DEFAULT 0,
  period TEXT NOT NULL DEFAULT '/mois',
  features TEXT[] NOT NULL DEFAULT '{}',
  popular BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== INDEXES =====
CREATE INDEX IF NOT EXISTS idx_ressel_orders_user ON public.ressel_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_ressel_products_user ON public.ressel_products(user_id);
CREATE INDEX IF NOT EXISTS idx_ressel_suppliers_user ON public.ressel_suppliers(user_id);
CREATE INDEX IF NOT EXISTS idx_ressel_shipments_user ON public.ressel_shipments(user_id);
CREATE INDEX IF NOT EXISTS idx_ressel_returns_user ON public.ressel_returns(user_id);
CREATE INDEX IF NOT EXISTS idx_ressel_clients_user ON public.ressel_clients(user_id);
CREATE INDEX IF NOT EXISTS idx_ressel_alerts_user ON public.ressel_alerts(user_id);
CREATE INDEX IF NOT EXISTS idx_ressel_orders_date ON public.ressel_orders(date DESC);
CREATE INDEX IF NOT EXISTS idx_ressel_orders_status ON public.ressel_orders(status);
CREATE INDEX IF NOT EXISTS idx_ressel_products_status ON public.ressel_products(status);
CREATE INDEX IF NOT EXISTS idx_ressel_alerts_read ON public.ressel_alerts(read);
CREATE INDEX IF NOT EXISTS idx_ressel_returns_status ON public.ressel_returns(status);
CREATE INDEX IF NOT EXISTS idx_ressel_clients_status ON public.ressel_clients(status);

-- ===== ROW LEVEL SECURITY =====
ALTER TABLE IF EXISTS public.ressel_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_shipments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_notification_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_platform_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_revenue_monthly ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_tax_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_pricing_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_competitors ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_stock_forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_margin_by_platform ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_platform_revenue ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.ressel_subscription_plans ENABLE ROW LEVEL SECURITY;

-- ===== POLICIES (per-user isolation) =====
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'ressel_orders', 'ressel_products', 'ressel_suppliers', 'ressel_shipments',
    'ressel_returns', 'ressel_clients', 'ressel_alerts', 'ressel_notification_rules',
    'ressel_platform_connections', 'ressel_revenue_monthly', 'ressel_tax_reports',
    'ressel_pricing_suggestions', 'ressel_competitors', 'ressel_stock_forecasts',
    'ressel_margin_by_platform', 'ressel_platform_revenue', 'ressel_subscription_plans'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables
  LOOP
    EXECUTE format('
      DROP POLICY IF EXISTS "Users can read own %s" ON public.%I;
      CREATE POLICY "Users can read own %s"
        ON public.%I FOR SELECT
        USING (auth.uid() = user_id);
    ', tbl, tbl, tbl, tbl);
    EXECUTE format('
      DROP POLICY IF EXISTS "Users can insert own %s" ON public.%I;
      CREATE POLICY "Users can insert own %s"
        ON public.%I FOR INSERT
        WITH CHECK (auth.uid() = user_id);
    ', tbl, tbl, tbl, tbl);
    EXECUTE format('
      DROP POLICY IF EXISTS "Users can update own %s" ON public.%I;
      CREATE POLICY "Users can update own %s"
        ON public.%I FOR UPDATE
        USING (auth.uid() = user_id);
    ', tbl, tbl, tbl, tbl);
    EXECUTE format('
      DROP POLICY IF EXISTS "Users can delete own %s" ON public.%I;
      CREATE POLICY "Users can delete own %s"
        ON public.%I FOR DELETE
        USING (auth.uid() = user_id);
    ', tbl, tbl, tbl, tbl);
  END LOOP;
END $$;

-- Grant minimal necessary permissions (no anon access to tables)
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
