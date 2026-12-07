-- ============================================================================
-- Phase 7.1: Secure, Zero-Cost & Lightweight AI Media + Daily Drip
-- 100% Idempotent SQL — safe to run multiple times in Supabase SQL Editor.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Extend `public.skills` with lightweight video segment metadata
-- ----------------------------------------------------------------------------
ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS video_start_sec INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS video_end_sec INTEGER,
  ADD COLUMN IF NOT EXISTS video_duration_sec INTEGER,
  ADD COLUMN IF NOT EXISTS is_video_ready BOOLEAN DEFAULT FALSE;

-- ----------------------------------------------------------------------------
-- 2. Extend `public.questions` with Quick Trick, R2 Audio & Generated Completeness
-- ----------------------------------------------------------------------------
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS quick_trick TEXT,
  ADD COLUMN IF NOT EXISTS audio_url TEXT,
  ADD COLUMN IF NOT EXISTS audio_lang TEXT DEFAULT 'ar-SA';

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS is_explanation_complete BOOLEAN
  GENERATED ALWAYS AS (
    COALESCE(LENGTH(TRIM(explanation_ar)), 0) > 10
    AND COALESCE(LENGTH(TRIM(quick_trick)), 0) > 5
  ) STORED;

-- ----------------------------------------------------------------------------
-- 3. Daily Drip Tables: `daily_lessons` & `student_daily_progress`
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  skill_id UUID REFERENCES public.skills(id) ON DELETE SET NULL,
  title_ar TEXT NOT NULL,
  summary_ar TEXT,
  question_ids UUID[] NOT NULL DEFAULT '{}',
  scheduled_at TIMESTAMPTZ NOT NULL,
  is_published BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.student_daily_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_id UUID NOT NULL REFERENCES public.daily_lessons(id) ON DELETE CASCADE,
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  score_percent INTEGER DEFAULT 100,
  CONSTRAINT student_daily_progress_user_lesson_unique UNIQUE (user_id, lesson_id)
);

-- ----------------------------------------------------------------------------
-- 4. Performance Composite Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_daily_lessons_exam_scheduled
  ON public.daily_lessons (exam_id, scheduled_at DESC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_questions_exam_skill
  ON public.questions (exam_id, skill_id);

-- ----------------------------------------------------------------------------
-- 5. Strict Row-Level Security (Admin check strictly via `public.profiles`)
-- ----------------------------------------------------------------------------
ALTER TABLE public.daily_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_daily_progress ENABLE ROW LEVEL SECURITY;

-- `daily_lessons` policies
DROP POLICY IF EXISTS "Students read published due daily lessons" ON public.daily_lessons;
DROP POLICY IF EXISTS "Admins manage daily lessons" ON public.daily_lessons;

CREATE POLICY "Students read published due daily lessons"
  ON public.daily_lessons
  FOR SELECT
  TO authenticated
  USING (
    is_published = TRUE
    AND scheduled_at <= NOW()
  );

CREATE POLICY "Admins manage daily lessons"
  ON public.daily_lessons
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
  );

-- `student_daily_progress` policies
DROP POLICY IF EXISTS "Students manage own daily progress" ON public.student_daily_progress;
DROP POLICY IF EXISTS "Admins read all daily progress" ON public.student_daily_progress;

CREATE POLICY "Students manage own daily progress"
  ON public.student_daily_progress
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins read all daily progress"
  ON public.student_daily_progress
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'admin'
    )
  );

-- ----------------------------------------------------------------------------
-- 6. Anti-Scraping RPC: `get_question_solution(p_question_id uuid)`
--    Authenticated users ONLY (`auth.uid() IS NOT NULL`).
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_question_solution(UUID);

CREATE OR REPLACE FUNCTION public.get_question_solution(
  p_question_id UUID
)
RETURNS TABLE (
  question_id UUID,
  correct_answer TEXT,
  explanation_ar TEXT,
  quick_trick TEXT,
  audio_url TEXT,
  audio_lang TEXT,
  skill_id UUID,
  skill_title_ar TEXT,
  video_url TEXT,
  video_start_sec INTEGER,
  video_end_sec INTEGER,
  video_duration_sec INTEGER,
  is_video_ready BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  RETURN QUERY
  SELECT
    q.id AS question_id,
    q.correct_option::TEXT AS correct_answer,
    q.explanation_ar,
    q.quick_trick,
    q.audio_url,
    COALESCE(q.audio_lang, 'ar-SA') AS audio_lang,
    q.skill_id,
    sk.title_ar AS skill_title_ar,
    COALESCE(q.video_url, sk.video_url) AS video_url,
    COALESCE(sk.video_start_sec, 0) AS video_start_sec,
    sk.video_end_sec,
    sk.video_duration_sec,
    COALESCE(sk.is_video_ready, FALSE) AS is_video_ready
  FROM public.questions q
  LEFT JOIN public.skills sk ON sk.id = q.skill_id
  WHERE q.id = p_question_id
    AND q.is_published = TRUE
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_question_solution(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_question_solution(UUID) TO authenticated;

COMMIT;
