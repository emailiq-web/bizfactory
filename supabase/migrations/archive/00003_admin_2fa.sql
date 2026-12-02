-- Add TOTP 2FA columns to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS totp_secret TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS totp_enabled BOOLEAN DEFAULT false;

-- Add admin email verification tracking
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS last_verify_sent_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS verify_code TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS verify_code_expires TIMESTAMPTZ;

-- Ensure admin role check column exists (already added in migration 00001)
-- Add index for faster admin lookups
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
