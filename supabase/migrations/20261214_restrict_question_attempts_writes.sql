BEGIN;

DO $$
BEGIN
  IF to_regclass('public.question_attempts') IS NOT NULL THEN
    ALTER TABLE public.question_attempts ENABLE ROW LEVEL SECURITY;

    DROP POLICY IF EXISTS "Users can insert own question attempts" ON public.question_attempts;
    DROP POLICY IF EXISTS "Users can update own question attempts" ON public.question_attempts;
    DROP POLICY IF EXISTS "Users can delete own question attempts" ON public.question_attempts;

    REVOKE INSERT, UPDATE, DELETE ON TABLE public.question_attempts FROM PUBLIC, anon, authenticated;
    GRANT SELECT ON TABLE public.question_attempts TO authenticated, service_role;

    IF NOT EXISTS (
      SELECT 1
      FROM pg_indexes
      WHERE schemaname = 'public'
        AND tablename = 'question_attempts'
        AND indexname = 'uq_question_attempts_session_question'
    ) THEN
      CREATE UNIQUE INDEX uq_question_attempts_session_question
        ON public.question_attempts (session_id, question_id)
        WHERE session_id IS NOT NULL;
    END IF;
  END IF;
END
$$;

COMMIT;
