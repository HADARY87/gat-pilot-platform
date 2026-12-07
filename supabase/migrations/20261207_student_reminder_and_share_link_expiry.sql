-- ============================================================================
-- Step 1 Rebrand, Trust & Privacy Migration (منصة الصفوة التعليمية)
-- 1. Convert 9:00 AM daily reminder to opt-in PDPL-compliant Student Reminder
--    (removes lock restriction; students can enable/disable freely at any time).
-- 2. Add 30-day expiration and instant revoke/regenerate RPC for public share links.
-- ============================================================================

BEGIN;

-- 1. Opt-in PDPL Student Daily Reminder columns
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

-- Replace restrictive lock policies with student-controlled opt-in/opt-out policies
DROP POLICY IF EXISTS "Students can create own parent subscription" ON public.parent_report_subscriptions;
DROP POLICY IF EXISTS "Students can update own parent contact while locked" ON public.parent_report_subscriptions;
DROP POLICY IF EXISTS "Students can manage own daily reminder" ON public.parent_report_subscriptions;

CREATE POLICY "Students can manage own daily reminder"
  ON public.parent_report_subscriptions
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Public Parent Report Link Expiration (default 30 days) + Instant Revoke RPC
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

COMMIT;
