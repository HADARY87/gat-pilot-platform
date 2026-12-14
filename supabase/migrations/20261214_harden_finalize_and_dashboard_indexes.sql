BEGIN;

DO $$
BEGIN
  IF to_regclass('public.question_attempts') IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'question_attempts'
        AND indexname = 'idx_qa_user_skill_correct_time'
    ) THEN
      CREATE INDEX idx_qa_user_skill_correct_time
        ON public.question_attempts (user_id, skill_id, is_correct, time_spent_sec);
    END IF;
  END IF;

  IF to_regclass('public.student_mistakes') IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'student_mistakes'
        AND indexname = 'idx_sm_user_due_skill'
    ) THEN
      CREATE INDEX idx_sm_user_due_skill
        ON public.student_mistakes (user_id, next_review_at, skill_id)
        WHERE is_mastered = FALSE;
    END IF;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.finalize_quiz_session(
  p_session_id UUID,
  p_total_questions_override INTEGER DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  exam_id UUID,
  mode TEXT,
  total_questions INTEGER,
  correct_count INTEGER,
  score_pct NUMERIC,
  duration_limit_sec INTEGER,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_session RECORD;
  v_attempts_count INTEGER := 0;
  v_correct_count INTEGER := 0;
  v_denom INTEGER := 0;
  v_score NUMERIC := 0;
  v_completed_at TIMESTAMPTZ := NOW();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  SELECT *
  INTO v_session
  FROM public.quiz_sessions qs
  WHERE qs.id = p_session_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found';
  END IF;

  IF v_session.user_id <> v_uid THEN
    RAISE EXCEPTION 'Forbidden: session owned by another user';
  END IF;

  IF v_session.completed_at IS NOT NULL OR COALESCE(v_session.status, '') = 'completed' THEN
    RETURN QUERY
    SELECT
      qs.id,
      qs.user_id,
      qs.exam_id,
      qs.mode,
      COALESCE(qs.total_questions, 0)::INTEGER,
      COALESCE(qs.correct_count, 0)::INTEGER,
      COALESCE(qs.score_pct, 0)::NUMERIC,
      qs.duration_limit_sec,
      qs.started_at,
      COALESCE(qs.completed_at, v_completed_at)
    FROM public.quiz_sessions qs
    WHERE qs.id = p_session_id;
    RETURN;
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(CASE WHEN qa.is_correct THEN 1 ELSE 0 END), 0)::INTEGER
  INTO v_attempts_count, v_correct_count
  FROM public.question_attempts qa
  WHERE qa.session_id = p_session_id
    AND qa.user_id = v_uid;

  -- Never allow override to shrink denominator below actual attempts or session total_questions
  v_denom := GREATEST(
    COALESCE(v_session.total_questions, 0),
    v_attempts_count,
    COALESCE(p_total_questions_override, 0)
  );

  v_correct_count := LEAST(GREATEST(v_correct_count, 0), GREATEST(v_denom, 0));
  v_score := CASE
    WHEN v_denom > 0 THEN ROUND(((v_correct_count::NUMERIC / v_denom::NUMERIC) * 100)::NUMERIC, 2)
    ELSE 0
  END;

  UPDATE public.quiz_sessions qs
  SET
    status = 'completed',
    total_questions = v_denom,
    correct_count = v_correct_count,
    score_pct = v_score,
    completed_at = v_completed_at
  WHERE qs.id = p_session_id
    AND qs.user_id = v_uid;

  RETURN QUERY
  SELECT
    qs.id,
    qs.user_id,
    qs.exam_id,
    qs.mode,
    qs.total_questions,
    qs.correct_count,
    qs.score_pct,
    qs.duration_limit_sec,
    qs.started_at,
    qs.completed_at
  FROM public.quiz_sessions qs
  WHERE qs.id = p_session_id;
END;
$$;

REVOKE ALL ON FUNCTION public.finalize_quiz_session(UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_quiz_session(UUID, INTEGER) TO authenticated, service_role;

COMMIT;
