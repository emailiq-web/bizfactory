ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS deploy_status TEXT NOT NULL DEFAULT 'none'
    CHECK (deploy_status IN ('none', 'deploying', 'deployed', 'error')),
  ADD COLUMN IF NOT EXISTS deploy_url TEXT,
  ADD COLUMN IF NOT EXISTS deployed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS theme TEXT NOT NULL DEFAULT 'brand'
    CHECK (theme IN ('brand', 'minimal', 'bold')),
  ADD COLUMN IF NOT EXISTS password TEXT,
  ADD COLUMN IF NOT EXISTS visit_count INTEGER NOT NULL DEFAULT 0;
