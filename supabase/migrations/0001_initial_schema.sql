-- Nibble initial schema
-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query)
-- Or via Supabase CLI: supabase db push

-- =============================================================
-- 1. PROFILES — one row per Supabase auth user
-- =============================================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT,
  plan_type TEXT NOT NULL DEFAULT 'free' CHECK (plan_type IN ('free', 'pro')),
  pro_until TIMESTAMPTZ,
  stripe_customer_id TEXT UNIQUE,
  stripe_subscription_id TEXT,
  referral_code TEXT UNIQUE,
  referrals_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Auto-create profile row on auth.users INSERT (Supabase trigger pattern)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================
-- 2. BABIES — each profile can have one or more babies
-- =============================================================
CREATE TABLE IF NOT EXISTS babies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  birthdate DATE NOT NULL,
  sex TEXT CHECK (sex IN ('male', 'female', 'unspecified')),
  allergies TEXT[] NOT NULL DEFAULT '{}',
  dietary_restrictions TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_babies_user_id ON babies(user_id);

-- =============================================================
-- 3. FOODS — meal log entries
-- =============================================================
CREATE TABLE IF NOT EXISTS foods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  baby_id UUID NOT NULL REFERENCES babies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  brand TEXT,
  source TEXT,
  portion_label TEXT,
  nutrition JSONB NOT NULL,
  thumbnail TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_foods_user_baby_date ON foods(user_id, baby_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_foods_logged_at ON foods(logged_at DESC);

-- =============================================================
-- 4. GROWTH ENTRIES
-- =============================================================
CREATE TABLE IF NOT EXISTS growth_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  baby_id UUID NOT NULL REFERENCES babies(id) ON DELETE CASCADE,
  weight_kg DECIMAL(5,2),
  height_cm DECIMAL(5,1),
  head_circumference_cm DECIMAL(5,1),
  measured_at TIMESTAMPTZ NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_growth_baby ON growth_entries(baby_id, measured_at DESC);

-- =============================================================
-- 5. CHAT THREADS + MESSAGES (mirrors IndexedDB store)
-- =============================================================
CREATE TABLE IF NOT EXISTS chat_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'New chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_threads_user ON chat_threads(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  attachment JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_thread ON chat_messages(thread_id, created_at ASC);

-- =============================================================
-- 6. ENABLE ROW LEVEL SECURITY
-- =============================================================
ALTER TABLE profiles         ENABLE ROW LEVEL SECURITY;
ALTER TABLE babies           ENABLE ROW LEVEL SECURITY;
ALTER TABLE foods            ENABLE ROW LEVEL SECURITY;
ALTER TABLE growth_entries   ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_threads     ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages    ENABLE ROW LEVEL SECURITY;

-- =============================================================
-- 7. RLS POLICIES — users see/edit only their own data
-- =============================================================

-- PROFILES
CREATE POLICY "profiles_select_own" ON profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON profiles
  FOR UPDATE USING (auth.uid() = id);
-- INSERT happens via trigger (security definer), no policy needed

-- BABIES
CREATE POLICY "babies_select_own" ON babies
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "babies_insert_own" ON babies
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "babies_update_own" ON babies
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "babies_delete_own" ON babies
  FOR DELETE USING (auth.uid() = user_id);

-- FOODS
CREATE POLICY "foods_select_own" ON foods
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "foods_insert_own" ON foods
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "foods_update_own" ON foods
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "foods_delete_own" ON foods
  FOR DELETE USING (auth.uid() = user_id);

-- GROWTH
CREATE POLICY "growth_select_own" ON growth_entries
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "growth_insert_own" ON growth_entries
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "growth_update_own" ON growth_entries
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "growth_delete_own" ON growth_entries
  FOR DELETE USING (auth.uid() = user_id);

-- CHAT THREADS
CREATE POLICY "threads_select_own" ON chat_threads
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "threads_insert_own" ON chat_threads
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "threads_update_own" ON chat_threads
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "threads_delete_own" ON chat_threads
  FOR DELETE USING (auth.uid() = user_id);

-- CHAT MESSAGES (joined through thread ownership)
CREATE POLICY "messages_select_own" ON chat_messages
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM chat_threads
      WHERE chat_threads.id = chat_messages.thread_id
        AND chat_threads.user_id = auth.uid()
    )
  );
CREATE POLICY "messages_insert_own" ON chat_messages
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM chat_threads
      WHERE chat_threads.id = chat_messages.thread_id
        AND chat_threads.user_id = auth.uid()
    )
  );
CREATE POLICY "messages_delete_own" ON chat_messages
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM chat_threads
      WHERE chat_threads.id = chat_messages.thread_id
        AND chat_threads.user_id = auth.uid()
    )
  );
