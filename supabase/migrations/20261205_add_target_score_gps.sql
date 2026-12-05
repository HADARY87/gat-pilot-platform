-- ============================================================================
-- Migration: Phase 5 Target-Score GPS (`student_exam_goals`)
-- Idempotent: safe to run multiple times without affecting existing data
-- ============================================================================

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

ALTER TABLE public.student_exam_goals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own exam goals" ON public.student_exam_goals;
CREATE POLICY "Users manage own exam goals" ON public.student_exam_goals
  FOR ALL USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id);
