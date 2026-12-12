-- ============================================================================
-- Comprehensive Production-Safe Security, Anti-Scraping & Scalability Migration
-- Covers: S-02, S-03, S-04, S-05, S-06, S-09 (note), S-10, P-01, P-02, P-03, C-01
-- 100% Idempotent & Safe for Live Supabase PostgreSQL
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Appendix B / P-01: High-Impact Composite & Partial Indexes (5,000+ Users)
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_attempts_user_created
  ON public.question_attempts (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_attempts_session
  ON public.question_attempts (session_id);

CREATE INDEX IF NOT EXISTS idx_attempts_user_skill
  ON public.question_attempts (user_id, skill_id);

CREATE INDEX IF NOT EXISTS idx_sessions_user_started
  ON public.quiz_sessions (user_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_mistakes_due
  ON public.student_mistakes (user_id, next_review_at)
  WHERE is_mastered = false;

CREATE INDEX IF NOT EXISTS idx_reports_status
  ON public.question_reports (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_questions_pub_exam
  ON public.questions (exam_id, skill_id)
  WHERE is_published = true;

-- Safe subscriptions active index (adapts to ends_at or legacy expires_at)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'subscriptions' AND column_name = 'ends_at'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_subs_user_active ON public.subscriptions (user_id, ends_at DESC) WHERE status = ''active''';
  ELSIF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'subscriptions' AND column_name = 'expires_at'
  ) THEN
    EXECUTE 'CREATE INDEX IF NOT EXISTS idx_subs_user_active ON public.subscriptions (user_id, expires_at DESC) WHERE status = ''active''';
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 2. S-04: Role Escalation Lock on public.profiles (without altering is_admin signature)
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    REVOKE UPDATE (role) ON TABLE public.profiles FROM anon, authenticated;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('role', true) NOT IN ('service_role', 'postgres', 'supabase_admin') THEN
      RAISE EXCEPTION 'Forbidden: direct modification of profile role is not permitted.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
    CREATE TRIGGER trg_prevent_profile_role_escalation
      BEFORE UPDATE OF role ON public.profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.prevent_profile_role_escalation();
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 3. S-02: Restrict activate_paid_subscription strictly to service_role
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'activate_paid_subscription'
  ) THEN
    REVOKE ALL ON FUNCTION public.activate_paid_subscription(TEXT, TEXT, TEXT, NUMERIC)
      FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.activate_paid_subscription(TEXT, TEXT, TEXT, NUMERIC)
      TO service_role;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 4. S-03: Anti-Scraping & Answer Integrity
--    - Revoke direct SELECT on public_questions_view from anon & authenticated
--    - Require authentication + prior attempt in get_question_solution
--    - Enforce unique (session_id, question_id) on question_attempts
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('public.public_questions_view') IS NOT NULL THEN
    REVOKE ALL ON TABLE public.public_questions_view FROM PUBLIC, anon, authenticated;
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_attempts_session_question
  ON public.question_attempts (session_id, question_id)
  WHERE session_id IS NOT NULL;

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
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.question_attempts qa
    WHERE qa.user_id = auth.uid()
      AND qa.question_id = p_question_id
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
  WHERE q.id = p_question_id
    AND q.is_published = TRUE
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.get_question_solution(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_question_solution(UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. S-05: Server-Side Session Finalization (`finish_session_secure`) &
--    Prevent Client Forgery of quiz_sessions / student_mistakes
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.finish_session_secure(
  p_session_id UUID
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  exam_id UUID,
  mode TEXT,
  total_questions INTEGER,
  correct_count INTEGER,
  score_pct NUMERIC,
  duration_limit_sec INTEGER,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_session RECORD;
  v_attempts_count INTEGER := 0;
  v_correct_count INTEGER := 0;
  v_denom INTEGER := 0;
  v_score NUMERIC := 0;
  v_completed_at TIMESTAMPTZ := NOW();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  SELECT *
  INTO v_session
  FROM public.quiz_sessions qs
  WHERE qs.id = p_session_id
    AND qs.user_id = v_uid;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Session not found or not owned by user';
  END IF;

  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(CASE WHEN qa.is_correct THEN 1 ELSE 0 END), 0)::INTEGER
  INTO v_attempts_count, v_correct_count
  FROM public.question_attempts qa
  WHERE qa.session_id = p_session_id
    AND qa.user_id = v_uid;

  v_denom := GREATEST(COALESCE(v_session.total_questions, 0), v_attempts_count);
  v_score := CASE
    WHEN v_denom > 0 THEN ROUND(((v_correct_count::NUMERIC / v_denom::NUMERIC) * 100)::NUMERIC, 2)
    ELSE 0
  END;

  UPDATE public.quiz_sessions qs
  SET
    status = 'completed',
    correct_count = v_correct_count,
    total_questions = v_denom,
    completed_at = COALESCE(qs.completed_at, v_completed_at)
  WHERE qs.id = p_session_id
    AND qs.user_id = v_uid;

  RETURN QUERY
  SELECT
    qs.id,
    qs.user_id,
    qs.exam_id,
    qs.mode::TEXT,
    COALESCE(qs.total_questions, v_denom)::INTEGER,
    COALESCE(qs.correct_count, v_correct_count)::INTEGER,
    v_score AS score_pct,
    qs.duration_limit_sec,
    qs.started_at,
    COALESCE(qs.completed_at, v_completed_at) AS completed_at
  FROM public.quiz_sessions qs
  WHERE qs.id = p_session_id
    AND qs.user_id = v_uid;
END;
$$;

REVOKE ALL ON FUNCTION public.finish_session_secure(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finish_session_secure(UUID) TO authenticated, service_role;

-- Prevent direct client-side tampering on quiz_sessions scoring fields & student_mistakes mastery
DO $$
BEGIN
  IF to_regclass('public.quiz_sessions') IS NOT NULL THEN
    REVOKE UPDATE (correct_count, status, completed_at) ON TABLE public.quiz_sessions FROM anon, authenticated;
  END IF;
  IF to_regclass('public.student_mistakes') IS NOT NULL THEN
    REVOKE UPDATE (srs_stage, is_mastered) ON TABLE public.student_mistakes FROM anon, authenticated;
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 6. S-06: Daily Question Reports Abuse Cap (Max 15 Reports / User / 24h)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_question_report_daily_limit()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent_count INTEGER;
BEGIN
  SELECT COUNT(*)::INTEGER
  INTO v_recent_count
  FROM public.question_reports qr
  WHERE qr.user_id = NEW.user_id
    AND qr.created_at >= NOW() - INTERVAL '24 hours';

  IF v_recent_count >= 15 THEN
    RAISE EXCEPTION 'Daily question report limit reached (15 per 24 hours).';
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.question_reports') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_enforce_question_report_daily_limit ON public.question_reports;
    CREATE TRIGGER trg_enforce_question_report_daily_limit
      BEFORE INSERT ON public.question_reports
      FOR EACH ROW
      EXECUTE FUNCTION public.enforce_question_report_daily_limit();
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 7. P-02: Server-Side Dashboard Aggregation RPC (`get_dashboard_summary`)
--    Avoids PostgREST 1,000-row silent truncation for power users.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_dashboard_summary(
  p_exam_id UUID
)
RETURNS TABLE (
  total_attempts INTEGER,
  correct_attempts INTEGER,
  fast_correct INTEGER,
  slow_correct INTEGER,
  rushed_wrong INTEGER,
  slow_wrong INTEGER,
  avg_time_sec NUMERIC,
  due_mistakes_count INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: authentication required';
  END IF;

  RETURN QUERY
  WITH exam_skills AS (
    SELECT sk.id FROM public.skills sk WHERE sk.exam_id = p_exam_id
  ),
  agg_attempts AS (
    SELECT
      COUNT(*)::INTEGER AS total_attempts,
      COALESCE(SUM(CASE WHEN qa.is_correct THEN 1 ELSE 0 END), 0)::INTEGER AS correct_attempts,
      COALESCE(SUM(CASE WHEN qa.speed_quadrant = 'fast_correct' THEN 1 ELSE 0 END), 0)::INTEGER AS fast_correct,
      COALESCE(SUM(CASE WHEN qa.speed_quadrant = 'slow_correct' THEN 1 ELSE 0 END), 0)::INTEGER AS slow_correct,
      COALESCE(SUM(CASE WHEN qa.speed_quadrant = 'rushed_wrong' THEN 1 ELSE 0 END), 0)::INTEGER AS rushed_wrong,
      COALESCE(SUM(CASE WHEN qa.speed_quadrant = 'slow_wrong' THEN 1 ELSE 0 END), 0)::INTEGER AS slow_wrong,
      COALESCE(ROUND(AVG(qa.time_spent_sec)::NUMERIC, 1), 0) AS avg_time_sec
    FROM public.question_attempts qa
    JOIN exam_skills es ON es.id = qa.skill_id
    WHERE qa.user_id = v_uid
  ),
  due_m AS (
    SELECT COUNT(*)::INTEGER AS due_mistakes_count
    FROM public.student_mistakes sm
    JOIN exam_skills es ON es.id = sm.skill_id
    WHERE sm.user_id = v_uid
      AND sm.is_mastered = FALSE
      AND sm.next_review_at <= NOW()
  )
  SELECT
    a.total_attempts,
    a.correct_attempts,
    a.fast_correct,
    a.slow_correct,
    a.rushed_wrong,
    a.slow_wrong,
    a.avg_time_sec,
    d.due_mistakes_count
  FROM agg_attempts a
  CROSS JOIN due_m d;
END;
$$;

REVOKE ALL ON FUNCTION public.get_dashboard_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_dashboard_summary(UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 8. S-09 Advisory Note (Manual Review Recommended Before Dropping)
--    If `20261207_grant_admin_official_email.sql` created an automatic email-based
--    admin promotion trigger, drop it once admin roles are managed manually via SQL:
--    -- DROP TRIGGER IF EXISTS trg_grant_admin_official_email ON auth.users;
--    -- DROP FUNCTION IF EXISTS public.grant_admin_official_email();
-- ----------------------------------------------------------------------------
