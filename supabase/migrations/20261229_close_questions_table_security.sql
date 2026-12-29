-- ============================================================================
-- SECURITY CLOSURE: public.questions (2026-12-29)
-- Branch: security-questions-closure-20261229
-- Purpose:
--   1. Revoke ALL direct table privileges on public.questions from PUBLIC, anon, authenticated.
--   2. Replace ALL RLS policies on public.questions with a single admin-only policy.
--   3. Provide student-safe pre-answer view (public_questions_view) with security_barrier = true
--      excluding correct_option, explanation_ar, distractor_map, distractor_explanations,
--      core_solution, quick_trick, quick_trick_ar.
--   4. Upgrade get_quiz_questions RPC to return safe pre-answer fields INCLUDING diagram_svg,
--      eliminating direct student reads on public.questions.
--   5. Harden post-attempt reveal RPCs (submit_question_answer, get_question_solution,
--      get_mistake_question_solution, get_student_mistakes_with_details).
--   6. Harden public diagnostic RPCs (start_public_diagnostic capped at 20, single-use
--      grade_public_diagnostic) and revoke legacy get_public_diagnostic_questions.
--   7. Add admin-only SECURITY DEFINER RPCs for question CRUD/import/audit/media management
--      with protected-ID guards.
--
-- DO NOT APPLY LIVE UNTIL MOHAMED REVIEWS AND APPROVES THE PROOF REPORT.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. Idempotent schema & helper prerequisites
-- ----------------------------------------------------------------------------
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS diagram_svg TEXT;

DO $$
BEGIN
  IF to_regprocedure('public.has_admin_permission(text,uuid)') IS NULL THEN
    EXECUTE $fn$
      CREATE FUNCTION public.has_admin_permission(
        p_permission TEXT,
        p_user_id UUID DEFAULT auth.uid()
      )
      RETURNS BOOLEAN
      LANGUAGE sql
      STABLE
      SECURITY DEFINER
      SET search_path = public, pg_temp
      AS $body$
        SELECT public.is_admin(COALESCE(p_user_id, auth.uid()));
      $body$;
    $fn$;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 1. Revoke ALL direct table privileges on public.questions
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE public.questions FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.questions TO service_role;

-- ----------------------------------------------------------------------------
-- 2. Enforce strict RLS: drop ALL existing policies, install admin-only policy
-- ----------------------------------------------------------------------------
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  v_pol RECORD;
BEGIN
  FOR v_pol IN
    SELECT policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'questions'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.questions', v_pol.policyname);
  END LOOP;
END
$$;

CREATE POLICY "Admins manage questions"
  ON public.questions
  FOR ALL
  TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR public.has_admin_permission('questions.manage', auth.uid())
  )
  WITH CHECK (
    public.is_admin(auth.uid())
    OR public.has_admin_permission('questions.manage', auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 3. Student-safe pre-answer view (security_barrier = true, authenticated only)
--    Strictly excludes: correct_option, explanation_ar, distractor_map,
--    distractor_explanations, core_solution, quick_trick, quick_trick_ar.
-- ----------------------------------------------------------------------------
DROP VIEW IF EXISTS public.public_questions_view;

CREATE VIEW public.public_questions_view
WITH (security_barrier = true) AS
SELECT
  q.id,
  q.exam_id,
  q.section_id,
  q.skill_id,
  q.subject,
  q.grade_level,
  q.concept_id,
  q.cognitive_mode,
  q.question_type,
  q.stem_ar,
  q.media_rel_path,
  q.diagram_svg,
  q.option_a,
  q.option_b,
  q.option_c,
  q.option_d,
  q.target_time_sec,
  q.difficulty_level,
  q.passage_text,
  q.audio_url,
  q.video_url,
  q.listening_script,
  q.trigger_hint,
  q.is_published,
  q.lifecycle_status
FROM public.questions q
WHERE q.is_published = TRUE
  AND COALESCE(q.is_active, TRUE) = TRUE
  AND q.retired_at IS NULL
  AND COALESCE(q.lifecycle_status, 'active') = 'active';

REVOKE ALL ON TABLE public.public_questions_view FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.public_questions_view TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 4. Student quiz RPC (returns safe pre-answer columns INCLUDING diagram_svg)
-- ----------------------------------------------------------------------------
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
  subject TEXT,
  grade_level SMALLINT,
  concept_id TEXT,
  cognitive_mode TEXT,
  question_type TEXT,
  stem_ar TEXT,
  media_rel_path TEXT,
  diagram_svg TEXT,
  option_a TEXT,
  option_b TEXT,
  option_c TEXT,
  option_d TEXT,
  target_time_sec INT,
  difficulty_level SMALLINT,
  passage_text TEXT,
  audio_url TEXT,
  video_url TEXT,
  listening_script TEXT,
  trigger_hint TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_exam_id UUID;
  v_safe_limit INT := LEAST(GREATEST(COALESCE(p_limit, 15), 1), 60);
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT e.id
  INTO v_exam_id
  FROM public.exams e
  WHERE e.slug = LOWER(TRIM(COALESCE(p_exam_slug, '')))
    AND e.is_active = TRUE;

  IF v_exam_id IS NULL THEN
    RAISE EXCEPTION 'Exam not found';
  END IF;

  IF p_mode <> 'diagnostic' AND NOT public.has_active_subscription(v_uid) THEN
    RAISE EXCEPTION 'Active subscription required for mode: %', p_mode;
  END IF;

  IF p_mode = 'mistake_review' THEN
    RETURN QUERY
    SELECT
      q.id, q.exam_id, q.section_id, q.skill_id,
      q.subject, q.grade_level, q.concept_id, q.cognitive_mode,
      q.question_type, q.stem_ar, q.media_rel_path, q.diagram_svg,
      q.option_a, q.option_b, q.option_c, q.option_d,
      q.target_time_sec, q.difficulty_level,
      q.passage_text, q.audio_url, q.video_url, q.listening_script,
      q.trigger_hint
    FROM public.student_mistakes sm
    JOIN public.questions q ON q.id = sm.question_id
    WHERE sm.user_id = v_uid
      AND sm.is_mastered = FALSE
      AND sm.next_review_at <= NOW()
      AND q.is_published = TRUE
      AND COALESCE(q.is_active, TRUE) = TRUE
      AND q.retired_at IS NULL
      AND COALESCE(q.lifecycle_status, 'active') = 'active'
      AND q.exam_id = v_exam_id
    ORDER BY sm.next_review_at ASC
    LIMIT v_safe_limit;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    q.id, q.exam_id, q.section_id, q.skill_id,
    q.subject, q.grade_level, q.concept_id, q.cognitive_mode,
    q.question_type, q.stem_ar, q.media_rel_path, q.diagram_svg,
    q.option_a, q.option_b, q.option_c, q.option_d,
    q.target_time_sec, q.difficulty_level,
    q.passage_text, q.audio_url, q.video_url, q.listening_script,
    q.trigger_hint
  FROM public.questions q
  WHERE q.exam_id = v_exam_id
    AND q.is_published = TRUE
    AND COALESCE(q.is_active, TRUE) = TRUE
    AND q.retired_at IS NULL
    AND COALESCE(q.lifecycle_status, 'active') = 'active'
    AND (p_mode <> 'diagnostic' OR COALESCE(q.is_diagnostic_eligible, TRUE) = TRUE)
    AND (p_skill_ids IS NULL OR array_length(p_skill_ids, 1) IS NULL OR q.skill_id = ANY(p_skill_ids))
  ORDER BY random()
  LIMIT v_safe_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.get_quiz_questions(TEXT, TEXT, INT, UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_quiz_questions(TEXT, TEXT, INT, UUID[]) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Post-attempt reveal RPCs
-- ----------------------------------------------------------------------------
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
      speed_quadrant
    )
    VALUES (
      v_uid,
      p_session_id,
      p_question_id,
      v_question.skill_id,
      v_opt,
      v_is_correct,
      v_time_sec,
      v_quadrant
    );
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;

  IF NOT v_is_correct AND to_regclass('public.student_mistakes') IS NOT NULL THEN
    BEGIN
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

DROP FUNCTION IF EXISTS public.get_question_solution(UUID);

CREATE OR REPLACE FUNCTION public.get_question_solution(
  p_question_id UUID
)
RETURNS TABLE (
  question_id UUID,
  correct_answer TEXT,
  explanation_ar TEXT,
  quick_trick TEXT,
  audio_url TEXT,
  audio_lang TEXT,
  skill_id UUID,
  skill_title_ar TEXT,
  video_url TEXT,
  video_start_sec INTEGER,
  video_end_sec INTEGER,
  video_duration_sec INTEGER,
  is_video_ready BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  IF NOT (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.question_attempts qa
      WHERE qa.user_id = auth.uid()
        AND qa.question_id = p_question_id
    )
    OR EXISTS (
      SELECT 1
      FROM public.student_mistakes sm
      WHERE sm.user_id = auth.uid()
        AND sm.question_id = p_question_id
    )
  ) THEN
    RAISE EXCEPTION 'Forbidden: attempt the question before viewing the solution';
  END IF;

  RETURN QUERY
  SELECT
    q.id AS question_id,
    q.correct_option::TEXT AS correct_answer,
    q.explanation_ar,
    q.quick_trick,
    q.audio_url,
    COALESCE(q.audio_lang, 'ar-SA') AS audio_lang,
    q.skill_id,
    sk.title_ar AS skill_title_ar,
    COALESCE(q.video_url, sk.video_url) AS video_url,
    COALESCE(sk.video_start_sec, 0) AS video_start_sec,
    sk.video_end_sec,
    sk.video_duration_sec,
    COALESCE(sk.is_video_ready, FALSE) AS is_video_ready
  FROM public.questions q
  LEFT JOIN public.skills sk ON sk.id = q.skill_id
  WHERE q.id = p_question_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_question_solution(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_question_solution(UUID) TO authenticated, service_role;

DO $$
DECLARE
  v_fn RECORD;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure AS fn_sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('get_mistake_question_solution', 'get_student_mistakes_with_details')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', v_fn.fn_sig);
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', v_fn.fn_sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', v_fn.fn_sig);
  END LOOP;
END
$$;

-- ----------------------------------------------------------------------------
-- 6. Public diagnostic limited set (anon-safe, no answer columns)
-- ----------------------------------------------------------------------------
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
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', v_fn.fn_sig);
  END LOOP;
END
$$;

DROP FUNCTION IF EXISTS public.start_public_diagnostic(TEXT, INT);

CREATE OR REPLACE FUNCTION public.start_public_diagnostic(
  p_exam_slug TEXT DEFAULT 'gat',
  p_limit INT DEFAULT 15
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_exam_slug TEXT := LOWER(TRIM(COALESCE(p_exam_slug, 'gat')));
  v_exam_id UUID;
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 15), 1), 20);
  v_session_id UUID;
  v_expires_at TIMESTAMPTZ;
  v_questions JSONB;
  v_q_ids UUID[];
BEGIN
  SELECT e.id
  INTO v_exam_id
  FROM public.exams e
  WHERE e.slug = v_exam_slug
    AND e.is_active = TRUE
  LIMIT 1;

  WITH selected_q AS (
    SELECT
      q.id,
      q.skill_id,
      COALESCE(sk.title_ar, 'مهارة عامة') AS skill_title_ar,
      q.question_type,
      q.stem_ar,
      q.media_rel_path,
      q.diagram_svg,
      q.option_a,
      q.option_b,
      q.option_c,
      q.option_d,
      q.target_time_sec,
      q.difficulty_level,
      q.passage_text,
      q.audio_url,
      q.listening_script
    FROM public.questions q
    LEFT JOIN public.skills sk ON sk.id = q.skill_id
    WHERE q.is_published = TRUE
      AND COALESCE(q.is_active, TRUE) = TRUE
      AND q.retired_at IS NULL
      AND COALESCE(q.lifecycle_status, 'active') = 'active'
      AND COALESCE(q.is_diagnostic_eligible, TRUE) = TRUE
      AND (v_exam_id IS NULL OR q.exam_id = v_exam_id)
    ORDER BY random()
    LIMIT v_limit
  )
  SELECT
    COALESCE(ARRAY_AGG(id), '{}'::UUID[]),
    COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'skill_id', skill_id,
          'skill_title_ar', skill_title_ar,
          'question_type', question_type,
          'stem_ar', stem_ar,
          'media_rel_path', media_rel_path,
          'diagram_svg', diagram_svg,
          'option_a', option_a,
          'option_b', option_b,
          'option_c', option_c,
          'option_d', option_d,
          'target_time_sec', target_time_sec,
          'difficulty_level', difficulty_level,
          'passage_text', passage_text,
          'audio_url', audio_url,
          'listening_script', listening_script
        )
      ),
      '[]'::JSONB
    )
  INTO v_q_ids, v_questions
  FROM selected_q;

  INSERT INTO public.diagnostic_sessions (section_slug, question_ids)
  VALUES (COALESCE(NULLIF(v_exam_slug, ''), 'gat'), v_q_ids)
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

DROP FUNCTION IF EXISTS public.grade_public_diagnostic(JSONB);
DROP FUNCTION IF EXISTS public.grade_public_diagnostic(UUID, JSONB);

CREATE OR REPLACE FUNCTION public.grade_public_diagnostic(
  p_session_id UUID,
  p_answers JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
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
    WHERE ord <= 20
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
      AND COALESCE(q.is_active, TRUE) = TRUE
      AND q.retired_at IS NULL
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

-- ----------------------------------------------------------------------------
-- 7. Admin-only Question Management RPCs (is_admin / questions.manage)
--    Protected IDs guarded from mutation via client RPCs:
--      0184f84a-b58b-401e-909c-dfa92219b899
--      01a17901-c4d9-40d0-a170-78935cddbff8
-- ----------------------------------------------------------------------------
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

CREATE OR REPLACE FUNCTION public.admin_get_question_by_id(
  p_question_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  SELECT to_jsonb(q)
  INTO v_result
  FROM public.questions q
  WHERE q.id = p_question_id
  LIMIT 1;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_question_by_id(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_question_by_id(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_create_question(
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.questions%ROWTYPE;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  INSERT INTO public.questions (
    exam_id, section_id, skill_id, question_type, stem_ar, media_rel_path,
    option_a, option_b, option_c, option_d, correct_option,
    target_time_sec, difficulty_level, explanation_ar, quick_trick,
    distractor_explanations, is_diagnostic_eligible, is_published,
    passage_text, audio_url, video_url, listening_script,
    content_hash, batch_label, lifecycle_status
  )
  VALUES (
    (p_payload->>'exam_id')::UUID,
    (p_payload->>'section_id')::UUID,
    NULLIF(p_payload->>'skill_id', '')::UUID,
    COALESCE(NULLIF(p_payload->>'question_type', ''), 'mcq'),
    p_payload->>'stem_ar',
    NULLIF(p_payload->>'media_rel_path', ''),
    p_payload->>'option_a',
    p_payload->>'option_b',
    p_payload->>'option_c',
    p_payload->>'option_d',
    UPPER(TRIM(p_payload->>'correct_option')),
    COALESCE((p_payload->>'target_time_sec')::INT, 45),
    COALESCE((p_payload->>'difficulty_level')::SMALLINT, 2),
    COALESCE(p_payload->>'explanation_ar', ''),
    NULLIF(p_payload->>'quick_trick', ''),
    COALESCE(p_payload->'distractor_explanations', '{}'::JSONB),
    COALESCE((p_payload->>'is_diagnostic_eligible')::BOOLEAN, TRUE),
    COALESCE((p_payload->>'is_published')::BOOLEAN, FALSE),
    NULLIF(p_payload->>'passage_text', ''),
    NULLIF(p_payload->>'audio_url', ''),
    NULLIF(p_payload->>'video_url', ''),
    NULLIF(p_payload->>'listening_script', ''),
    NULLIF(p_payload->>'content_hash', ''),
    NULLIF(p_payload->>'batch_label', ''),
    COALESCE(NULLIF(p_payload->>'lifecycle_status', ''), 'active')
  )
  RETURNING * INTO v_row;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_question(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_question(JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_bulk_create_questions(
  p_rows JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_item JSONB;
  v_inserted JSONB := '[]'::JSONB;
  v_created JSONB;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RETURN '[]'::JSONB;
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    v_created := public.admin_create_question(v_item);
    v_inserted := v_inserted || jsonb_build_array(v_created);
  END LOOP;

  RETURN v_inserted;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_bulk_create_questions(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_bulk_create_questions(JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_update_question(
  p_question_id UUID,
  p_payload JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.questions%ROWTYPE;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  IF p_question_id IN (
    '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
    '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
  ) THEN
    RAISE EXCEPTION 'Forbidden: protected question record cannot be modified via RPC';
  END IF;

  UPDATE public.questions q
  SET
    section_id = CASE WHEN p_payload ? 'section_id' THEN (p_payload->>'section_id')::UUID ELSE q.section_id END,
    skill_id = CASE WHEN p_payload ? 'skill_id' THEN NULLIF(p_payload->>'skill_id', '')::UUID ELSE q.skill_id END,
    question_type = CASE WHEN p_payload ? 'question_type' THEN p_payload->>'question_type' ELSE q.question_type END,
    stem_ar = CASE WHEN p_payload ? 'stem_ar' THEN p_payload->>'stem_ar' ELSE q.stem_ar END,
    media_rel_path = CASE WHEN p_payload ? 'media_rel_path' THEN NULLIF(p_payload->>'media_rel_path', '') ELSE q.media_rel_path END,
    option_a = CASE WHEN p_payload ? 'option_a' THEN p_payload->>'option_a' ELSE q.option_a END,
    option_b = CASE WHEN p_payload ? 'option_b' THEN p_payload->>'option_b' ELSE q.option_b END,
    option_c = CASE WHEN p_payload ? 'option_c' THEN p_payload->>'option_c' ELSE q.option_c END,
    option_d = CASE WHEN p_payload ? 'option_d' THEN p_payload->>'option_d' ELSE q.option_d END,
    correct_option = CASE WHEN p_payload ? 'correct_option' THEN UPPER(TRIM(p_payload->>'correct_option')) ELSE q.correct_option END,
    explanation_ar = CASE WHEN p_payload ? 'explanation_ar' THEN p_payload->>'explanation_ar' ELSE q.explanation_ar END,
    quick_trick = CASE WHEN p_payload ? 'quick_trick' THEN NULLIF(p_payload->>'quick_trick', '') ELSE q.quick_trick END,
    distractor_explanations = CASE WHEN p_payload ? 'distractor_explanations' THEN COALESCE(p_payload->'distractor_explanations', '{}'::JSONB) ELSE q.distractor_explanations END,
    target_time_sec = CASE WHEN p_payload ? 'target_time_sec' THEN (p_payload->>'target_time_sec')::INT ELSE q.target_time_sec END,
    difficulty_level = CASE WHEN p_payload ? 'difficulty_level' THEN (p_payload->>'difficulty_level')::SMALLINT ELSE q.difficulty_level END,
    is_diagnostic_eligible = CASE WHEN p_payload ? 'is_diagnostic_eligible' THEN (p_payload->>'is_diagnostic_eligible')::BOOLEAN ELSE q.is_diagnostic_eligible END,
    is_published = CASE WHEN p_payload ? 'is_published' THEN (p_payload->>'is_published')::BOOLEAN ELSE q.is_published END,
    passage_text = CASE WHEN p_payload ? 'passage_text' THEN NULLIF(p_payload->>'passage_text', '') ELSE q.passage_text END,
    audio_url = CASE WHEN p_payload ? 'audio_url' THEN NULLIF(p_payload->>'audio_url', '') ELSE q.audio_url END,
    audio_lang = CASE WHEN p_payload ? 'audio_lang' THEN NULLIF(p_payload->>'audio_lang', '') ELSE q.audio_lang END,
    video_url = CASE WHEN p_payload ? 'video_url' THEN NULLIF(p_payload->>'video_url', '') ELSE q.video_url END,
    listening_script = CASE WHEN p_payload ? 'listening_script' THEN NULLIF(p_payload->>'listening_script', '') ELSE q.listening_script END
  WHERE q.id = p_question_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found';
  END IF;

  RETURN to_jsonb(v_row);
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_question(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_question(UUID, JSONB) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_get_question_fingerprints(
  p_exam_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'section_id', q.section_id,
        'stem_ar', q.stem_ar,
        'content_hash', q.content_hash
      )
    ),
    '[]'::JSONB
  )
  INTO v_result
  FROM public.questions q
  WHERE q.exam_id = p_exam_id;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_question_fingerprints(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_question_fingerprints(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_get_completeness_stats(
  p_exam_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', q.id,
        'section_id', q.section_id,
        'is_published', q.is_published,
        'is_explanation_complete', q.is_explanation_complete,
        'audio_url', q.audio_url
      )
    ),
    '[]'::JSONB
  )
  INTO v_result
  FROM public.questions q
  WHERE q.exam_id = p_exam_id;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_completeness_stats(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_completeness_stats(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_list_questions_needing_media(
  p_exam_id UUID,
  p_limit INT DEFAULT 25
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 25), 1), 200);
  v_result JSONB;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(r)), '[]'::JSONB)
  INTO v_result
  FROM (
    SELECT
      q.id, q.skill_id, q.stem_ar, q.explanation_ar,
      q.quick_trick, q.audio_url, q.audio_lang,
      q.is_published, q.is_explanation_complete
    FROM public.questions q
    WHERE q.exam_id = p_exam_id
      AND (q.quick_trick IS NULL OR q.quick_trick = '' OR q.audio_url IS NULL OR q.audio_url = '')
    ORDER BY q.is_published ASC, q.created_at DESC
    LIMIT v_limit
  ) r;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_questions_needing_media(UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_questions_needing_media(UUID, INT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_list_skill_question_summaries(
  p_exam_id UUID,
  p_skill_id UUID,
  p_limit INT DEFAULT 20
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_limit INT := LEAST(GREATEST(COALESCE(p_limit, 20), 1), 100);
  v_result JSONB;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(r)), '[]'::JSONB)
  INTO v_result
  FROM (
    SELECT q.id, q.stem_ar, q.is_published
    FROM public.questions q
    WHERE q.exam_id = p_exam_id
      AND q.skill_id = p_skill_id
    ORDER BY q.is_published DESC, q.created_at DESC
    LIMIT v_limit
  ) r;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_list_skill_question_summaries(UUID, UUID, INT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_skill_question_summaries(UUID, UUID, INT) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_auto_publish_questions(
  p_ready_ids UUID[],
  p_invalid_ids UUID[] DEFAULT '{}'::UUID[]
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_published_count INTEGER := 0;
BEGIN
  IF NOT (public.is_admin(auth.uid()) OR public.has_admin_permission('questions.manage', auth.uid())) THEN
    RAISE EXCEPTION 'Forbidden: admin permission required';
  END IF;

  IF p_invalid_ids IS NOT NULL AND array_length(p_invalid_ids, 1) IS NOT NULL THEN
    UPDATE public.questions
    SET is_explanation_complete = FALSE
    WHERE id = ANY(p_invalid_ids)
      AND id NOT IN (
        '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
        '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
      );
  END IF;

  IF p_ready_ids IS NOT NULL AND array_length(p_ready_ids, 1) IS NOT NULL THEN
    WITH updated AS (
      UPDATE public.questions
      SET is_published = TRUE
      WHERE id = ANY(p_ready_ids)
        AND id NOT IN (
          '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
          '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
        )
      RETURNING id
    )
    SELECT COUNT(*)::INTEGER INTO v_published_count FROM updated;
  END IF;

  RETURN v_published_count;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_auto_publish_questions(UUID[], UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_auto_publish_questions(UUID[], UUID[]) TO authenticated, service_role;

COMMIT;
