-- ============================================================================
-- Alsafwa Platform — Security & Anti-Scraping Hardening Patch
-- Idempotent: safe to run directly in Supabase SQL Editor.
--
-- Fixes & Guarantees:
--   1. Blocks client-side privilege escalation on public.profiles (role cannot
--      be modified by non-admins).
--   2. Enforces public.is_admin(UUID) strictly via public.profiles (role = 'admin'),
--      NEVER via client-mutable auth.jwt() -> 'user_metadata'.
--   3. Locks direct SELECT on public.questions to admins only (students read
--      sanitized public_questions_view / SECURITY DEFINER RPCs only).
--   4. Explicitly revokes anon/PUBLIC access to get_question_solution(UUID).
-- ============================================================================

BEGIN;

-- 1. Authoritative Admin check strictly from public.profiles (never user_metadata)
CREATE OR REPLACE FUNCTION public.is_admin(p_uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_uid
      AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, service_role;

-- 2. Prevent Privilege Escalation on public.profiles (non-admins cannot change role)
CREATE OR REPLACE FUNCTION public.prevent_profile_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
      RAISE EXCEPTION 'Forbidden: cannot modify profile role';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_profile_role_escalation ON public.profiles;
CREATE TRIGGER trg_prevent_profile_role_escalation
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_profile_role_escalation();

DROP POLICY IF EXISTS "Users update own profile" ON public.profiles;
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
  );

-- 3. Anti-Scraping Lock on public.questions (no direct SELECT for non-admins)
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read questions" ON public.questions;
DROP POLICY IF EXISTS "Students read published questions" ON public.questions;
DROP POLICY IF EXISTS "Admins manage questions" ON public.questions;

CREATE POLICY "Admins manage questions" ON public.questions
  FOR ALL
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4. Lock get_question_solution strictly to authenticated users (zero anon access)
REVOKE ALL ON FUNCTION public.get_question_solution(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_question_solution(UUID) TO authenticated;

COMMIT;
