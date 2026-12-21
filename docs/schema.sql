-- ============================================================================
-- Saudi GAT Adaptive Platform — Production PostgreSQL Schema (Supabase)
-- Version: 1.0 (Pilot-Ready + Multi-Exam + Zero-Downtime UUID + RLS/RPC)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. MODULAR MULTI-EXAM HIERARCHY (GAT now; Tahsili & STEP later)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  title_ar TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  default_question_sec INT NOT NULL DEFAULT 60 CHECK (default_question_sec > 0),
  sort_order INT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (exam_id, slug)
);

CREATE TABLE IF NOT EXISTS public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  target_time_sec INT NOT NULL DEFAULT 45 CHECK (target_time_sec > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (section_id, slug)
);

-- ----------------------------------------------------------------------------
-- 2. QUESTIONS & ZERO-COST DISTRACTOR FEEDBACK (Private Answer Storage)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  section_id UUID NOT NULL REFERENCES public.sections(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL CHECK (question_type IN ('mcq', 'comparison')),
  stem_ar TEXT NOT NULL,
  media_rel_path TEXT, -- Relative path on Cloudflare R2 (e.g., gat/quant/geo-001.webp)
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
  target_time_sec INT NOT NULL DEFAULT 45 CHECK (target_time_sec > 0),
  difficulty_level SMALLINT NOT NULL DEFAULT 2 CHECK (difficulty_level BETWEEN 1 AND 5),
  explanation_ar TEXT NOT NULL,
  distractor_explanations JSONB NOT NULL DEFAULT '{}'::jsonb, -- e.g. {"A":"...","C":"..."}
  is_diagnostic_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Public sanitized view: NEVER exposes correct_option, explanation_ar, or distractor_explanations
CREATE OR REPLACE VIEW public.public_questions_view AS
SELECT
  q.id,
  q.exam_id,
  q.section_id,
  q.skill_id,
  q.question_type,
  q.stem_ar,
  q.media_rel_path,
  q.option_a,
  q.option_b,
  q.option_c,
  q.option_d,
  q.target_time_sec,
  q.difficulty_level,
  q.is_diagnostic_eligible,
  q.is_published
FROM public.questions q
WHERE q.is_published = TRUE;

-- ----------------------------------------------------------------------------
-- 3. STUDENTS, ROLES & PARENT REPORT SHARING
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  target_exam_id UUID REFERENCES public.exams(id),
  target_exam_date DATE,
  parent_phone TEXT,
  parent_share_token UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  referral_code TEXT UNIQUE NOT NULL DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  referred_by_profile_id UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically provision profile row when a new Auth user registers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_gat_id UUID;
BEGIN
  SELECT id INTO v_gat_id FROM public.exams WHERE slug = 'gat' LIMIT 1;

  INSERT INTO public.profiles (id, full_name, target_exam_id)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    v_gat_id
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 4. SEASONAL PLANS, ACCESS CODES & SUBSCRIPTIONS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  code TEXT UNIQUE NOT NULL,
  title_ar TEXT NOT NULL,
  duration_days INT NOT NULL CHECK (duration_days > 0),
  price_sar NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (price_sar >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.access_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE CASCADE,
  max_uses INT NOT NULL DEFAULT 1 CHECK (max_uses > 0),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES public.plans(id) ON DELETE RESTRICT,
  payment_provider TEXT NOT NULL DEFAULT 'access_code', -- 'access_code' | 'moyasar' | 'manual'
  payment_reference TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled')),
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ends_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);

-- Helper function: checks whether a user currently has an active paid/code subscription
CREATE OR REPLACE FUNCTION public.has_active_subscription(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.subscriptions s
    WHERE s.user_id = p_user_id
      AND s.status = 'active'
      AND s.starts_at <= NOW()
      AND s.ends_at > NOW()
  );
$$;

-- Helper function: checks admin role without RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = p_user_id
      AND p.role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- 5. QUIZ SESSIONS, ATTEMPTS, SRS MISTAKE NOTEBOOK & ERROR REPORTS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quiz_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('diagnostic', 'daily_plan', 'mistake_review', 'cbt_sim')),
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'abandoned')),
  total_questions INT NOT NULL DEFAULT 0 CHECK (total_questions >= 0),
  correct_count INT NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
  score_pct NUMERIC(5, 2),
  duration_limit_sec INT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.question_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.quiz_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
  selected_option CHAR(1) NOT NULL CHECK (selected_option IN ('A', 'B', 'C', 'D')),
  is_correct BOOLEAN NOT NULL,
  time_spent_sec INT NOT NULL CHECK (time_spent_sec >= 0),
  speed_quadrant TEXT NOT NULL CHECK (
    speed_quadrant IN ('fast_correct', 'slow_correct', 'rushed_wrong', 'slow_wrong')
  ),
  flagged_for_review BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Spaced Repetition Mistake Notebook (1d -> 3d -> 7d -> mastered)
CREATE TABLE IF NOT EXISTS public.student_mistakes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
  srs_stage SMALLINT NOT NULL DEFAULT 0 CHECK (srs_stage >= 0),
  wrong_count INT NOT NULL DEFAULT 1 CHECK (wrong_count >= 1),
  last_selected_option CHAR(1),
  next_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 day'),
  is_mastered BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.question_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (
    reason IN ('wrong_answer', 'math_or_diagram', 'typo', 'unclear_explanation')
  ),
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_mistakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_reports ENABLE ROW LEVEL SECURITY;

-- Catalog read policies (publicly readable active catalog)
DROP POLICY IF EXISTS "Public read active exams" ON public.exams;
CREATE POLICY "Public read active exams" ON public.exams
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Public read sections" ON public.sections;
CREATE POLICY "Public read sections" ON public.sections
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read skills" ON public.skills;
CREATE POLICY "Public read skills" ON public.skills
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Public read active plans" ON public.plans;
CREATE POLICY "Public read active plans" ON public.plans
  FOR SELECT USING (is_active = TRUE);

-- Block direct SELECT on raw questions table for regular users (use view/RPCs)
DROP POLICY IF EXISTS "Admins manage questions" ON public.questions;
CREATE POLICY "Admins manage questions" ON public.questions
  FOR ALL USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Profiles policies
DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Subscriptions policies
DROP POLICY IF EXISTS "Users read own subscriptions" ON public.subscriptions;
CREATE POLICY "Users read own subscriptions" ON public.subscriptions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Quiz sessions policies
DROP POLICY IF EXISTS "Users manage own sessions" ON public.quiz_sessions;
CREATE POLICY "Users manage own sessions" ON public.quiz_sessions
  FOR ALL USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id);

-- Question attempts policies
DROP POLICY IF EXISTS "Users read own attempts" ON public.question_attempts;
CREATE POLICY "Users read own attempts" ON public.question_attempts
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

-- Student mistakes policies
DROP POLICY IF EXISTS "Users manage own mistakes" ON public.student_mistakes;
CREATE POLICY "Users manage own mistakes" ON public.student_mistakes
  FOR ALL USING (auth.uid() = user_id OR public.is_admin(auth.uid()))
  WITH CHECK (auth.uid() = user_id);

-- Question reports policies
DROP POLICY IF EXISTS "Users insert own reports" ON public.question_reports;
CREATE POLICY "Users insert own reports" ON public.question_reports
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users read own reports or admin" ON public.question_reports;
CREATE POLICY "Users read own reports or admin" ON public.question_reports
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admins update reports" ON public.question_reports;
CREATE POLICY "Admins update reports" ON public.question_reports
  FOR UPDATE USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 7. SECURE SERVER-SIDE RPCs (Zero Answer Leak + SRS + Access Codes + Parent)
-- ----------------------------------------------------------------------------

-- Fetch questions without leaking answers; enforces subscription for paid modes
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
  difficulty_level SMALLINT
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

  -- Diagnostic is free; daily_plan, mistake_review, and cbt_sim require active subscription
  IF p_mode <> 'diagnostic' AND NOT public.has_active_subscription(v_uid) THEN
    RAISE EXCEPTION 'Active subscription required for mode: %', p_mode;
  END IF;

  IF p_mode = 'mistake_review' THEN
    RETURN QUERY
    SELECT
      q.id, q.exam_id, q.section_id, q.skill_id, q.question_type,
      q.stem_ar, q.media_rel_path, q.option_a, q.option_b, q.option_c, q.option_d,
      q.target_time_sec, q.difficulty_level
    FROM public.student_mistakes sm
    JOIN public.questions q ON q.id = sm.question_id
    WHERE sm.user_id = v_uid
      AND sm.is_mastered = FALSE
      AND sm.next_review_at <= NOW()
      AND q.is_published = TRUE
      AND q.exam_id = v_exam_id
    ORDER BY sm.next_review_at ASC
    LIMIT v_safe_limit;
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    q.id, q.exam_id, q.section_id, q.skill_id, q.question_type,
    q.stem_ar, q.media_rel_path, q.option_a, q.option_b, q.option_c, q.option_d,
    q.target_time_sec, q.difficulty_level
  FROM public.questions q
  WHERE q.exam_id = v_exam_id
    AND q.is_published = TRUE
    AND (p_mode <> 'diagnostic' OR q.is_diagnostic_eligible = TRUE)
    AND (p_skill_ids IS NULL OR array_length(p_skill_ids, 1) IS NULL OR q.skill_id = ANY(p_skill_ids))
  ORDER BY random()
  LIMIT v_safe_limit;
END;
$$;

-- Validate answer on server, classify speed quadrant, update SRS, and return feedback
CREATE OR REPLACE FUNCTION public.submit_question_answer(
  p_session_id UUID,
  p_question_id UUID,
  p_selected_option CHAR(1),
  p_time_spent_sec INT,
  p_flagged_for_review BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_q RECORD;
  v_is_correct BOOLEAN;
  v_clamped_time INT;
  v_quadrant TEXT;
  v_distractor_reason TEXT;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.quiz_sessions qs WHERE qs.id = p_session_id AND qs.user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Session not found or not owned by user';
  END IF;

  SELECT * INTO v_q FROM public.questions WHERE id = p_question_id AND is_published = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found';
  END IF;

  v_clamped_time := LEAST(GREATEST(COALESCE(p_time_spent_sec, 0), 0), 300);
  v_is_correct := (upper(trim(p_selected_option)) = v_q.correct_option);

  IF v_is_correct THEN
    IF v_clamped_time <= v_q.target_time_sec THEN
      v_quadrant := 'fast_correct';
    ELSE
      v_quadrant := 'slow_correct';
    END IF;
  ELSE
    IF v_clamped_time < (v_q.target_time_sec::numeric * 0.5) THEN
      v_quadrant := 'rushed_wrong';
    ELSE
      v_quadrant := 'slow_wrong';
    END IF;
  END IF;

  INSERT INTO public.question_attempts (
    session_id, user_id, question_id, skill_id,
    selected_option, is_correct, time_spent_sec, speed_quadrant, flagged_for_review
  )
  VALUES (
    p_session_id, v_uid, p_question_id, v_q.skill_id,
    upper(trim(p_selected_option)), v_is_correct, v_clamped_time, v_quadrant, COALESCE(p_flagged_for_review, FALSE)
  );

  -- Update Spaced Repetition Mistake Notebook
  IF v_is_correct THEN
    UPDATE public.student_mistakes
    SET
      srs_stage = srs_stage + 1,
      is_mastered = CASE WHEN (srs_stage + 1) >= 3 THEN TRUE ELSE FALSE END,
      next_review_at = CASE
        WHEN (srs_stage + 1) = 1 THEN NOW() + INTERVAL '3 days'
        WHEN (srs_stage + 1) = 2 THEN NOW() + INTERVAL '7 days'
        ELSE NOW() + INTERVAL '30 days'
      END,
      updated_at = NOW()
    WHERE user_id = v_uid AND question_id = p_question_id AND is_mastered = FALSE;
  ELSE
    INSERT INTO public.student_mistakes (
      user_id, question_id, skill_id, srs_stage, wrong_count, last_selected_option, next_review_at, is_mastered, updated_at
    )
    VALUES (
      v_uid, p_question_id, v_q.skill_id, 0, 1, upper(trim(p_selected_option)), NOW() + INTERVAL '1 day', FALSE, NOW()
    )
    ON CONFLICT (user_id, question_id)
    DO UPDATE SET
      srs_stage = 0,
      wrong_count = public.student_mistakes.wrong_count + 1,
      last_selected_option = EXCLUDED.last_selected_option,
      next_review_at = NOW() + INTERVAL '1 day',
      is_mastered = FALSE,
      updated_at = NOW();
  END IF;

  v_distractor_reason := COALESCE(v_q.distractor_explanations->>upper(trim(p_selected_option)), '');

  RETURN jsonb_build_object(
    'is_correct', v_is_correct,
    'correct_option', v_q.correct_option,
    'target_time_sec', v_q.target_time_sec,
    'time_spent_sec', v_clamped_time,
    'speed_quadrant', v_quadrant,
    'explanation_ar', v_q.explanation_ar,
    'selected_distractor_reason', v_distractor_reason
  );
END;
$$;

-- Redeem pilot access code atomically to activate subscription
CREATE OR REPLACE FUNCTION public.redeem_access_code(p_code TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_ac RECORD;
  v_plan RECORD;
  v_start TIMESTAMPTZ;
  v_end TIMESTAMPTZ;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT * INTO v_ac
  FROM public.access_codes
  WHERE upper(trim(code)) = upper(trim(p_code))
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid access code';
  END IF;

  IF v_ac.expires_at IS NOT NULL AND v_ac.expires_at <= NOW() THEN
    RAISE EXCEPTION 'Access code expired';
  END IF;

  IF v_ac.used_count >= v_ac.max_uses THEN
    RAISE EXCEPTION 'Access code usage limit reached';
  END IF;

  SELECT * INTO v_plan FROM public.plans WHERE id = v_ac.plan_id AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Plan inactive';
  END IF;

  v_start := NOW();
  v_end := v_start + make_interval(days => v_plan.duration_days);

  -- Latest-Wins policy: cancel any prior active subscriptions for this user before activating the new plan
  UPDATE public.subscriptions
  SET status = 'cancelled'
  WHERE user_id = v_uid
    AND status = 'active';

  UPDATE public.access_codes
  SET used_count = used_count + 1
  WHERE id = v_ac.id;

  INSERT INTO public.subscriptions (user_id, plan_id, payment_provider, payment_reference, status, starts_at, ends_at)
  VALUES (v_uid, v_plan.id, 'access_code', upper(trim(p_code)), 'active', v_start, v_end);

  RETURN jsonb_build_object(
    'plan_title_ar', v_plan.title_ar,
    'starts_at', v_start,
    'ends_at', v_end
  );
END;
$$;

-- Public read-only summary for Parent Report by unguessable share token
CREATE OR REPLACE FUNCTION public.get_parent_report(p_share_token UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile RECORD;
  v_total_attempts INT;
  v_correct_attempts INT;
  v_slow_correct INT;
  v_avg_time NUMERIC;
  v_accuracy_rate NUMERIC;
  v_slow_penalty NUMERIC;
  v_estimated_score INT;
  v_weak_skills JSONB;
BEGIN
  SELECT id, full_name, target_exam_date, created_at
  INTO v_profile
  FROM public.profiles
  WHERE parent_share_token = p_share_token;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT
    COUNT(*)::int,
    COUNT(*) FILTER (WHERE is_correct)::int,
    COUNT(*) FILTER (WHERE speed_quadrant = 'slow_correct')::int,
    COALESCE(ROUND(AVG(time_spent_sec)::numeric, 1), 0)
  INTO v_total_attempts, v_correct_attempts, v_slow_correct, v_avg_time
  FROM public.question_attempts
  WHERE user_id = v_profile.id;

  IF v_total_attempts = 0 THEN
    v_accuracy_rate := 0;
    v_estimated_score := 50;
  ELSE
    v_accuracy_rate := v_correct_attempts::numeric / v_total_attempts::numeric;
    v_slow_penalty := (v_slow_correct::numeric / v_total_attempts::numeric) * 8.0;
    v_estimated_score := LEAST(99, GREATEST(40, ROUND((v_accuracy_rate * 100.0) - v_slow_penalty)::int));
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb)
  INTO v_weak_skills
  FROM (
    SELECT
      sk.title_ar AS skill_title,
      COUNT(*)::int AS attempts_count,
      ROUND(((COUNT(*) FILTER (WHERE NOT qa.is_correct)::numeric / NULLIF(COUNT(*), 0)) * 100.0), 1) AS wrong_pct
    FROM public.question_attempts qa
    JOIN public.skills sk ON sk.id = qa.skill_id
    WHERE qa.user_id = v_profile.id
    GROUP BY sk.id, sk.title_ar
    ORDER BY wrong_pct DESC NULLS LAST, attempts_count DESC
    LIMIT 3
  ) t;

  RETURN jsonb_build_object(
    'student_name', COALESCE(NULLIF(v_profile.full_name, ''), 'طالب'),
    'target_exam_date', v_profile.target_exam_date,
    'total_attempts', v_total_attempts,
    'accuracy_pct', ROUND(v_accuracy_rate * 100.0, 1),
    'avg_time_sec', v_avg_time,
    'estimated_score', v_estimated_score,
    'weakest_skills', v_weak_skills
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. INITIAL SEED DATA (GAT + 4 Core Pilot Skills + Pilot Plan)
-- ----------------------------------------------------------------------------
WITH ins_exam AS (
  INSERT INTO public.exams (slug, title_ar)
  VALUES ('gat', 'اختبار القدرات العامة (GAT)')
  ON CONFLICT (slug) DO UPDATE SET title_ar = EXCLUDED.title_ar
  RETURNING id
),
ins_sections AS (
  INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order)
  SELECT id, 'quant', 'القسم الكمي', 60, 1 FROM ins_exam
  UNION ALL
  SELECT id, 'verbal', 'القسم اللفظي', 45, 2 FROM ins_exam
  ON CONFLICT (exam_id, slug) DO UPDATE SET title_ar = EXCLUDED.title_ar
  RETURNING id, exam_id, slug
)
INSERT INTO public.skills (exam_id, section_id, slug, title_ar, target_time_sec)
SELECT s.exam_id, s.id, v.skill_slug, v.skill_title, v.target_sec
FROM ins_sections s
JOIN (
  VALUES
    ('quant', 'geometry', 'الهندسة والقياس', 60),
    ('quant', 'algebra-arithmetic', 'الجبر والحساب', 50),
    ('verbal', 'analogy', 'التناظر اللفظي', 35),
    ('verbal', 'sentence-completion', 'إكمال الجمل', 40)
) AS v(sec_slug, skill_slug, skill_title, target_sec)
ON s.slug = v.sec_slug
ON CONFLICT (section_id, slug) DO UPDATE
SET title_ar = EXCLUDED.title_ar, target_time_sec = EXCLUDED.target_time_sec;

INSERT INTO public.plans (exam_id, code, title_ar, duration_days, price_sar)
SELECT id, 'pilot-30d', 'باقة التدريب التأسيسية (30 يوماً)', 30, 0
FROM public.exams
WHERE slug = 'gat'
ON CONFLICT (code) DO NOTHING;