-- ============================================================================
-- منصة الصفوة التعليمية — Combined 20261207 Migrations (1 through 5)
-- Copy & paste this ENTIRE file into Supabase Dashboard -> SQL Editor -> Run.
-- 100% Idempotent & safe to re-run without errors.
-- ============================================================================

BEGIN;

-- ============================================================================
-- [1/5] 20261207_student_reminder_and_share_link_expiry.sql
-- Opt-in PDPL Student Daily Reminder (9:00 AM KSA) + 30-day Share Link Expiry & Revoke RPC
-- ============================================================================

ALTER TABLE public.parent_report_subscriptions
  ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pdpl_consent_accepted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pdpl_consent_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'parent_report_subscriptions'
      AND column_name = 'is_locked_by_parent'
  ) THEN
    ALTER TABLE public.parent_report_subscriptions
      ALTER COLUMN is_locked_by_parent SET DEFAULT false;
  END IF;
END $$;

DROP POLICY IF EXISTS "Students can create own parent subscription" ON public.parent_report_subscriptions;
DROP POLICY IF EXISTS "Students can update own parent contact while locked" ON public.parent_report_subscriptions;
DROP POLICY IF EXISTS "Students can manage own daily reminder" ON public.parent_report_subscriptions;

CREATE POLICY "Students can manage own daily reminder"
  ON public.parent_report_subscriptions
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS parent_share_expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '30 days');

CREATE OR REPLACE FUNCTION public.revoke_parent_share_token()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_new_token UUID := gen_random_uuid();
  v_new_expiry TIMESTAMPTZ := NOW() + INTERVAL '30 days';
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  UPDATE public.profiles
  SET
    parent_share_token = v_new_token,
    parent_share_expires_at = v_new_expiry
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'parent_share_token', v_new_token,
    'parent_share_expires_at', v_new_expiry
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.revoke_parent_share_token() TO authenticated;


-- ============================================================================
-- [2/5] 20261207_archive_ambiguous_contextual_question.sql
-- Archive / unpublish ambiguous contextual-error GAT question
-- ============================================================================

UPDATE public.questions
SET is_published = FALSE
WHERE stem_ar ILIKE '%الوضوح في التعليمات%'
  AND stem_ar ILIKE '%الالتباس%'
  AND stem_ar ILIKE '%سوء التنفيذ%';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'questions'
      AND column_name = 'lifecycle_status'
  ) THEN
    EXECUTE $sql$
      UPDATE public.questions
      SET lifecycle_status = 'retired'
      WHERE stem_ar ILIKE '%الوضوح في التعليمات%'
        AND stem_ar ILIKE '%الالتباس%'
        AND stem_ar ILIKE '%سوء التنفيذ%'
    $sql$;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'questions'
      AND column_name = 'status'
  ) THEN
    EXECUTE $sql$
      UPDATE public.questions
      SET status = 'archived'
      WHERE stem_ar ILIKE '%الوضوح في التعليمات%'
        AND stem_ar ILIKE '%الالتباس%'
        AND stem_ar ILIKE '%سوء التنفيذ%'
    $sql$;
  END IF;
END $$;


-- ============================================================================
-- [3/5] 20261207_public_diagnostic_rpc.sql
-- Public Free Diagnostic Exam RPCs (get_public_diagnostic_questions + grade_public_diagnostic)
-- ============================================================================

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


-- ============================================================================
-- [4/5] 20261207_error_reason_diagnosis.sql
-- Error Reason Self-Diagnosis column on question_attempts & student_mistakes
-- ============================================================================

ALTER TABLE public.question_attempts
  ADD COLUMN IF NOT EXISTS error_reason TEXT;

ALTER TABLE public.student_mistakes
  ADD COLUMN IF NOT EXISTS error_reason TEXT;


-- ============================================================================
-- [5/5] 20261207_grant_admin_official_email.sql
-- Auto-promote alsafwa.platform87@gmail.com to admin (existing + on signup)
-- ============================================================================

UPDATE public.profiles p
SET
  role = 'admin',
  updated_at = NOW()
FROM auth.users u
WHERE p.id = u.id
  AND LOWER(TRIM(u.email)) = 'alsafwa.platform87@gmail.com'
  AND p.role <> 'admin';

CREATE OR REPLACE FUNCTION public.auto_promote_official_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_email TEXT;
BEGIN
  SELECT u.email
  INTO v_email
  FROM auth.users u
  WHERE u.id = NEW.id;

  IF v_email IS NOT NULL AND LOWER(TRIM(v_email)) = 'alsafwa.platform87@gmail.com' THEN
    NEW.role := 'admin';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_auto_promote_official_admin ON public.profiles;

CREATE TRIGGER trg_auto_promote_official_admin
  BEFORE INSERT ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_promote_official_admin();

COMMIT;
