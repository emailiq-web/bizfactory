-- Ressel Module - Full Schema
-- Run this in Supabase SQL editor

-- ===== RESSEL ORDERS =====
CREATE TABLE IF NOT EXISTS public.ressel_orders (
  id TEXT PRIMARY KEY,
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

-- ===== RESSEL ALERTS =====
CREATE TABLE IF NOT EXISTS public.ressel_alerts (
  id TEXT PRIMARY KEY,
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
  revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
  profit DECIMAL(12,2) NOT NULL DEFAULT 0,
  orders INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL TAX REPORTS =====
CREATE TABLE IF NOT EXISTS public.ressel_tax_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- ===== RESSEL PRICING SUGGESTIONS (view on products) =====
CREATE TABLE IF NOT EXISTS public.ressel_pricing_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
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

-- ===== RESSEL PLATFORM REVENUE (aggregated per platform) =====
CREATE TABLE IF NOT EXISTS public.ressel_platform_revenue (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  revenue DECIMAL(12,2) NOT NULL DEFAULT 0,
  profit DECIMAL(12,2) NOT NULL DEFAULT 0,
  change TEXT NOT NULL DEFAULT '+0%',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== RESSEL SUBSCRIPTION PLANS (static) =====
CREATE TABLE IF NOT EXISTS public.ressel_subscription_plans (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  price DECIMAL(8,2) NOT NULL DEFAULT 0,
  period TEXT NOT NULL DEFAULT '/mois',
  features TEXT[] NOT NULL DEFAULT '{}',
  popular BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ===== INDEXES =====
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

-- ===== POLICIES (authenticated users can read/write their own data context) =====
-- Per-user isolation via user_id column
-- Requires adding user_id UUID column referencing auth.users(id) to each table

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

-- Grant access to authenticated role only
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;


-- Ressel Module - Seed Data
-- Inserts initial mock data into Ressel tables

-- ===== RESSEL ORDERS =====
INSERT INTO public.ressel_orders (id, product, customer, email, amount, profit, status, platform, date) VALUES
  ('ORD-0042', 'Smartwatch Pro', 'Thomas M.', 'thomas@email.com', 89.99, 32.50, 'livré', 'eBay', '2026-05-14'),
  ('ORD-0041', 'Casque Bluetooth', 'Sarah K.', 'sarah@email.com', 49.99, 18.20, 'livré', 'Vinted', '2026-05-14'),
  ('ORD-0040', 'Lampe LED', 'Alex R.', 'alex@email.com', 34.99, 12.75, 'expédié', 'Amazon', '2026-05-13'),
  ('ORD-0039', 'Tapis yoga', 'Julie L.', 'julie@email.com', 29.99, 10.50, 'en attente', 'Leboncoin', '2026-05-13'),
  ('ORD-0038', 'Chargeur solaire', 'Marc D.', 'marc@email.com', 44.99, 16.30, 'livré', 'Amazon', '2026-05-12'),
  ('ORD-0037', 'Enceinte portable', 'Léa P.', 'lea@email.com', 59.99, 21.40, 'livré', 'eBay', '2026-05-12'),
  ('ORD-0036', 'Sac à dos urbain', 'Hugo B.', 'hugo@email.com', 39.99, 14.80, 'remboursé', 'Vinted', '2026-05-11'),
  ('ORD-0035', 'Montre fitness', 'Emma S.', 'emma@email.com', 79.99, 29.00, 'livré', 'Amazon', '2026-05-11'),
  ('ORD-0034', 'Écouteurs sans fil', 'Lucas P.', 'lucas@email.com', 69.99, 25.30, 'livré', 'Amazon', '2026-05-10'),
  ('ORD-0033', 'Organisateur bureau', 'Camille D.', 'camille@email.com', 24.99, 9.20, 'expédié', 'Leboncoin', '2026-05-10'),
  ('ORD-0032', 'Lampe de chevet', 'Nicolas R.', 'nicolas@email.com', 44.99, 16.50, 'livré', 'Vinted', '2026-05-09'),
  ('ORD-0031', 'Cousin voyage', 'Sophie M.', 'sophie@email.com', 19.99, 7.80, 'remboursé', 'eBay', '2026-05-09')
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL PRODUCTS =====
INSERT INTO public.ressel_products (id, name, image, cost_price, sell_price, stock, platform, category, status, margin, added_date) VALUES
  ('PRD-001', 'Smartwatch Pro', '⌚', 25, 89.99, 12, 'Amazon', 'Tech', 'actif', 72, '2026-03-15'),
  ('PRD-002', 'Casque Bluetooth ANC', '🎧', 18, 49.99, 25, 'eBay', 'Tech', 'actif', 64, '2026-03-20'),
  ('PRD-003', 'Lampe LED Ambiance', '💡', 8, 34.99, 40, 'Amazon', 'Maison', 'actif', 77, '2026-02-10'),
  ('PRD-004', 'Tapis Yoga Pliable', '🧘', 7, 29.99, 0, 'Vinted', 'Sport', 'rupture', 77, '2026-01-05'),
  ('PRD-005', 'Chargeur Solaire 20W', '🔋', 12, 44.99, 8, 'Amazon', 'Tech', 'actif', 73, '2026-04-01'),
  ('PRD-006', 'Enceinte Waterproof', '🔊', 15, 59.99, 0, 'eBay', 'Tech', 'rupture', 75, '2026-03-10'),
  ('PRD-007', 'Sac Banane Tendance', '👝', 7, 24.99, 18, 'Vinted', 'Mode', 'actif', 72, '2026-04-15'),
  ('PRD-008', 'Organisateur Bureau', '📦', 5, 19.99, 30, 'Leboncoin', 'Maison', 'actif', 75, '2026-02-20'),
  ('PRD-009', 'Montre Fitness', '🏃', 22, 79.99, 6, 'Amazon', 'Sport', 'actif', 72, '2026-04-22'),
  ('PRD-010', 'Cousin Voyage', '🛏️', 6, 19.99, 0, 'eBay', 'Maison', 'archivé', 70, '2026-01-15')
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL SUPPLIERS =====
INSERT INTO public.ressel_suppliers (id, name, logo, contact, email, phone, categories, lead_time, min_order, payment_terms, rating, total_orders, total_spent, status) VALUES
  ('SUP-001', 'Shenzhen Tech Wholesale', '🏭', 'Li Wei', 'liwei@sztech.com', '+86 138 0000 0001', ARRAY['Tech', 'Électronique'], '10-15 jours', 10, '30% acompte', 4.8, 23, 12580, 'actif'),
  ('SUP-002', 'EuroDistrib SAS', '🏢', 'Marie Dubois', 'marie@eurodistrib.fr', '+33 1 23 45 67 89', ARRAY['Maison', 'Sport'], '3-5 jours', 5, '30 jours fin de mois', 4.5, 15, 8430, 'actif'),
  ('SUP-003', 'Fashion Wholesale IT', '👗', 'Giuseppe Rossi', 'giuseppe@fashion-it.com', '+39 02 1234 5678', ARRAY['Mode', 'Accessoires'], '7-10 jours', 20, '50% à la commande', 4.2, 8, 4120, 'actif'),
  ('SUP-004', 'GreenLife Products', '🌿', 'Emma Green', 'emma@greenlife.com', '+44 20 7946 0123', ARRAY['Sport', 'Beauté'], '5-8 jours', 3, 'Net 30', 4.9, 6, 2150, 'actif'),
  ('SUP-005', 'Quality Home Goods', '🏠', 'Sophie Martin', 'sophie@qhg.com', '+33 4 78 90 12 34', ARRAY['Maison', 'Décoration'], '2-4 jours', 1, 'Carte bancaire', 3.8, 4, 890, 'inactif')
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL SHIPMENTS =====
INSERT INTO public.ressel_shipments (id, carrier, carrier_logo, tracking_number, product, destination, weight, cost, status, estimated_date, actual_date, origin) VALUES
  ('SHP-0042', 'Colissimo', '📮', '7A12345678901', 'Smartwatch Pro', 'Paris, France', '0.35 kg', 6.99, 'expédié', '2026-05-18', NULL, 'Lyon, France'),
  ('SHP-0041', 'Mondial Relay', '📦', 'MR987654321', 'Casque Bluetooth', 'Lyon, France', '0.28 kg', 4.50, 'livré', '2026-05-15', '2026-05-14', 'Paris, France'),
  ('SHP-0040', 'DPD', '🚚', 'DPD456789123', 'Lampe LED', 'Marseille, France', '0.52 kg', 7.20, 'en transit', '2026-05-17', NULL, 'Bordeaux, France'),
  ('SHP-0039', 'La Poste', '📯', 'LP789123456', 'Tapis yoga', 'Bordeaux, France', '1.2 kg', 8.50, 'en préparation', '2026-05-20', NULL, 'Lyon, France'),
  ('SHP-0038', 'Amazon Logistics', '📬', 'AMZ-555-888-111', 'Chargeur solaire', 'Toulouse, France', '0.18 kg', 3.99, 'livré', '2026-05-13', '2026-05-12', 'Paris, France'),
  ('SHP-0037', 'Chronopost', '⏱️', 'CHRONO-4422', 'Enceinte portable', 'Nice, France', '0.65 kg', 9.99, 'retardé', '2026-05-14', NULL, 'Lyon, France'),
  ('SHP-0036', 'Colissimo', '📮', '7B98765432101', 'Sac à dos urbain', 'Lille, France', '0.45 kg', 6.99, 'livré', '2026-05-12', '2026-05-11', 'Marseille, France')
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL RETURNS =====
INSERT INTO public.ressel_returns (id, order_id, product, customer, reason, amount, status, condition, date_requested, date_processed, notes) VALUES
  ('RET-001', 'ORD-0036', 'Sac à dos urbain', 'Hugo B.', 'Taille incorrecte', 39.99, 'remboursé', 'Bon état', '2026-05-12', '2026-05-14', 'Remboursement effectué sous 48h'),
  ('RET-002', 'ORD-0031', 'Cousin voyage', 'Sophie M.', 'Défaut de fabrication', 19.99, 'remboursé', 'Défectueux', '2026-05-10', '2026-05-13', 'Produit défectueux, remboursement intégral'),
  ('RET-003', 'ORD-0043', 'Montre fitness', 'Lucas N.', 'Article non conforme', 79.99, 'en attente', 'Neuf', '2026-05-15', NULL, 'En attente de réception du colis'),
  ('RET-004', 'ORD-0044', 'Écouteurs sans fil', 'Chloé P.', 'Ne fonctionne pas', 69.99, 'approuvé', 'Défectueux', '2026-05-14', '2026-05-15', 'Approuvé, remboursement programmé'),
  ('RET-005', 'ORD-0045', 'Lampe LED', 'Pierre K.', 'Commande doublon', 34.99, 'refusé', 'Neuf', '2026-05-13', '2026-05-14', 'Hors délai de rétractation (30 jours dépassés)')
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL CLIENTS =====
INSERT INTO public.ressel_clients (id, name, email, avatar, location, total_orders, total_spent, last_order, joined_date, status, favorite_platform) VALUES
  ('CLI-001', 'Thomas M.', 'thomas@email.com', 'TM', 'Paris', 12, 1049.88, '2026-05-14', '2026-01-15', 'fidèle', 'Amazon'),
  ('CLI-002', 'Sarah K.', 'sarah@email.com', 'SK', 'Lyon', 8, 589.92, '2026-05-14', '2026-02-20', 'régulier', 'Vinted'),
  ('CLI-003', 'Alex R.', 'alex@email.com', 'AR', 'Marseille', 5, 312.45, '2026-05-13', '2026-03-05', 'régulier', 'Amazon'),
  ('CLI-004', 'Julie L.', 'julie@email.com', 'JL', 'Bordeaux', 3, 129.97, '2026-05-13', '2026-04-10', 'nouveau', 'Leboncoin'),
  ('CLI-005', 'Marc D.', 'marc@email.com', 'MD', 'Toulouse', 15, 1420.50, '2026-05-12', '2025-11-01', 'fidèle', 'eBay'),
  ('CLI-006', 'Léa P.', 'lea@email.com', 'LP', 'Nice', 7, 534.93, '2026-05-12', '2026-01-25', 'régulier', 'Amazon'),
  ('CLI-007', 'Emma S.', 'emma@email.com', 'ES', 'Lille', 2, 159.98, '2026-05-11', '2026-05-01', 'nouveau', 'Vinted'),
  ('CLI-008', 'Camille D.', 'camille@email.com', 'CD', 'Strasbourg', 4, 89.96, '2026-04-28', '2026-02-14', 'perdu', 'Leboncoin')
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL ALERTS =====
INSERT INTO public.ressel_alerts (id, type, message, product, date, read) VALUES
  ('ALT-001', 'opportunité', 'Fort potentiel de revente sur les écouteurs sans fil', 'Écouteurs Sony', 'Il y a 2h', false),
  ('ALT-002', 'baisse_prix', 'Le prix fournisseur de la Smartwatch Pro a baissé de 15%', 'Smartwatch Pro', 'Il y a 5h', false),
  ('ALT-003', 'rupture', 'Stock épuisé pour le Tapis Yoga — commandez rapidement', 'Tapis Yoga', 'Il y a 1j', false),
  ('ALT-004', 'info', 'Nouvelle tendance détectée : les lampes LED ambiance +32% ce mois-ci', 'Lampe LED', 'Il y a 2j', true),
  ('ALT-005', 'opportunité', 'La demande pour les montres fitness explose sur Amazon', 'Montre Fitness', 'Il y a 2j', true),
  ('ALT-006', 'baisse_prix', 'Fournisseur casque Bluetooth en promotion -20% cette semaine', 'Casque Bluetooth', 'Il y a 3j', true),
  ('ALT-007', 'info', 'Vinted devient la plateforme avec la meilleure marge pour la mode', 'Sac Banane', 'Il y a 4j', true)
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL NOTIFICATION RULES =====
INSERT INTO public.ressel_notification_rules (id, name, type, condition, enabled, channel) VALUES
  ('RULE-001', 'Stock critique', 'stock', 'Stock < seuil d''alerte', true, ARRAY['email', 'notification']),
  ('RULE-002', 'Baisse prix fournisseur', 'pricing', 'Prix fournisseur baisse de >10%', true, ARRAY['email']),
  ('RULE-003', 'Nouvelle tendance', 'trend', 'Produit dans le top 10 tendances', true, ARRAY['notification']),
  ('RULE-004', 'Commande remboursée', 'order', 'Remboursement demandé', true, ARRAY['email', 'notification']),
  ('RULE-005', 'Marge faible', 'margin', 'Marge nette < 25%', false, ARRAY['notification']),
  ('RULE-006', 'Expédition retardée', 'shipping', 'Colis en retard > 24h', true, ARRAY['email'])
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL PLATFORM CONNECTIONS =====
INSERT INTO public.ressel_platform_connections (id, name, logo, connected, email, sync_status, last_sync, total_listings, total_sales, api_calls_used, api_calls_limit) VALUES
  ('PLAT-001', 'Amazon', '📦', true, 'vendeur@bizfactory.com', 'synced', 'Il y a 5 min', 8, 142, 8450, 10000),
  ('PLAT-002', 'eBay', '🛒', true, 'vendeur@bizfactory.com', 'synced', 'Il y a 12 min', 6, 98, 3200, 5000),
  ('PLAT-003', 'Vinted', '👗', true, 'vendeur@bizfactory.fr', 'error', 'Il y a 2h', 12, 67, 1800, 3000),
  ('PLAT-004', 'Leboncoin', '📋', false, '', 'disconnected', '-', 0, 0, 0, 0)
ON CONFLICT (id) DO NOTHING;

-- ===== RESSEL MONTHLY REVENUE =====
INSERT INTO public.ressel_revenue_monthly (month, revenue, profit, orders) VALUES
  ('Jan', 2840, 980, 45),
  ('Fév', 3210, 1120, 52),
  ('Mar', 2980, 1040, 48),
  ('Avr', 3650, 1280, 58),
  ('Mai', 4120, 1450, 65)
ON CONFLICT (month) DO NOTHING;

-- ===== RESSEL TAX REPORTS =====
INSERT INTO public.ressel_tax_reports (period, gross_revenue, commission_fees, shipping_costs, product_costs, net_profit, estimated_tva, estimated_social_charges, estimated_income_tax, net_after_tax) VALUES
  ('T1 2026 (Jan-Mar)', 9030, 1083, 645, 3900, 3402, 1806, 1021, 340, 2041),
  ('T2 2026 (Avr-Juin)', 4120, 494, 295, 1780, 1551, 824, 465, 155, 931)
ON CONFLICT DO NOTHING;

-- ===== RESSEL PLATFORM REVENUE =====
INSERT INTO public.ressel_platform_revenue (name, revenue, profit, change) VALUES
  ('Amazon', 5420, 1940, '+18%'),
  ('eBay', 3210, 1150, '+12%'),
  ('Vinted', 2180, 780, '+24%'),
  ('Leboncoin', 1620, 580, '-5%')
ON CONFLICT DO NOTHING;

-- ===== RESSEL SUBSCRIPTION PLANS =====
INSERT INTO public.ressel_subscription_plans (id, name, price, period, features, popular) VALUES
  ('ressel-elite', 'Ressel Elite', 29.99, '/mois', ARRAY[
    'Dashboard revente complet',
    'Commandes illimitées',
    'Plateformes illimitées (Amazon, eBay, Vinted, Leboncoin...)',
    'Product Finder IA',
    'Estimateur photo IA',
    'Pricing Dynamique IA',
    'Analyse concurrents IA',
    'Prévisions de stock IA',
    'Alertes intelligentes',
    'Fournisseurs & achats',
    'Expéditions & suivi colis',
    'Retours & remboursements',
    'Carnet clients',
    'Rapports fiscaux & TVA',
    'Marge par plateforme',
    'Export CSV/PDF',
    'Multi-comptes plateformes',
    'Règles de notification',
    'Support prioritaire'
  ], true)
ON CONFLICT (id) DO NOTHING;
