CREATE TABLE IF NOT EXISTS scraped_products (
  id TEXT PRIMARY KEY,
  source_channel TEXT NOT NULL,
  source_message_id BIGINT NOT NULL,
  source_url TEXT NOT NULL,
  scraped_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  brand TEXT,
  model TEXT,
  category TEXT,
  price NUMERIC(10,2),
  currency TEXT DEFAULT 'EUR',
  best_offer NUMERIC(10,2),
  condition TEXT,
  authenticity TEXT,
  description TEXT,
  raw_text TEXT,
  images TEXT[] DEFAULT '{}',
  seller_username TEXT,
  seller_name TEXT,
  location TEXT,
  size TEXT,
  tags TEXT[] DEFAULT '{}',
  UNIQUE(source_channel, source_message_id)
);

-- Enable RLS
ALTER TABLE scraped_products ENABLE ROW LEVEL SECURITY;

-- Allow read access to anon (for the dashboard)
CREATE POLICY "Allow anon read"
  ON scraped_products
  FOR SELECT
  TO anon
  USING (true);

-- Allow insert/update from service role only
CREATE POLICY "Allow service role upsert"
  ON scraped_products
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Index for lookups
CREATE INDEX IF NOT EXISTS idx_scraped_products_channel
  ON scraped_products (source_channel, source_message_id DESC);

CREATE INDEX IF NOT EXISTS idx_scraped_products_authenticity
  ON scraped_products (authenticity);

CREATE INDEX IF NOT EXISTS idx_scraped_products_brand
  ON scraped_products (brand);

CREATE INDEX IF NOT EXISTS idx_scraped_products_price
  ON scraped_products (price);
