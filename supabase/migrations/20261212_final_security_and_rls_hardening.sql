-- ============================================================================
-- Final Security & RLS Hardening Closure (P-03, S-04, S-09)
-- Target: alsafwa-platform (Supabase PostgreSQL)
-- 100% Idempotent & Safe for Live Production
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. public.is_admin(uuid) — SECURITY DEFINER with safe search_path
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = COALESCE(p_user_id, auth.uid())
      AND p.role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. BEFORE UPDATE trigger on public.profiles preventing role escalation
--    Allows service_role, postgres, supabase_admin, or is_admin(auth.uid())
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
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('role', true) NOT IN ('service_role', 'postgres', 'supabase_admin')
       AND NOT public.is_admin((SELECT auth.uid())) THEN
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
-- 3. P-03: Optimize RLS Policies with (SELECT auth.uid()) initPlan evaluation
--    Preserves strict per-user isolation and admin access across core tables.
-- ----------------------------------------------------------------------------

-- 3a. public.profiles
DO $$
BEGIN
  IF to_regclass('public.profiles') IS NOT NULL THEN
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
    CREATE POLICY "Users can view own profile"
      ON public.profiles FOR SELECT
      TO authenticated
      USING (id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));

    DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
    CREATE POLICY "Users can update own profile"
      ON public.profiles FOR UPDATE
      TO authenticated
      USING (id = (SELECT auth.uid()))
      WITH CHECK (id = (SELECT auth.uid()));
  END IF;
END
$$;

-- 3b. public.subscriptions
DO $$
BEGIN
  IF to_regclass('public.subscriptions') IS NOT NULL THEN
    ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can view own subscriptions" ON public.subscriptions;
    CREATE POLICY "Users can view own subscriptions"
      ON public.subscriptions FOR SELECT
      TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));
  END IF;
END
$$;

-- 3c. public.quiz_sessions
DO $$
BEGIN
  IF to_regclass('public.quiz_sessions') IS NOT NULL THEN
    ALTER TABLE public.quiz_sessions ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can view own quiz sessions" ON public.quiz_sessions;
    CREATE POLICY "Users can view own quiz sessions"
      ON public.quiz_sessions FOR SELECT
      TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));

    DROP POLICY IF EXISTS "Users can insert own quiz sessions" ON public.quiz_sessions;
    CREATE POLICY "Users can insert own quiz sessions"
      ON public.quiz_sessions FOR INSERT
      TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()));

    DROP POLICY IF EXISTS "Users can update own quiz sessions" ON public.quiz_sessions;
    CREATE POLICY "Users can update own quiz sessions"
      ON public.quiz_sessions FOR UPDATE
      TO authenticated
      USING (user_id = (SELECT auth.uid()))
      WITH CHECK (user_id = (SELECT auth.uid()));
  END IF;
END
$$;

-- 3d. public.question_attempts
DO $$
BEGIN
  IF to_regclass('public.question_attempts') IS NOT NULL THEN
    ALTER TABLE public.question_attempts ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can view own question attempts" ON public.question_attempts;
    CREATE POLICY "Users can view own question attempts"
      ON public.question_attempts FOR SELECT
      TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));

    DROP POLICY IF EXISTS "Users can insert own question attempts" ON public.question_attempts;
    CREATE POLICY "Users can insert own question attempts"
      ON public.question_attempts FOR INSERT
      TO authenticated
      WITH CHECK (user_id = (SELECT auth.uid()));
  END IF;
END
$$;

-- 3e. public.student_mistakes
DO $$
BEGIN
  IF to_regclass('public.student_mistakes') IS NOT NULL THEN
    ALTER TABLE public.student_mistakes ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can view own student mistakes" ON public.student_mistakes;
    CREATE POLICY "Users can view own student mistakes"
      ON public.student_mistakes FOR SELECT
      TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));

    DROP POLICY IF EXISTS "Users can update own student mistakes" ON public.student_mistakes;
    CREATE POLICY "Users can update own student mistakes"
      ON public.student_mistakes FOR UPDATE
      TO authenticated
      USING (user_id = (SELECT auth.uid()))
      WITH CHECK (user_id = (SELECT auth.uid()));
  END IF;
END
$$;

-- 3f. public.access_codes (admin-only direct table access; students use redeem_access_code RPC)
DO $$
BEGIN
  IF to_regclass('public.access_codes') IS NOT NULL THEN
    ALTER TABLE public.access_codes ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Admins can manage access codes" ON public.access_codes;
    CREATE POLICY "Admins can manage access codes"
      ON public.access_codes FOR ALL
      TO authenticated
      USING (public.is_admin((SELECT auth.uid())))
      WITH CHECK (public.is_admin((SELECT auth.uid())));
  END IF;
END
$$;

-- 3g. public.parent_report_subscriptions
DO $$
BEGIN
  IF to_regclass('public.parent_report_subscriptions') IS NOT NULL THEN
    ALTER TABLE public.parent_report_subscriptions ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can manage own parent report subscriptions" ON public.parent_report_subscriptions;
    CREATE POLICY "Users can manage own parent report subscriptions"
      ON public.parent_report_subscriptions FOR ALL
      TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())))
      WITH CHECK (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));
  END IF;
END
$$;

-- 3h. public.parent_report_logs
DO $$
BEGIN
  IF to_regclass('public.parent_report_logs') IS NOT NULL THEN
    ALTER TABLE public.parent_report_logs ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can view own parent report logs" ON public.parent_report_logs;
    CREATE POLICY "Users can view own parent report logs"
      ON public.parent_report_logs FOR SELECT
      TO authenticated
      USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));
  END IF;
END
$$;

-- ----------------------------------------------------------------------------
-- 4. Final Verification Queries (Triggers, is_admin, and RLS Policies)
-- ----------------------------------------------------------------------------
SELECT
  t.tgname AS trigger_name,
  c.relname AS table_name,
  p.proname AS function_name,
  pg_get_triggerdef(t.oid) AS trigger_definition
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_proc p ON p.oid = t.tgfoid
WHERE n.nspname = 'public'
  AND c.relname = 'profiles'
  AND NOT t.tgisinternal
ORDER BY t.tgname;

SELECT
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_config
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'is_admin';

SELECT
  tablename,
  policyname,
  cmd,
  roles,
  qual
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'profiles',
    'subscriptions',
    'quiz_sessions',
    'question_attempts',
    'student_mistakes',
    'access_codes',
    'parent_report_subscriptions',
    'parent_report_logs'
  )
ORDER BY tablename, policyname;
