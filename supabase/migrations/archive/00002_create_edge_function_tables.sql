-- Migration 00002: Extend CHECK constraints for Edge Function compatibility
-- Required before webhook + activate-license functions work correctly

-- Add 'inactive' status to subscriptions CHECK constraint
ALTER TABLE IF EXISTS public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_status_check,
  ADD CONSTRAINT subscriptions_status_check
    CHECK (status IN ('active', 'inactive', 'cancelled', 'past_due', 'trialing'));

-- Add 'free' plan to subscriptions CHECK constraint
ALTER TABLE IF EXISTS public.subscriptions
  DROP CONSTRAINT IF EXISTS subscriptions_plan_check,
  ADD CONSTRAINT subscriptions_plan_check
    CHECK (plan IN ('free', 'starter', 'pro', 'enterprise'));

-- Ensure handle_new_user() trigger doesn't fail on missing role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, name)
  VALUES (NEW.id, NEW.email, COALESCE(NEW.raw_user_meta_data->>'name', ''))
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.subscriptions (user_id, plan, status, current_period_end, ai_credits_limit, stores_limit)
  VALUES (NEW.id, 'free', 'inactive', now() + interval '30 days', 3, 0)
  ON CONFLICT DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
