-- ============================================================================
-- GAT & STEP Adaptive Platform — Consolidated Migrations (Phases 3, 4, 5, 6)
-- Safe & 100% Idempotent: paste into Supabase SQL Editor and click "Run".
-- Can be re-run safely at any time without data loss or conflicts.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- PHASE 3: Video Explanations & STEP Media/Passage Columns + Public View
-- ----------------------------------------------------------------------------
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS passage_text TEXT,
  ADD COLUMN IF NOT EXISTS audio_url TEXT;

ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS video_url TEXT;

-- Append new non-sensitive columns at the end of `public_questions_view`
-- (PostgreSQL requires CREATE OR REPLACE VIEW to preserve existing column order)
CREATE OR REPLACE VIEW public.public_questions_view AS
SELECT
  q.id,
  q.exam_id,
  q.section_id,
  q.skill_id,
  q.question_type,
  q.stem_ar,
  q.media_rel_path,
  q.option_a,
  q.option_b,
  q.option_c,
  q.option_d,
  q.target_time_sec,
  q.difficulty_level,
  q.is_diagnostic_eligible,
  q.is_published,
  q.passage_text,
  q.audio_url,
  q.video_url
FROM public.questions q
WHERE q.is_published = TRUE;

-- ----------------------------------------------------------------------------
-- PHASE 4: Mistake Autopsy & Spaced-Repetition Vault Columns
-- ----------------------------------------------------------------------------
ALTER TABLE public.question_attempts
  ADD COLUMN IF NOT EXISTS mistake_reason TEXT;

ALTER TABLE public.student_mistakes
  ADD COLUMN IF NOT EXISTS mistake_reason TEXT,
  ADD COLUMN IF NOT EXISTS review_stage SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS consecutive_correct SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 day');

-- ----------------------------------------------------------------------------
-- PHASE 5: Target-Score GPS (`student_exam_goals`)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.student_exam_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  target_score SMALLINT NOT NULL DEFAULT 90 CHECK (target_score BETWEEN 50 AND 100),
  exam_date DATE,
  daily_minutes SMALLINT NOT NULL DEFAULT 30 CHECK (daily_minutes BETWEEN 5 AND 240),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, exam_id)
);

CREATE INDEX IF NOT EXISTS idx_student_exam_goals_user_exam
  ON public.student_exam_goals (user_id, exam_id);

ALTER TABLE public.student_exam_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own exam goals" ON public.student_exam_goals;
CREATE POLICY "Users manage own exam goals" ON public.student_exam_goals
  FOR ALL USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- PHASE 6: Automated Daily Parent Report (9:00 AM KSA / 06:00 UTC)
-- Tables: `parent_report_subscriptions` & `parent_report_logs`
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.parent_report_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_name TEXT NOT NULL DEFAULT '',
  parent_whatsapp TEXT,
  parent_email TEXT,
  is_locked_by_parent BOOLEAN NOT NULL DEFAULT true,
  daily_send_hour_ksa INT NOT NULL DEFAULT 9 CHECK (daily_send_hour_ksa BETWEEN 0 AND 23),
  last_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.parent_report_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID REFERENCES public.parent_report_subscriptions(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_slug TEXT NOT NULL DEFAULT 'gat',
  period_hours INT NOT NULL DEFAULT 24,
  questions_solved INT NOT NULL DEFAULT 0,
  accuracy_pct INT NOT NULL DEFAULT 0,
  study_minutes INT NOT NULL DEFAULT 0,
  predicted_score INT NOT NULL DEFAULT 0,
  message_body TEXT NOT NULL DEFAULT '',
  delivery_channel TEXT NOT NULL DEFAULT 'whatsapp',
  delivery_status TEXT NOT NULL DEFAULT 'queued',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_parent_report_subs_user
  ON public.parent_report_subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_parent_report_logs_user_sent
  ON public.parent_report_logs (user_id, sent_at DESC);

ALTER TABLE public.parent_report_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_report_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students can view own parent subscription" ON public.parent_report_subscriptions;
CREATE POLICY "Students can view own parent subscription"
  ON public.parent_report_subscriptions
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students can create own parent subscription" ON public.parent_report_subscriptions;
CREATE POLICY "Students can create own parent subscription"
  ON public.parent_report_subscriptions
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND is_locked_by_parent = true
  );

DROP POLICY IF EXISTS "Students can update own parent contact while locked" ON public.parent_report_subscriptions;
CREATE POLICY "Students can update own parent contact while locked"
  ON public.parent_report_subscriptions
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND is_locked_by_parent = true
  );

DROP POLICY IF EXISTS "Students can view own parent report logs" ON public.parent_report_logs;
CREATE POLICY "Students can view own parent report logs"
  ON public.parent_report_logs
  FOR SELECT
  USING (auth.uid() = user_id);

COMMIT;
