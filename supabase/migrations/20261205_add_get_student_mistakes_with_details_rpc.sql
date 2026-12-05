-- ============================================================================
-- Secure RPC: get_student_mistakes_with_details(p_exam_id UUID DEFAULT NULL)
-- Returns the authenticated student's own mistake rows joined with full
-- question text, options A-D, correct_option, explanation_ar, media/video,
-- skill_title_ar, and section_title_ar.
-- Guardrail 4 compliant: strictly scoped to `sm.user_id = auth.uid()`.
-- ============================================================================

-- Ensure optional Phase 3 & Phase 4 columns exist so the RPC compiles cleanly on any DB
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS passage_text TEXT,
  ADD COLUMN IF NOT EXISTS audio_url TEXT,
  ADD COLUMN IF NOT EXISTS video_url TEXT;

ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS video_url TEXT;

ALTER TABLE public.student_mistakes
  ADD COLUMN IF NOT EXISTS mistake_reason TEXT,
  ADD COLUMN IF NOT EXISTS review_stage SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS consecutive_correct SMALLINT NOT NULL DEFAULT 0;

-- Ensure authenticated users can read public_questions_view as fallback
GRANT SELECT ON public.public_questions_view TO authenticated;

CREATE OR REPLACE FUNCTION public.get_student_mistakes_with_details(
  p_exam_id UUID DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  question_id UUID,
  skill_id UUID,
  exam_id UUID,
  section_id UUID,
  srs_stage SMALLINT,
  review_stage SMALLINT,
  consecutive_correct SMALLINT,
  wrong_count INT,
  last_selected_option TEXT,
  mistake_reason TEXT,
  next_review_at TIMESTAMPTZ,
  is_mastered BOOLEAN,
  updated_at TIMESTAMPTZ,
  question_type TEXT,
  stem_ar TEXT,
  media_rel_path TEXT,
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  correct_option TEXT,
  explanation_ar TEXT,
  passage_text TEXT,
  audio_url TEXT,
  video_url TEXT,
  target_time_sec INT,
  difficulty_level SMALLINT,
  skill_title_ar TEXT,
  skill_video_url TEXT,
  section_title_ar TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
BEGIN
  IF v_user_id IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    sm.id,
    sm.user_id,
    sm.question_id,
    sm.skill_id,
    q.exam_id,
    q.section_id,
    sm.srs_stage,
    COALESCE(sm.review_stage, sm.srs_stage)::SMALLINT AS review_stage,
    COALESCE(sm.consecutive_correct, 0)::SMALLINT AS consecutive_correct,
    sm.wrong_count,
    TRIM(sm.last_selected_option)::TEXT AS last_selected_option,
    sm.mistake_reason,
    sm.next_review_at,
    sm.is_mastered,
    sm.updated_at,
    q.question_type,
    q.stem_ar,
    q.media_rel_path,
    q.option_a,
    q.option_b,
    q.option_c,
    q.option_d,
    TRIM(q.correct_option)::TEXT AS correct_option,
    COALESCE(q.explanation_ar, '')::TEXT AS explanation_ar,
    q.passage_text,
    q.audio_url,
    q.video_url,
    q.target_time_sec,
    q.difficulty_level,
    COALESCE(sk.title_ar, 'مهارة قدرات')::TEXT AS skill_title_ar,
    sk.video_url AS skill_video_url,
    COALESCE(sec.title_ar, '')::TEXT AS section_title_ar
  FROM public.student_mistakes sm
  INNER JOIN public.questions q ON q.id = sm.question_id
  LEFT JOIN public.skills sk ON sk.id = sm.skill_id
  LEFT JOIN public.sections sec ON sec.id = q.section_id
  WHERE sm.user_id = v_user_id
    AND (p_exam_id IS NULL OR q.exam_id = p_exam_id)
  ORDER BY sm.next_review_at ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_student_mistakes_with_details(UUID) TO authenticated;
