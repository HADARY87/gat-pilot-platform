-- ============================================================================
-- Migration: Update `get_quiz_questions` RPC to return STEP stimulus fields
-- (`passage_text`, `audio_url`, `video_url`, `listening_script`) explicitly
-- and filter active lifecycle questions only.
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_quiz_questions(TEXT, TEXT, INT, UUID[]);

CREATE OR REPLACE FUNCTION public.get_quiz_questions(
  p_exam_slug TEXT,
  p_mode TEXT,
  p_limit INT DEFAULT 15,
  p_skill_ids UUID[] DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  exam_id UUID,
  section_id UUID,
  skill_id UUID,
  question_type TEXT,
  stem_ar TEXT,
  media_rel_path TEXT,
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  target_time_sec INT,
  difficulty_level SMALLINT,
  passage_text TEXT,
  audio_url TEXT,
  video_url TEXT,
  listening_script TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_exam_id UUID;
  v_safe_limit INT := LEAST(GREATEST(COALESCE(p_limit, 15), 1), 60);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT e.id INTO v_exam_id FROM public.exams e WHERE e.slug = p_exam_slug AND e.is_active = TRUE;
  IF v_exam_id IS NULL THEN
    RAISE EXCEPTION 'Exam not found';
  END IF;

  IF p_mode <> 'diagnostic' AND NOT public.has_active_subscription(v_uid) THEN
    RAISE EXCEPTION 'Active subscription required for mode: %', p_mode;
  END IF;

  IF p_mode = 'mistake_review' THEN
    RETURN QUERY
    SELECT
      q.id, q.exam_id, q.section_id, q.skill_id, q.question_type,
      q.stem_ar, q.media_rel_path, q.option_a, q.option_b, q.option_c, q.option_d,
      q.target_time_sec, q.difficulty_level,
      q.passage_text, q.audio_url, q.video_url, q.listening_script
    FROM public.student_mistakes sm
    JOIN public.questions q ON q.id = sm.question_id
    WHERE sm.user_id = v_uid
      AND sm.is_mastered = FALSE
      AND sm.next_review_at <= NOW()
      AND q.is_published = TRUE
      AND COALESCE(q.lifecycle_status, 'active') = 'active'
      AND q.exam_id = v_exam_id
    ORDER BY sm.next_review_at ASC
    LIMIT v_safe_limit;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    q.id, q.exam_id, q.section_id, q.skill_id, q.question_type,
    q.stem_ar, q.media_rel_path, q.option_a, q.option_b, q.option_c, q.option_d,
    q.target_time_sec, q.difficulty_level,
    q.passage_text, q.audio_url, q.video_url, q.listening_script
  FROM public.questions q
  WHERE q.exam_id = v_exam_id
    AND q.is_published = TRUE
    AND COALESCE(q.lifecycle_status, 'active') = 'active'
    AND (p_mode <> 'diagnostic' OR q.is_diagnostic_eligible = TRUE)
    AND (p_skill_ids IS NULL OR array_length(p_skill_ids, 1) IS NULL OR q.skill_id = ANY(p_skill_ids))
  ORDER BY random()
  LIMIT v_safe_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_quiz_questions(TEXT, TEXT, INT, UUID[]) TO authenticated;
