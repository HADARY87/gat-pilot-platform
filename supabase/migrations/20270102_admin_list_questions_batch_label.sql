-- ============================================================================
-- STEP content factory repair (2027-01-02): additive only.
-- Extends admin_list_questions to also return batch_label, content_hash and
-- lifecycle_status so the AI Content Studio can group staged factory drafts
-- by set (batch_label = STEP-LF-<code> / STEP-RD-<code>) and show dedupe
-- hashes. Until this is applied, the client groups drafts by identical
-- listening_script/passage_text instead — nothing breaks either way.
--
-- STATUS: written, NOT applied. Mohamed reviews and applies it himself in
-- the Supabase SQL editor. No data is modified; the function body is the
-- 20261229 version with three columns added to the select list.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.admin_list_questions(
  p_exam_id UUID,
  p_limit INT DEFAULT 1000,
  p_offset INT DEFAULT 0
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 1000), 1), 1000);
  v_offset INT := GREATEST(COALESCE(p_offset, 0), 0);
  v_result JSONB;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(r)), '[]'::JSONB)
  INTO v_result
  FROM (
    SELECT
      q.id, q.exam_id, q.section_id, q.skill_id, q.question_type, q.stem_ar,
      q.media_rel_path, q.option_a, q.option_b, q.option_c, q.option_d,
      q.correct_option, q.explanation_ar, q.distractor_explanations,
      q.target_time_sec, q.difficulty_level, q.is_diagnostic_eligible,
      q.is_published, q.passage_text, q.audio_url, q.video_url,
      q.listening_script, q.quick_trick, q.audio_lang,
      q.batch_label, q.content_hash, q.lifecycle_status,
      q.is_explanation_complete, q.created_at
    FROM public.questions q
    WHERE q.exam_id = p_exam_id
    ORDER BY q.created_at DESC
    LIMIT v_limit
    OFFSET v_offset
  ) r;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_questions(UUID, INT, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_questions(UUID, INT, INT) TO authenticated, service_role;
