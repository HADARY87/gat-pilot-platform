BEGIN;

CREATE TABLE IF NOT EXISTS public.diagnostic_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_slug TEXT NOT NULL,
  question_ids UUID[] NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '45 minutes'),
  submitted_at TIMESTAMPTZ NULL
);

ALTER TABLE public.diagnostic_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client access to diagnostic_sessions" ON public.diagnostic_sessions;
CREATE POLICY "No direct client access to diagnostic_sessions"
  ON public.diagnostic_sessions
  FOR ALL
  TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

REVOKE ALL ON TABLE public.diagnostic_sessions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.diagnostic_sessions TO service_role;

CREATE OR REPLACE FUNCTION public.start_public_diagnostic(
  p_section_slug TEXT DEFAULT 'all',
  p_limit INT DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 15), 1), 25);
  v_session_id UUID;
  v_expires_at TIMESTAMPTZ;
  v_questions JSONB;
  v_q_ids UUID[];
BEGIN
  WITH selected_q AS (
    SELECT
      q.id,
      q.stem_ar,
      q.option_a,
      q.option_b,
      q.option_c,
      q.option_d,
      q.media_rel_path,
      q.passage_text,
      q.skill_id,
      COALESCE(sk.title_ar, 'مهارة عامة') AS skill_title_ar,
      q.difficulty_level,
      q.target_time_sec
    FROM public.questions q
    LEFT JOIN public.skills sk ON sk.id = q.skill_id
    WHERE q.is_published = TRUE
      AND COALESCE(q.is_diagnostic_eligible, TRUE) = TRUE
    ORDER BY random()
    LIMIT v_limit
  )
  SELECT
    COALESCE(ARRAY_AGG(id), '{}'::UUID[]),
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'stem_ar', stem_ar,
          'option_a', option_a,
          'option_b', option_b,
          'option_c', option_c,
          'option_d', option_d,
          'media_rel_path', media_rel_path,
          'passage_text', passage_text,
          'skill_id', skill_id,
          'skill_title_ar', skill_title_ar,
          'difficulty_level', difficulty_level,
          'target_time_sec', target_time_sec
        )
      ),
      '[]'::JSONB
    )
  INTO v_q_ids, v_questions
  FROM selected_q;

  INSERT INTO public.diagnostic_sessions (section_slug, question_ids)
  VALUES (COALESCE(NULLIF(TRIM(p_section_slug), ''), 'all'), v_q_ids)
  RETURNING id, expires_at INTO v_session_id, v_expires_at;

  RETURN jsonb_build_object(
    'session_id', v_session_id,
    'expires_at', v_expires_at,
    'questions', v_questions
  );
END;
$$;

REVOKE ALL ON FUNCTION public.start_public_diagnostic(TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.start_public_diagnostic(TEXT, INT) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.grade_public_diagnostic(
  p_session_id UUID,
  p_answers JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_session public.diagnostic_sessions%ROWTYPE;
  v_result JSONB;
BEGIN
  IF p_session_id IS NULL OR p_answers IS NULL OR jsonb_typeof(p_answers) <> 'array' THEN
    RETURN jsonb_build_object(
      'total_answered', 0,
      'correct_count', 0,
      'skill_breakdown', '[]'::JSONB
    );
  END IF;

  SELECT *
  INTO v_session
  FROM public.diagnostic_sessions
  WHERE id = p_session_id;

  IF NOT FOUND OR v_session.submitted_at IS NOT NULL OR NOW() > v_session.expires_at THEN
    RETURN jsonb_build_object(
      'total_answered', 0,
      'correct_count', 0,
      'skill_breakdown', '[]'::JSONB
    );
  END IF;

  UPDATE public.diagnostic_sessions
  SET submitted_at = NOW()
  WHERE id = p_session_id
    AND submitted_at IS NULL;

  WITH submitted AS (
    SELECT DISTINCT ON ((elem->>'question_id')::UUID)
      (elem->>'question_id')::UUID AS question_id,
      UPPER(TRIM(COALESCE(elem->>'selected_option', ''))) AS selected_option
    FROM jsonb_array_elements(p_answers) WITH ORDINALITY AS t(elem, ord)
    WHERE ord <= 25
      AND (elem->>'question_id') ~* '^[0-9a-f-]{36}$'
      AND ((elem->>'question_id')::UUID = ANY(v_session.question_ids))
    ORDER BY (elem->>'question_id')::UUID, ord ASC
  ),
  evaluated AS (
    SELECT
      q.id AS question_id,
      q.skill_id,
      COALESCE(sk.title_ar, 'مهارة عامة') AS skill_title_ar,
      (s.selected_option IN ('A', 'B', 'C', 'D') AND s.selected_option = UPPER(TRIM(q.correct_option))) AS is_correct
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

REVOKE ALL ON FUNCTION public.grade_public_diagnostic(UUID, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.grade_public_diagnostic(UUID, JSONB) TO anon, authenticated, service_role;

COMMIT;
