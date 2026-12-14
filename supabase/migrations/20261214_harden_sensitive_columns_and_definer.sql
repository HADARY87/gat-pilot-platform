BEGIN;

DO $$
DECLARE
  v_fn RECORD;
BEGIN
  FOR v_fn IN
    SELECT p.oid::regprocedure AS fn_sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.prosecdef = TRUE
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pg_temp', v_fn.fn_sig);
    EXECUTE format('REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC', v_fn.fn_sig);
  END LOOP;

  IF to_regclass('public.profiles') IS NOT NULL THEN
    REVOKE UPDATE ON TABLE public.profiles FROM anon, authenticated;
    GRANT UPDATE (full_name, target_exam_id, target_exam_date, updated_at)
      ON TABLE public.profiles TO authenticated;
  END IF;

  IF to_regclass('public.quiz_sessions') IS NOT NULL THEN
    REVOKE UPDATE ON TABLE public.quiz_sessions FROM anon, authenticated;
  END IF;

  IF to_regclass('public.student_mistakes') IS NOT NULL THEN
    REVOKE UPDATE ON TABLE public.student_mistakes FROM anon, authenticated;
    GRANT UPDATE (mistake_reason, error_reason, updated_at)
      ON TABLE public.student_mistakes TO authenticated;
  END IF;
END
$$;

COMMIT;
