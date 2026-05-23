-- =============================================================
-- 0005_payments.sql — payment audit trail
-- =============================================================
-- Every successful Stripe payment (initial checkout AND subscription
-- renewals) gets one row. `profiles.plan_type` tells you the user's
-- *current* state; this table tells you the full history — needed for
-- MRR, churn, LTV, refund tracking.
--
-- Idempotency: stripe_event_id is UNIQUE, so retried webhooks can't
-- double-insert. The webhook uses ON CONFLICT DO NOTHING.

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Stripe identifiers — all nullable so we can still record a payment
  -- even if one of the linked objects is missing on the event payload.
  stripe_event_id        TEXT UNIQUE NOT NULL,   -- evt_...  (idempotency key)
  stripe_session_id      TEXT,                   -- cs_...   (only for initial checkout)
  stripe_invoice_id      TEXT,                   -- in_...   (renewals)
  stripe_subscription_id TEXT,                   -- sub_...
  stripe_customer_id     TEXT,                   -- cus_...
  stripe_price_id        TEXT,                   -- price_...

  -- Link to our user (nullable: webhook might fire before the profile
  -- row exists in rare race conditions; we still want the audit row).
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  email   TEXT,                                  -- denormalized for forensics

  -- What was bought
  tier     TEXT NOT NULL,                        -- 'plus' | 'pro'
  interval TEXT,                                 -- 'monthly' | 'annual'

  -- Money. amount_cents is the gross charge in the smallest currency unit.
  amount_cents INTEGER NOT NULL,
  currency     TEXT    NOT NULL DEFAULT 'usd',

  -- Event type from Stripe — lets us distinguish first-time purchase
  -- from renewals when slicing later.
  event_type TEXT NOT NULL,                      -- 'checkout.session.completed' | 'invoice.paid' | ...

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS payments_user_id_idx       ON payments(user_id);
CREATE INDEX IF NOT EXISTS payments_created_at_idx    ON payments(created_at DESC);
CREATE INDEX IF NOT EXISTS payments_stripe_customer_idx ON payments(stripe_customer_id);

-- RLS: only admins (via service role) can read. Regular users have no
-- need to see this table — they see their own subscription state via
-- the profiles row.
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

-- No SELECT policy → no one can read except service-role clients.
-- (Service role bypasses RLS entirely.)
