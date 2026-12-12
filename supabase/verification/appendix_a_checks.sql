-- ============================================================================
-- Appendix A: Read-Only Live Database Security & Schema Verification Script
-- Target: alsafwa-platform (Supabase PostgreSQL)
-- Safe to run in Supabase SQL Editor (100% SELECT / read-only, zero mutations)
-- ============================================================================

-- Check 1 (S-04): Inspect triggers on public.profiles (role-escalation protection)
SELECT
  t.tgname AS trigger_name,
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

-- Check 2 (S-04): Inspect RLS policies and column-level UPDATE privileges on public.profiles
SELECT
  policyname,
  cmd,
  roles,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename = 'profiles'
ORDER BY policyname;

SELECT
  grantee,
  table_name,
  column_name,
  privilege_type
FROM information_schema.column_privileges
WHERE table_schema = 'public'
  AND table_name = 'profiles'
  AND column_name = 'role'
  AND privilege_type = 'UPDATE';

-- Check 3 (S-04): Inspect public.is_admin signature(s) and security attributes
SELECT
  n.nspname AS schema_name,
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  p.prosecdef AS is_security_definer,
  p.proconfig AS function_config
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'is_admin';

-- Check 4 (S-02): Verify EXECUTE privileges on public.activate_paid_subscription
-- Expected: ONLY service_role (and postgres) should have EXECUTE; anon & authenticated must be FALSE.
SELECT
  p.proname AS function_name,
  pg_get_function_identity_arguments(p.oid) AS arguments,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_can_execute,
  has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_can_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname = 'activate_paid_subscription';

-- Check 5 (S-03): Verify grants on public.public_questions_view
-- Expected: Zero direct SELECT grants for anon or authenticated once RPC-only reads are enforced.
SELECT
  grantee,
  table_name,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_schema = 'public'
  AND table_name = 'public_questions_view'
ORDER BY grantee, privilege_type;

-- Check 6 (C-01): Inspect live columns on public.subscriptions (ends_at vs expires_at reconciliation)
SELECT
  ordinal_position,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'subscriptions'
ORDER BY ordinal_position;

-- Check 7 (RLS Coverage): List any public tables WITHOUT Row Level Security enabled
-- Expected: 0 rows returned.
SELECT
  n.nspname AS schema_name,
  c.relname AS table_name,
  c.relrowsecurity AS rls_enabled,
  c.relforcerowsecurity AS rls_forced
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relrowsecurity = FALSE
ORDER BY c.relname;
