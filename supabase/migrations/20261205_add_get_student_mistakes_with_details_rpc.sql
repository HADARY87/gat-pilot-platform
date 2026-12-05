-- ============================================================================
-- Secure RPC: get_student_mistakes_with_details(p_exam_id UUID DEFAULT NULL)
-- Uses RETURNS JSONB to prevent any column-type mismatch across Postgres versions.
-- Guardrail 4 compliant: strictly scoped to `sm.user_id = auth.uid()`.
-- ============================================================================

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

DROP FUNCTION IF EXISTS public.get_student_mistakes_with_details(UUID);

CREATE OR REPLACE FUNCTION public.get_student_mistakes_with_details(
  p_exam_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_result JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', sm.id,
        'user_id', sm.user_id,
        'question_id', sm.question_id,
        'skill_id', sm.skill_id,
        'exam_id', q.exam_id,
        'section_id', q.section_id,
        'srs_stage', COALESCE(sm.srs_stage, 0),
        'review_stage', COALESCE(sm.review_stage, sm.srs_stage, 0),
        'consecutive_correct', COALESCE(sm.consecutive_correct, 0),
        'wrong_count', COALESCE(sm.wrong_count, 1),
        'last_selected_option', NULLIF(TRIM(COALESCE(sm.last_selected_option, '')), ''),
        'mistake_reason', sm.mistake_reason,
        'next_review_at', sm.next_review_at,
        'is_mastered', COALESCE(sm.is_mastered, FALSE),
        'updated_at', sm.updated_at,
        'question_type', q.question_type,
        'stem_ar', q.stem_ar,
        'media_rel_path', q.media_rel_path,
        'option_a', q.option_a,
        'option_b', q.option_b,
        'option_c', q.option_c,
        'option_d', q.option_d,
        'correct_option', NULLIF(TRIM(COALESCE(q.correct_option, '')), ''),
        'explanation_ar', COALESCE(q.explanation_ar, ''),
        'passage_text', q.passage_text,
        'audio_url', q.audio_url,
        'video_url', q.video_url,
        'target_time_sec', COALESCE(q.target_time_sec, 45),
        'difficulty_level', COALESCE(q.difficulty_level, 2),
        'skill_title_ar', COALESCE(sk.title_ar, 'مهارة قدرات'),
        'skill_video_url', sk.video_url,
        'section_title_ar', COALESCE(sec.title_ar, '')
      )
      ORDER BY sm.next_review_at ASC
    ),
    '[]'::jsonb
  )
  INTO v_result
  FROM public.student_mistakes sm
  INNER JOIN public.questions q ON q.id = sm.question_id
  LEFT JOIN public.skills sk ON sk.id = sm.skill_id
  LEFT JOIN public.sections sec ON sec.id = q.section_id
  WHERE sm.user_id = v_user_id
    AND (p_exam_id IS NULL OR q.exam_id = p_exam_id);

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_student_mistakes_with_details(UUID) TO authenticated;
