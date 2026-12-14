BEGIN;

DO $$
DECLARE
  v_pol RECORD;
  v_new_qual TEXT;
  v_new_with_check TEXT;
  v_alter_sql TEXT;
BEGIN
  FOR v_pol IN
    SELECT
      schemaname,
      tablename,
      policyname,
      qual,
      with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('question_attempts', 'quiz_sessions', 'student_mistakes', 'profiles')
      AND (
        COALESCE(qual, '') ~ '\Auth\.uid\(\)|(?<![a-zA-Z0-9_])auth\.uid\(\)'
        OR COALESCE(with_check, '') ~ '(?<![a-zA-Z0-9_])auth\.uid\(\)'
        OR COALESCE(qual, '') ~ '(?<![a-zA-Z0-9_])auth\.role\(\)'
        OR COALESCE(with_check, '') ~ '(?<![a-zA-Z0-9_])auth\.role\(\)'
      )
  LOOP
    v_new_qual := v_pol.qual;
    v_new_with_check := v_pol.with_check;

    IF v_new_qual IS NOT NULL THEN
      v_new_qual := regexp_replace(v_new_qual, '(?<!select\s)\mauth\.uid\(\)', '(select auth.uid())', 'gi');
      v_new_qual := regexp_replace(v_new_qual, '\(\s*select\s+\(\s*select\s+auth\.uid\(\)\s*\)\s*\)', '(select auth.uid())', 'gi');
      v_new_qual := regexp_replace(v_new_qual, '(?<!select\s)\mauth\.role\(\)', '(select auth.role())', 'gi');
      v_new_qual := regexp_replace(v_new_qual, '\(\s*select\s+\(\s*select\s+auth\.role\(\)\s*\)\s*\)', '(select auth.role())', 'gi');
    END IF;

    IF v_new_with_check IS NOT NULL THEN
      v_new_with_check := regexp_replace(v_new_with_check, '(?<!select\s)\mauth\.uid\(\)', '(select auth.uid())', 'gi');
      v_new_with_check := regexp_replace(v_new_with_check, '\(\s*select\s+\(\s*select\s+auth\.uid\(\)\s*\)\s*\)', '(select auth.uid())', 'gi');
      v_new_with_check := regexp_replace(v_new_with_check, '(?<!select\s)\mauth\.role\(\)', '(select auth.role())', 'gi');
      v_new_with_check := regexp_replace(v_new_with_check, '\(\s*select\s+\(\s*select\s+auth\.role\(\)\s*\)\s*\)', '(select auth.role())', 'gi');
    END IF;

    v_alter_sql := format('ALTER POLICY %I ON %I.%I', v_pol.policyname, v_pol.schemaname, v_pol.tablename);
    IF v_new_qual IS NOT NULL AND v_new_qual <> v_pol.qual THEN
      v_alter_sql := v_alter_sql || format(' USING (%s)', v_new_qual);
    END IF;
    IF v_new_with_check IS NOT NULL AND v_new_with_check <> v_pol.with_check THEN
      v_alter_sql := v_alter_sql || format(' WITH CHECK (%s)', v_new_with_check);
    END IF;

    IF v_alter_sql <> format('ALTER POLICY %I ON %I.%I', v_pol.policyname, v_pol.schemaname, v_pol.tablename) THEN
      EXECUTE v_alter_sql;
    END IF;
  END LOOP;
END
$$;

COMMIT;
