-- Security hardening & hot-table indexes (S-02, S-03, S-04, P-01)

-- S-02: Restrict activate_paid_subscription to service_role only
DO 20261212_security_hardening_and_indexes.sql
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'activate_paid_subscription'
  ) THEN
    REVOKE ALL ON FUNCTION public.activate_paid_subscription(TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.activate_paid_subscription(TEXT, TEXT, TEXT, NUMERIC) TO service_role;
  END IF;
END 20261212_security_hardening_and_indexes.sql;

-- S-03: Restrict public_questions_view and require prior attempt in get_question_solution
REVOKE ALL ON TABLE public.public_questions_view FROM PUBLIC, anon, authenticated;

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
AS 20261212_security_hardening_and_indexes.sql
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.question_attempts qa
    WHERE qa.user_id = auth.uid()
      AND qa.question_id = p_question_id
  ) THEN
    RAISE EXCEPTION 'Forbidden: attempt the question before viewing the solution';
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
20261212_security_hardening_and_indexes.sql;

REVOKE ALL ON FUNCTION public.get_question_solution(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_question_solution(UUID) TO authenticated, service_role;

-- S-04: Prevent direct role column updates from client roles
DO 20261212_security_hardening_and_indexes.sql
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    REVOKE UPDATE (role) ON TABLE public.profiles FROM anon, authenticated;
  END IF;
END 20261212_security_hardening_and_indexes.sql;

-- P-01: Indexes on hot tables
CREATE INDEX IF NOT EXISTS idx_attempts_user_created
  ON public.question_attempts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_attempts_session
  ON public.question_attempts (session_id);
CREATE INDEX IF NOT EXISTS idx_attempts_user_skill
  ON public.question_attempts (user_id, skill_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_started
  ON public.quiz_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_mistakes_due
  ON public.student_mistakes (user_id, next_review_at) WHERE is_mastered = false;
CREATE INDEX IF NOT EXISTS idx_subs_user_active
  ON public.subscriptions (user_id, ends_at DESC) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_reports_status
  ON public.question_reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_questions_pub_exam
  ON public.questions (exam_id, skill_id) WHERE is_published = true;