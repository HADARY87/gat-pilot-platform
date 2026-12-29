-- ============================================================================
-- Fix Live PGRST203 Overload Conflict + speed_quadrant CHECK Constraint
-- (2026-12-29)
--
-- Root causes fixed:
--   1. Live DB had TWO overloads of public.submit_question_answer:
--        - (..., p_selected_option => character, ...)
--        - (..., p_selected_option => text, ...)
--      causing PostgREST HTTP 300 PGRST203 on every submit attempt.
--   2. question_attempts.speed_quadrant CHECK constraint permits only:
--        ('fast_correct', 'slow_correct', 'rushed_wrong', 'slow_wrong').
--   3. Triggers NOTIFY pgrst, 'reload schema' so cached overloads clear immediately.
--
-- DO NOT RUN LIVE WITHOUT MOHAMED'S APPROVAL.
-- ============================================================================

BEGIN;

-- Drop EVERY overload of public.submit_question_answer (character, text, etc.)
DO $$
DECLARE
  v_fn RECORD;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure AS fn_sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'submit_question_answer'
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s', v_fn.fn_sig);
  END LOOP;
END
$$;

CREATE OR REPLACE FUNCTION public.submit_question_answer(
  p_session_id UUID,
  p_question_id UUID,
  p_selected_option TEXT,
  p_time_spent_sec INTEGER DEFAULT 0,
  p_flagged_for_review BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_session RECORD;
  v_sjson JSONB;
  v_question RECORD;
  v_qjson JSONB;
  v_attempt RECORD;
  v_ajson JSONB;
  v_opt TEXT := UPPER(TRIM(COALESCE(p_selected_option, '')));
  v_time_sec INTEGER := LEAST(GREATEST(COALESCE(p_time_spent_sec, 0), 0), 300);
  v_is_correct BOOLEAN := FALSE;
  v_quadrant TEXT := 'slow_wrong';
  v_target_sec INTEGER := 60;
  v_distractor_reason TEXT := '';
  v_now TIMESTAMPTZ := NOW();
  v_session_exam_id UUID;
  v_duration_limit INTEGER;
  v_started_at TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  IF p_session_id IS NULL OR p_question_id IS NULL OR v_opt NOT IN ('A', 'B', 'C', 'D') THEN
    RAISE EXCEPTION 'Invalid session, question, or option';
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

  v_sjson := to_jsonb(v_session);
  v_session_exam_id := NULLIF(v_sjson ->> 'exam_id', '')::UUID;
  v_duration_limit := NULLIF(v_sjson ->> 'duration_limit_sec', '')::INTEGER;
  v_started_at := NULLIF(v_sjson ->> 'started_at', '')::TIMESTAMPTZ;

  IF COALESCE(v_sjson ->> 'status', 'in_progress') <> 'in_progress'
     OR NULLIF(v_sjson ->> 'completed_at', '') IS NOT NULL THEN
    RAISE EXCEPTION 'Session is not in progress';
  END IF;

  IF v_duration_limit IS NOT NULL
     AND v_duration_limit > 0
     AND v_started_at IS NOT NULL
     AND (v_now - v_started_at) > (make_interval(secs => v_duration_limit) + INTERVAL '15 seconds') THEN
    RAISE EXCEPTION 'Session time limit exceeded';
  END IF;

  SELECT *
  INTO v_question
  FROM public.questions q
  WHERE q.id = p_question_id
    AND q.is_published = TRUE
    AND COALESCE(q.is_active, TRUE) = TRUE
    AND q.retired_at IS NULL
    AND (v_session_exam_id IS NULL OR q.exam_id IS NULL OR q.exam_id = v_session_exam_id);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not available for this session';
  END IF;

  v_qjson := to_jsonb(v_question);

  SELECT *
  INTO v_attempt
  FROM public.question_attempts qa
  WHERE qa.session_id = p_session_id
    AND qa.question_id = p_question_id
    AND qa.user_id = v_uid
  LIMIT 1;

  IF FOUND THEN
    v_ajson := to_jsonb(v_attempt);
    IF NOT COALESCE((v_ajson ->> 'is_correct')::BOOLEAN, FALSE) THEN
      v_distractor_reason := COALESCE(
        v_qjson -> 'distractor_map' ->> UPPER(TRIM(COALESCE(v_ajson ->> 'selected_option', v_opt))),
        v_qjson -> 'distractor_explanations' ->> UPPER(TRIM(COALESCE(v_ajson ->> 'selected_option', v_opt))),
        ''
      );
    END IF;

    RETURN jsonb_build_object(
      'is_correct', COALESCE((v_ajson ->> 'is_correct')::BOOLEAN, FALSE),
      'correct_option', UPPER(TRIM(COALESCE(v_question.correct_option, ''))),
      'target_time_sec', COALESCE(v_question.target_time_sec, 60),
      'time_spent_sec', COALESCE(NULLIF(v_ajson ->> 'time_spent_sec', '')::INTEGER, v_time_sec),
      'speed_quadrant', COALESCE(NULLIF(v_ajson ->> 'speed_quadrant', ''), 'fast_correct'),
      'explanation_ar', COALESCE(v_question.explanation_ar, ''),
      'selected_distractor_reason', v_distractor_reason,
      'quick_trick', NULLIF(v_qjson ->> 'quick_trick', ''),
      'core_solution', NULLIF(v_qjson ->> 'core_solution', '')
    );
  END IF;

  v_is_correct := (v_opt = UPPER(TRIM(COALESCE(v_question.correct_option, ''))));
  v_target_sec := COALESCE(v_question.target_time_sec, 60);

  IF v_is_correct THEN
    IF v_time_sec <= v_target_sec THEN
      v_quadrant := 'fast_correct';
    ELSE
      v_quadrant := 'slow_correct';
    END IF;
  ELSE
    IF v_time_sec < (v_target_sec::numeric * 0.5) THEN
      v_quadrant := 'rushed_wrong';
    ELSE
      v_quadrant := 'slow_wrong';
    END IF;
  END IF;

  IF NOT v_is_correct THEN
    v_distractor_reason := COALESCE(
      v_qjson -> 'distractor_map' ->> v_opt,
      v_qjson -> 'distractor_explanations' ->> v_opt,
      ''
    );
  END IF;

  BEGIN
    INSERT INTO public.question_attempts (
      user_id,
      session_id,
      question_id,
      skill_id,
      selected_option,
      is_correct,
      time_spent_sec,
      speed_quadrant,
      flagged_for_review
    )
    VALUES (
      v_uid,
      p_session_id,
      p_question_id,
      v_question.skill_id,
      v_opt,
      v_is_correct,
      v_time_sec,
      v_quadrant,
      COALESCE(p_flagged_for_review, FALSE)
    );
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  IF to_regclass('public.student_mistakes') IS NOT NULL THEN
    BEGIN
      IF v_is_correct THEN
        UPDATE public.student_mistakes
        SET
          srs_stage = COALESCE(srs_stage, 0) + 1,
          is_mastered = CASE WHEN (COALESCE(srs_stage, 0) + 1) >= 3 THEN TRUE ELSE FALSE END,
          next_review_at = CASE
            WHEN (COALESCE(srs_stage, 0) + 1) = 1 THEN v_now + INTERVAL '3 days'
            WHEN (COALESCE(srs_stage, 0) + 1) = 2 THEN v_now + INTERVAL '7 days'
            ELSE v_now + INTERVAL '30 days'
          END,
          updated_at = v_now
        WHERE user_id = v_uid
          AND question_id = p_question_id
          AND is_mastered = FALSE;
      ELSE
        INSERT INTO public.student_mistakes (
          user_id,
          question_id,
          skill_id,
          wrong_count,
          last_selected_option,
          is_mastered,
          next_review_at,
          updated_at
        )
        VALUES (
          v_uid,
          p_question_id,
          v_question.skill_id,
          1,
          v_opt,
          FALSE,
          v_now + INTERVAL '1 day',
          v_now
        )
        ON CONFLICT (user_id, question_id) DO UPDATE SET
          wrong_count = COALESCE(public.student_mistakes.wrong_count, 0) + 1,
          last_selected_option = v_opt,
          is_mastered = FALSE,
          next_review_at = v_now + INTERVAL '1 day',
          updated_at = v_now;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      NULL;
    END;
  END IF;

  RETURN jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option', UPPER(TRIM(COALESCE(v_question.correct_option, ''))),
    'target_time_sec', v_target_sec,
    'time_spent_sec', v_time_sec,
    'speed_quadrant', v_quadrant,
    'explanation_ar', COALESCE(v_question.explanation_ar, ''),
    'selected_distractor_reason', v_distractor_reason,
    'quick_trick', NULLIF(v_qjson ->> 'quick_trick', ''),
    'core_solution', NULLIF(v_qjson ->> 'core_solution', '')
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_question_answer(UUID, UUID, TEXT, INTEGER, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_question_answer(UUID, UUID, TEXT, INTEGER, BOOLEAN) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
