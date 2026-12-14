BEGIN;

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
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_session RECORD;
  v_question RECORD;
  v_attempt RECORD;
  v_opt TEXT := UPPER(TRIM(COALESCE(p_selected_option, '')));
  v_time_sec INTEGER := LEAST(GREATEST(COALESCE(p_time_spent_sec, 0), 0), 300);
  v_is_correct BOOLEAN := FALSE;
  v_quadrant TEXT := 'slow_incorrect';
  v_target_sec INTEGER := 60;
  v_now TIMESTAMPTZ := NOW();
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

  IF COALESCE(v_session.status, 'in_progress') <> 'in_progress' OR v_session.completed_at IS NOT NULL THEN
    RAISE EXCEPTION 'Session is not in progress';
  END IF;

  IF v_session.duration_limit_sec IS NOT NULL
     AND v_session.duration_limit_sec > 0
     AND v_session.started_at IS NOT NULL
     AND (v_now - v_session.started_at) > (make_interval(secs => v_session.duration_limit_sec) + INTERVAL '15 seconds') THEN
    RAISE EXCEPTION 'Session time limit exceeded';
  END IF;

  SELECT *
  INTO v_question
  FROM public.questions q
  WHERE q.id = p_question_id
    AND q.is_published = TRUE
    AND (v_session.exam_id IS NULL OR q.exam_id IS NULL OR q.exam_id = v_session.exam_id);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not available for this session';
  END IF;

  SELECT *
  INTO v_attempt
  FROM public.question_attempts qa
  WHERE qa.session_id = p_session_id
    AND qa.question_id = p_question_id
    AND qa.user_id = v_uid
  LIMIT 1;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'is_correct', COALESCE(v_attempt.is_correct, FALSE),
      'correct_option', UPPER(TRIM(COALESCE(v_question.correct_option, ''))),
      'target_time_sec', COALESCE(v_question.target_time_sec, 60),
      'time_spent_sec', COALESCE(v_attempt.time_spent_sec, v_time_sec),
      'speed_quadrant', COALESCE(v_attempt.speed_quadrant, 'fast_correct'),
      'explanation_ar', COALESCE(v_question.explanation_ar, ''),
      'selected_distractor_reason', ''
    );
  END IF;

  v_is_correct := (v_opt = UPPER(TRIM(COALESCE(v_question.correct_option, ''))));
  v_target_sec := COALESCE(v_question.target_time_sec, 60);

  IF v_is_correct AND v_time_sec <= v_target_sec THEN
    v_quadrant := 'fast_correct';
  ELSIF v_is_correct AND v_time_sec > v_target_sec THEN
    v_quadrant := 'slow_correct';
  ELSIF (NOT v_is_correct) AND v_time_sec <= v_target_sec THEN
    v_quadrant := 'fast_incorrect';
  ELSE
    v_quadrant := 'slow_incorrect';
  END IF;

  INSERT INTO public.question_attempts (
    user_id,
    session_id,
    question_id,
    skill_id,
    selected_option,
    is_correct,
    time_spent_sec,
    speed_quadrant,
    created_at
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
    v_now
  )
  ON CONFLICT (session_id, question_id) DO NOTHING;

  RETURN jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option', UPPER(TRIM(COALESCE(v_question.correct_option, ''))),
    'target_time_sec', v_target_sec,
    'time_spent_sec', v_time_sec,
    'speed_quadrant', v_quadrant,
    'explanation_ar', COALESCE(v_question.explanation_ar, ''),
    'selected_distractor_reason', ''
  );
END;
$$;

REVOKE ALL ON FUNCTION public.submit_question_answer(UUID, UUID, TEXT, INTEGER, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_question_answer(UUID, UUID, TEXT, INTEGER, BOOLEAN) TO authenticated, service_role;

COMMIT;
