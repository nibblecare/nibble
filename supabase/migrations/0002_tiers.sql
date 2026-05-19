-- =============================================================
-- Migration 0002: Three-tier plans (free / plus / pro) +
-- per-day AI chat usage tracking for Plus rate-limit.
--
-- Apply via Supabase CLI: supabase db push
-- Or paste into SQL Editor (Dashboard → SQL Editor → New query)
-- =============================================================

-- ----------------------------------------------------------------
-- 1. Extend profiles.plan_type CHECK to allow 'plus'
-- ----------------------------------------------------------------
ALTER TABLE profiles
  DROP CONSTRAINT IF EXISTS profiles_plan_type_check;

ALTER TABLE profiles
  ADD CONSTRAINT profiles_plan_type_check
  CHECK (plan_type IN ('free', 'plus', 'pro'));

-- Stores which Stripe price the subscription is on, useful for
-- displaying "$20/mo Plus" vs "$100/mo Pro" in the UI.
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS stripe_price_id TEXT;

-- ----------------------------------------------------------------
-- 2. AI chat usage counter — one row per user per UTC date.
--    Used to enforce Plus tier's 10-message daily limit.
-- ----------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ai_chat_usage (
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  message_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, date)
);

CREATE INDEX IF NOT EXISTS idx_ai_chat_usage_user
  ON ai_chat_usage(user_id, date DESC);

-- RLS: users can read their own usage row (for displaying counters).
-- Writes happen via service role only (webhook + chat endpoint).
ALTER TABLE ai_chat_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ai_chat_usage_select_own" ON ai_chat_usage
  FOR SELECT USING (auth.uid() = user_id);

-- ----------------------------------------------------------------
-- 3. Atomic increment helper. Used by /api/ai/chat to
--    bump the counter and return the new value in one round-trip.
-- ----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_ai_chat_usage(p_user_id UUID)
RETURNS INTEGER AS $$
DECLARE
  new_count INTEGER;
BEGIN
  INSERT INTO ai_chat_usage (user_id, date, message_count, updated_at)
  VALUES (p_user_id, CURRENT_DATE, 1, NOW())
  ON CONFLICT (user_id, date) DO UPDATE
    SET message_count = ai_chat_usage.message_count + 1,
        updated_at = NOW()
  RETURNING message_count INTO new_count;
  RETURN new_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
