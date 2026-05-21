-- =============================================================
-- Migration 0004: Admin fields on profiles
-- =============================================================
-- Adds:
--   admin_notes TEXT      → free-text notes the admin can attach to a
--                            user (e.g. "emailed about pregnancy bug",
--                            "interested in family plan", "churned because…")
--   deleted_at TIMESTAMPTZ → soft-delete marker. NULL = active. Set =
--                            deleted (hidden from normal queries; can be
--                            restored). Foods/babies stay in the database
--                            so we don't lose data on accidental deletion.
--
-- Apply via Supabase Dashboard → SQL Editor → New query, OR
-- `supabase db push` if using the CLI.
-- =============================================================

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS admin_notes TEXT,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- Index for fast filtering of active vs deleted users in the admin page.
CREATE INDEX IF NOT EXISTS profiles_deleted_at_idx
  ON profiles(deleted_at)
  WHERE deleted_at IS NOT NULL;
