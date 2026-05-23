-- =============================================================
-- 0006_sonograms.sql — fetal ultrasound (sonogram) records
-- =============================================================
-- Each row is one ultrasound scan, attached to a pregnancy profile
-- (babies.id with is_pregnancy=true). The image lives in the
-- `sonograms` Supabase Storage bucket; this table stores the path
-- and the AI-extracted measurements.
--
-- Measurements use the standard biometry abbreviations:
--   GA   gestational age at scan (weeks + days)
--   BPD  biparietal diameter (skull width, mm)
--   HC   head circumference (mm)
--   AC   abdominal circumference (mm)
--   FL   femur length (mm)
--   EFW  estimated fetal weight (grams)
-- All fields nullable — the AI may only extract a subset.

CREATE TABLE IF NOT EXISTS sonograms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  baby_id UUID NOT NULL REFERENCES babies(id) ON DELETE CASCADE,

  -- Storage path inside the `sonograms` bucket, e.g. `<user_id>/<uuid>.jpg`
  image_path TEXT NOT NULL,

  -- When the scan was taken (parsed from the image OR user-edited).
  captured_at DATE,

  -- Gestational age at the scan
  ga_weeks INT,
  ga_days  INT,

  -- Biometry (all in millimetres unless noted)
  bpd_mm DECIMAL,
  hc_mm  DECIMAL,
  ac_mm  DECIMAL,
  fl_mm  DECIMAL,
  efw_g  DECIMAL,   -- estimated fetal weight, grams

  -- AI-generated narrative for the parent
  ai_summary TEXT,
  ai_notes   TEXT,
  -- Raw JSON the AI returned, kept for debugging / future fields
  ai_raw JSONB,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS sonograms_baby_idx ON sonograms(baby_id, captured_at DESC);
CREATE INDEX IF NOT EXISTS sonograms_user_idx ON sonograms(user_id);

-- RLS: each row visible only to its owner.
ALTER TABLE sonograms ENABLE ROW LEVEL SECURITY;

CREATE POLICY sonograms_select_own ON sonograms
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY sonograms_insert_own ON sonograms
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY sonograms_update_own ON sonograms
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY sonograms_delete_own ON sonograms
  FOR DELETE USING (auth.uid() = user_id);

-- =============================================================
-- Storage bucket
-- =============================================================
-- Private bucket. Path convention: <user_id>/<sonogram_uuid>.<ext>
-- so the bucket-level policies can scope by the first folder segment.

INSERT INTO storage.buckets (id, name, public)
VALUES ('sonograms', 'sonograms', false)
ON CONFLICT (id) DO NOTHING;

-- Owner can read / write objects in their own folder only.
CREATE POLICY sonograms_storage_select_own ON storage.objects
  FOR SELECT USING (
    bucket_id = 'sonograms'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY sonograms_storage_insert_own ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'sonograms'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY sonograms_storage_delete_own ON storage.objects
  FOR DELETE USING (
    bucket_id = 'sonograms'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
