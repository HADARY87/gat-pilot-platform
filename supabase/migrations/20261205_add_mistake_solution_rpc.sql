-- ============================================================================
-- Safe SECURITY DEFINER RPC: Reveals correct_option & explanation_ar ONLY
-- for questions the authenticated student has already attempted or missed.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_mistake_question_solution(
  p_question_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_has_access BOOLEAN := FALSE;
  v_result JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.student_mistakes sm
    WHERE sm.user_id = v_user_id AND sm.question_id = p_question_id
    UNION ALL
    SELECT 1
    FROM public.question_attempts qa
    WHERE qa.user_id = v_user_id AND qa.question_id = p_question_id
  )
  INTO v_has_access;

  IF NOT v_has_access THEN
    RETURN NULL;
  END IF;

  SELECT jsonb_build_object(
    'correct_option', q.correct_option,
    'explanation_ar', COALESCE(q.explanation_ar, ''),
    'video_url', q.video_url
  )
  INTO v_result
  FROM public.questions q
  WHERE q.id = p_question_id
  LIMIT 1;

  RETURN v_result;
END;
$$;
