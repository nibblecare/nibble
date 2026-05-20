-- =============================================================
-- Migration 0003: Pregnancy support on the babies table.
--
-- A babies row can now represent either a born baby (is_pregnancy = false,
-- birthdate set) or an in-progress pregnancy (is_pregnancy = true,
-- birthdate NULL, due_date and/or LMP set). The same row transitions to
-- a born-baby state at delivery, preserving all FK-linked food_logs etc.
--
-- Apply via Supabase Dashboard → SQL Editor → New query, or
-- `supabase db push` if using the CLI.
-- =============================================================

-- 1. Pregnancy fields
ALTER TABLE babies
  ADD COLUMN IF NOT EXISTS is_pregnancy BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS due_date DATE,
  ADD COLUMN IF NOT EXISTS last_menstrual_period DATE,
  ADD COLUMN IF NOT EXISTS birthed_at TIMESTAMPTZ;

-- 2. Allow birthdate to be NULL while in pregnancy mode.
ALTER TABLE babies ALTER COLUMN birthdate DROP NOT NULL;

-- 3. Enforce the invariant: a row is either a pregnancy (with at least one
--    of due_date / LMP) OR a born baby (with birthdate). Drop the
--    constraint first if a previous attempt left it lying around.
ALTER TABLE babies DROP CONSTRAINT IF EXISTS babies_pregnancy_dates_chk;
ALTER TABLE babies
  ADD CONSTRAINT babies_pregnancy_dates_chk CHECK (
    (is_pregnancy = TRUE AND (due_date IS NOT NULL OR last_menstrual_period IS NOT NULL))
    OR
    (is_pregnancy = FALSE AND birthdate IS NOT NULL)
  );

-- 4. Sanity-clamp due_date to a plausible window so bad input is rejected
--    at the database layer too.
ALTER TABLE babies DROP CONSTRAINT IF EXISTS babies_due_date_sane_chk;
ALTER TABLE babies
  ADD CONSTRAINT babies_due_date_sane_chk CHECK (
    due_date IS NULL
    OR due_date BETWEEN (CURRENT_DATE - INTERVAL '1 year')
                    AND (CURRENT_DATE + INTERVAL '10 months')
  );

-- 5. Index — pregnancy rows are queried specifically for the pregnancy
--    dashboard view.
CREATE INDEX IF NOT EXISTS babies_is_pregnancy_idx ON babies(is_pregnancy);
