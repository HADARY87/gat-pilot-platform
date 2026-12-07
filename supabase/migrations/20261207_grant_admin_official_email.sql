-- ============================================================================
-- Official Admin Promotion Migration (alsafwa.platform87@gmail.com)
-- 1. Promotes existing profile with email `alsafwa.platform87@gmail.com` to `admin`
--    (without revoking any current admin accounts during handover).
-- 2. Installs a lightweight trigger on `public.profiles` so that as soon as
--    `alsafwa.platform87@gmail.com` signs up, its profile is promoted to `admin`.
-- 100% Idempotent & safe across all Supabase environments.
-- ============================================================================

BEGIN;

-- 1. Promote immediately if the account already exists in auth.users / public.profiles
UPDATE public.profiles p
SET
  role = 'admin',
  updated_at = NOW()
FROM auth.users u
WHERE p.id = u.id
  AND LOWER(TRIM(u.email)) = 'alsafwa.platform87@gmail.com'
  AND p.role <> 'admin';

-- 2. Lightweight trigger function to auto-promote on signup / profile creation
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
