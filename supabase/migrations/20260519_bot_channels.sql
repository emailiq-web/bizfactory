-- Table for bot channel configuration
CREATE TABLE IF NOT EXISTS bot_channels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  title TEXT,
  enabled BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  last_scraped_id BIGINT DEFAULT 0
);

ALTER TABLE bot_channels ENABLE ROW LEVEL SECURITY;

-- Allow service role full access
CREATE POLICY "Allow service role all"
  ON bot_channels
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Insert the default channel from env
-- This will be done programmatically by the bot
