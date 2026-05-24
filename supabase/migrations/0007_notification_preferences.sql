-- =============================================================
-- Migration 0007: Proactive pregnancy nutrition agent.
--
-- Tables for the daily background agent (Plus+ tier feature) that
-- analyzes yesterday's intake, identifies gaps, and sends push
-- notifications with personalized nutrition guidance.
--
-- 1. notification_preferences — per-user opt-in + customization
-- 2. user_notifications       — VAPID push subscription records
-- 3. notification_history     — audit log for de-dup + analytics
-- 4. profiles.region          — region code for region-aware recos
--
-- Apply via Supabase Dashboard → SQL Editor → New query.
-- =============================================================

-- 1. PROFILES.REGION — region code (e.g. "hk", "tw", "jp", "kr")
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS region TEXT;

-- 2. NOTIFICATION_PREFERENCES — per-user daily-check config
CREATE TABLE IF NOT EXISTS notification_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  daily_check_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  -- Hour of day in UTC to run the daily check (0-23). Default 00:00 UTC
  -- which is 08:00 HK time — convenient for the HK MVP.
  check_time_utc INT NOT NULL DEFAULT 0 CHECK (check_time_utc >= 0 AND check_time_utc <= 23),
  -- Nutrients the agent prioritizes when picking what to alert on.
  nutrient_priorities TEXT[] NOT NULL DEFAULT '{"iron","folate","calcium"}',
  -- Only alert if a tracked nutrient is below this % of target.
  alert_threshold INT NOT NULL DEFAULT 70 CHECK (alert_threshold >= 50 AND alert_threshold <= 100),
  -- The most-recent check_date we sent a notification for. Used to
  -- prevent double-notifying the same user within a single day.
  last_notification_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_preferences_user_id
  ON notification_preferences(user_id);

-- 3. USER_NOTIFICATIONS — VAPID push subscription per browser/device.
--    A user may have multiple devices, but the MVP enforces one row per
--    user (most-recent subscription wins).
CREATE TABLE IF NOT EXISTS user_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  p256dh_key TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user_id
  ON user_notifications(user_id);

-- 4. NOTIFICATION_HISTORY — audit trail. Each daily-check run inserts
--    one row per pregnancy regardless of whether a notification was
--    sent, so we can later reason about agent coverage + accuracy.
CREATE TABLE IF NOT EXISTS notification_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  pregnancy_id UUID NOT NULL REFERENCES babies(id) ON DELETE CASCADE,
  check_date DATE NOT NULL,
  gaps_found JSONB,                -- [{nutrient, current, target, priority}]
  notification_sent BOOLEAN NOT NULL DEFAULT FALSE,
  notification_title TEXT,
  notification_body TEXT,
  reason TEXT,                     -- e.g. "iron_critical", "no_gaps", "no_subscription"
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notification_history_user_date
  ON notification_history(user_id, check_date DESC);

-- =============================================================
-- 5. RLS — users see/edit only their own rows. Service role
--    (cron job) bypasses RLS entirely.
-- =============================================================

ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notif_pref_select_own ON notification_preferences;
CREATE POLICY notif_pref_select_own ON notification_preferences
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS notif_pref_insert_own ON notification_preferences;
CREATE POLICY notif_pref_insert_own ON notification_preferences
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS notif_pref_update_own ON notification_preferences;
CREATE POLICY notif_pref_update_own ON notification_preferences
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS notif_pref_delete_own ON notification_preferences;
CREATE POLICY notif_pref_delete_own ON notification_preferences
  FOR DELETE USING (auth.uid() = user_id);


ALTER TABLE user_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_notif_select_own ON user_notifications;
CREATE POLICY user_notif_select_own ON user_notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_notif_insert_own ON user_notifications;
CREATE POLICY user_notif_insert_own ON user_notifications
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS user_notif_update_own ON user_notifications;
CREATE POLICY user_notif_update_own ON user_notifications
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_notif_delete_own ON user_notifications;
CREATE POLICY user_notif_delete_own ON user_notifications
  FOR DELETE USING (auth.uid() = user_id);


ALTER TABLE notification_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notif_hist_select_own ON notification_history;
CREATE POLICY notif_hist_select_own ON notification_history
  FOR SELECT USING (auth.uid() = user_id);
