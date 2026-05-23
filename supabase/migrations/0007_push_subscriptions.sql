-- =============================================================
-- 0007_push_subscriptions.sql — Web Push subscriptions
-- =============================================================
-- One row per (user, device). A user may have multiple subscriptions
-- if they install the PWA on more than one device.
--
-- delivery_hour + delivery_minute are local to the user's timezone,
-- e.g. (8, 0) = 08:00 AM in their tz. The cron job converts to UTC
-- on each tick to find subscriptions due in the current minute.

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,

  -- WebPushSubscription fields
  endpoint TEXT NOT NULL,
  p256dh   TEXT NOT NULL,
  auth     TEXT NOT NULL,

  -- Delivery preference
  timezone TEXT NOT NULL,                              -- IANA, e.g. 'America/Los_Angeles'
  delivery_hour   SMALLINT NOT NULL DEFAULT 8 CHECK (delivery_hour BETWEEN 0 AND 23),
  delivery_minute SMALLINT NOT NULL DEFAULT 0 CHECK (delivery_minute IN (0, 15, 30, 45)),

  -- Idempotency / observability
  last_sent_at TIMESTAMPTZ,
  failure_count SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  -- One subscription per (user, endpoint). Re-subscribing updates the row.
  UNIQUE (user_id, endpoint)
);

CREATE INDEX IF NOT EXISTS push_user_idx ON push_subscriptions(user_id);

ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY push_sub_select_own ON push_subscriptions
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY push_sub_insert_own ON push_subscriptions
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY push_sub_update_own ON push_subscriptions
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY push_sub_delete_own ON push_subscriptions
  FOR DELETE USING (auth.uid() = user_id);
