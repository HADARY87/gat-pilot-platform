BEGIN;

CREATE OR REPLACE FUNCTION public.sync_spaced_repetition_progress(
  p_question_id UUID,
  p_is_correct BOOLEAN,
  p_time_spent_sec INTEGER,
  p_target_time_sec INTEGER,
  p_prev_consecutive INTEGER DEFAULT 0,
  p_prev_stage INTEGER DEFAULT 0
)
RETURNS TABLE (
  next_consecutive INTEGER,
  next_stage INTEGER,
  is_mastered BOOLEAN,
  next_review_days INTEGER,
  next_review_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_is_fast_correct BOOLEAN := FALSE;
  v_next_consecutive INTEGER := 0;
  v_is_mastered BOOLEAN := FALSE;
  v_next_stage INTEGER := 0;
  v_next_review_days INTEGER := 1;
  v_next_review_at TIMESTAMPTZ := NOW() + INTERVAL '1 day';
  v_target INTEGER := GREATEST(COALESCE(p_target_time_sec, 60), 1);
  v_spent INTEGER := GREATEST(COALESCE(p_time_spent_sec, 0), 0);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  IF p_question_id IS NULL THEN
    RAISE EXCEPTION 'Invalid question_id';
  END IF;

  v_is_fast_correct := COALESCE(p_is_correct, FALSE) AND (v_spent <= v_target);
  v_next_consecutive := CASE WHEN v_is_fast_correct THEN GREATEST(COALESCE(p_prev_consecutive, 0), 0) + 1 ELSE 0 END;
  v_is_mastered := v_is_fast_correct AND (v_next_consecutive >= 2);
  v_next_stage := CASE WHEN v_is_fast_correct THEN LEAST(3, GREATEST(COALESCE(p_prev_stage, 0), 0) + 1) ELSE 0 END;
  v_next_review_days := CASE
    WHEN v_is_mastered THEN 30
    WHEN v_next_stage = 2 THEN 7
    WHEN v_next_stage = 1 THEN 3
    ELSE 1
  END;
  v_next_review_at := NOW() + make_interval(days => v_next_review_days);

  IF to_regclass('public.student_mistakes') IS NOT NULL THEN
    UPDATE public.student_mistakes sm
    SET
      srs_stage = v_next_stage,
      is_mastered = v_is_mastered,
      next_review_at = v_next_review_at,
      updated_at = NOW()
    WHERE sm.user_id = v_uid
      AND sm.question_id = p_question_id;
  END IF;

  RETURN QUERY
  SELECT
    v_next_consecutive,
    v_next_stage,
    v_is_mastered,
    v_next_review_days,
    v_next_review_at;
END;
$$;

REVOKE ALL ON FUNCTION public.sync_spaced_repetition_progress(UUID, BOOLEAN, INTEGER, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_spaced_repetition_progress(UUID, BOOLEAN, INTEGER, INTEGER, INTEGER, INTEGER) TO authenticated, service_role;

DO $$
DECLARE
  v_fn RECORD;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure AS fn_sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'get_public_diagnostic_questions'
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', v_fn.fn_sig);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', v_fn.fn_sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role', v_fn.fn_sig);
  END LOOP;
END
$$;

COMMIT;
