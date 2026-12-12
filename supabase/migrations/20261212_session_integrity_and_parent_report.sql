-- Server-side session finalization (S-05) & parent report expiry check (S-10)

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
SET search_path = public
AS supabase\migrations\20261212_session_integrity_and_parent_report.sql
DECLARE
  v_uid UUID := auth.uid();
  v_session RECORD;
  v_attempts_count INTEGER;
  v_correct_count INTEGER;
  v_denom INTEGER;
  v_score NUMERIC;
  v_completed_at TIMESTAMPTZ := NOW();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  SELECT *
  INTO v_session
  FROM public.quiz_sessions qs
  WHERE qs.id = p_session_id
    AND qs.user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found or not owned by user';
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(CASE WHEN qa.is_correct THEN 1 ELSE 0 END), 0)::INTEGER
  INTO v_attempts_count, v_correct_count
  FROM public.question_attempts qa
  WHERE qa.session_id = p_session_id
    AND qa.user_id = v_uid;

  v_denom := CASE
    WHEN p_total_questions_override IS NOT NULL AND p_total_questions_override > 0 THEN p_total_questions_override
    WHEN v_attempts_count > 0 THEN v_attempts_count
    ELSE COALESCE(v_session.total_questions, 0)
  END;

  v_score := CASE
    WHEN v_denom > 0 THEN ROUND(((v_correct_count::NUMERIC / v_denom::NUMERIC) * 100)::NUMERIC, 2)
    ELSE 0
  END;

  UPDATE public.quiz_sessions qs
  SET
    status = 'completed',
    correct_count = v_correct_count,
    total_questions = v_denom,
    completed_at = COALESCE(qs.completed_at, v_completed_at)
  WHERE qs.id = p_session_id
    AND qs.user_id = v_uid;

  RETURN QUERY
  SELECT
    qs.id,
    qs.user_id,
    qs.exam_id,
    qs.mode::TEXT,
    COALESCE(qs.total_questions, v_denom)::INTEGER,
    COALESCE(qs.correct_count, v_correct_count)::INTEGER,
    v_score AS score_pct,
    qs.duration_limit_sec,
    qs.started_at,
    COALESCE(qs.completed_at, v_completed_at) AS completed_at
  FROM public.quiz_sessions qs
  WHERE qs.id = p_session_id
    AND qs.user_id = v_uid;
END;
supabase\migrations\20261212_session_integrity_and_parent_report.sql;

REVOKE ALL ON FUNCTION public.finalize_quiz_session(UUID, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_quiz_session(UUID, INTEGER) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_public_parent_report(
  p_share_token TEXT
)
RETURNS TABLE (
  student_first_name TEXT,
  questions_solved INTEGER,
  accuracy_pct INTEGER,
  study_minutes INTEGER,
  predicted_score INTEGER,
  period_hours INTEGER,
  expired BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS supabase\migrations\20261212_session_integrity_and_parent_report.sql
DECLARE
  v_clean_token TEXT := TRIM(COALESCE(p_share_token, ''));
  v_sub RECORD;
  v_first_name TEXT;
  v_since TIMESTAMPTZ := NOW() - INTERVAL '24 hours';
  v_solved INTEGER := 0;
  v_correct INTEGER := 0;
  v_sec INTEGER := 0;
  v_acc INTEGER := 0;
  v_mins INTEGER := 0;
  v_pred INTEGER := 0;
BEGIN
  IF v_clean_token = '' THEN
    RETURN;
  END IF;

  SELECT *
  INTO v_sub
  FROM public.parent_report_subscriptions prs
  WHERE prs.parent_share_token = v_clean_token
    AND COALESCE(prs.is_enabled, TRUE) = TRUE
    AND COALESCE(prs.pdpl_consent_accepted, FALSE) = TRUE
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF v_sub.parent_share_expires_at IS NOT NULL AND v_sub.parent_share_expires_at <= NOW() THEN
    RETURN QUERY
    SELECT
      NULL::TEXT,
      0,
      0,
      0,
      0,
      24,
      TRUE;
    RETURN;
  END IF;

  SELECT
    COALESCE(NULLIF(SPLIT_PART(TRIM(COALESCE(p.full_name, '')), ' ', 1), ''), 'طالبنا')
  INTO v_first_name
  FROM public.profiles p
  WHERE p.id = v_sub.user_id;

  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(CASE WHEN qa.is_correct THEN 1 ELSE 0 END), 0)::INTEGER,
    COALESCE(SUM(COALESCE(qa.time_spent_sec, 0)), 0)::INTEGER
  INTO v_solved, v_correct, v_sec
  FROM public.question_attempts qa
  WHERE qa.user_id = v_sub.user_id
    AND qa.created_at >= v_since;

  v_acc := CASE WHEN v_solved > 0 THEN ROUND((v_correct::NUMERIC / v_solved::NUMERIC) * 100)::INTEGER ELSE 0 END;
  v_mins := ROUND(v_sec::NUMERIC / 60)::INTEGER;
  v_pred := CASE WHEN v_solved > 0 THEN LEAST(99, GREATEST(0, ROUND(v_acc * 0.96)::INTEGER)) ELSE 0 END;

  RETURN QUERY
  SELECT
    COALESCE(v_first_name, 'طالبنا'),
    v_solved,
    v_acc,
    v_mins,
    v_pred,
    24,
    FALSE;
END;
supabase\migrations\20261212_session_integrity_and_parent_report.sql;

REVOKE ALL ON FUNCTION public.get_public_parent_report(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_parent_report(TEXT) TO anon, authenticated, service_role;