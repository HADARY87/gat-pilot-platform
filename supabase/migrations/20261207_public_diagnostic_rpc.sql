-- ============================================================================
-- Step 5: Public Free Diagnostic Exam RPCs (No Login Required)
-- 1. `get_public_diagnostic_questions(p_exam_slug, p_limit)` — returns up to 20
--    published, active questions distributed across core skills WITHOUT exposing
--    `correct_option` or `explanation_ar`.
-- 2. `grade_public_diagnostic(p_answers)` — grades up to 25 submitted answers
--    server-side and returns aggregate accuracy + per-skill breakdown only.
-- Idempotent & safe for both `anon` and `authenticated` roles.
-- ============================================================================

BEGIN;

DROP FUNCTION IF EXISTS public.get_public_diagnostic_questions(TEXT, INT);

CREATE OR REPLACE FUNCTION public.get_public_diagnostic_questions(
  p_exam_slug TEXT,
  p_limit INT DEFAULT 20
)
RETURNS TABLE (
  id UUID,
  exam_id UUID,
  section_id UUID,
  skill_id UUID,
  skill_title_ar TEXT,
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
  listening_script TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_exam_id UUID;
  v_safe_limit INT := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 20);
BEGIN
  SELECT e.id
  INTO v_exam_id
  FROM public.exams e
  WHERE e.slug = LOWER(TRIM(p_exam_slug))
    AND e.is_active = TRUE
  LIMIT 1;

  IF v_exam_id IS NULL THEN
    RAISE EXCEPTION 'Exam not found';
  END IF;

  -- Distribute evenly across skills via round-robin per skill_id
  RETURN QUERY
  WITH ranked AS (
    SELECT
      q.id,
      q.exam_id,
      q.section_id,
      q.skill_id,
      COALESCE(sk.title_ar, 'مهارة عامة') AS skill_title_ar,
      q.question_type,
      q.stem_ar,
      q.media_rel_path,
      q.option_a,
      q.option_b,
      q.option_c,
      q.option_d,
      q.target_time_sec,
      q.difficulty_level,
      q.passage_text,
      q.audio_url,
      q.listening_script,
      ROW_NUMBER() OVER (PARTITION BY q.skill_id ORDER BY random()) AS skill_rn
    FROM public.questions q
    LEFT JOIN public.skills sk ON sk.id = q.skill_id
    WHERE q.exam_id = v_exam_id
      AND q.is_published = TRUE
      AND COALESCE(q.lifecycle_status, 'active') = 'active'
  )
  SELECT
    r.id,
    r.exam_id,
    r.section_id,
    r.skill_id,
    r.skill_title_ar,
    r.question_type,
    r.stem_ar,
    r.media_rel_path,
    r.option_a,
    r.option_b,
    r.option_c,
    r.option_d,
    r.target_time_sec,
    r.difficulty_level,
    r.passage_text,
    r.audio_url,
    r.listening_script
  FROM ranked r
  ORDER BY r.skill_rn ASC, random()
  LIMIT v_safe_limit;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_public_diagnostic_questions(TEXT, INT) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.grade_public_diagnostic(JSONB);

CREATE OR REPLACE FUNCTION public.grade_public_diagnostic(
  p_answers JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' THEN
    RETURN jsonb_build_object(
      'total_answered', 0,
      'correct_count', 0,
      'skill_breakdown', '[]'::JSONB
    );
  END IF;

  WITH submitted AS (
    SELECT
      (elem->>'question_id')::UUID AS question_id,
      UPPER(TRIM(COALESCE(elem->>'selected_option', ''))) AS selected_option
    FROM jsonb_array_elements(p_answers) WITH ORDINALITY AS t(elem, ord)
    WHERE ord <= 25
      AND (elem->>'question_id') ~* '^[0-9a-f-]{36}$'
  ),
  evaluated AS (
    SELECT
      q.id AS question_id,
      q.skill_id,
      COALESCE(sk.title_ar, 'مهارة عامة') AS skill_title_ar,
      (s.selected_option <> '' AND s.selected_option = UPPER(TRIM(q.correct_option))) AS is_correct
    FROM submitted s
    JOIN public.questions q ON q.id = s.question_id
    LEFT JOIN public.skills sk ON sk.id = q.skill_id
    WHERE q.is_published = TRUE
  ),
  per_skill AS (
    SELECT
      e.skill_id,
      e.skill_title_ar,
      COUNT(*)::INT AS total,
      SUM(CASE WHEN e.is_correct THEN 1 ELSE 0 END)::INT AS correct,
      CASE
        WHEN COUNT(*) > 0 THEN ROUND((SUM(CASE WHEN e.is_correct THEN 1 ELSE 0 END)::NUMERIC / COUNT(*)) * 100)::INT
        ELSE 0
      END AS accuracy_pct
    FROM evaluated e
    GROUP BY e.skill_id, e.skill_title_ar
    ORDER BY accuracy_pct ASC, total DESC
  )
  SELECT jsonb_build_object(
    'total_answered', (SELECT COUNT(*)::INT FROM evaluated),
    'correct_count', (SELECT COALESCE(SUM(CASE WHEN is_correct THEN 1 ELSE 0 END), 0)::INT FROM evaluated),
    'skill_breakdown', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'skill_id', ps.skill_id,
            'skill_title_ar', ps.skill_title_ar,
            'total', ps.total,
            'correct', ps.correct,
            'accuracy_pct', ps.accuracy_pct
          )
        )
        FROM per_skill ps
      ),
      '[]'::JSONB
    )
  )
  INTO v_result;

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.grade_public_diagnostic(JSONB) TO anon, authenticated;

COMMIT;
