-- ============================================================================
-- Step 3 Content Quality Fix: Archive Ambiguous Contextual-Error Question
-- Deactivates the ambiguous GAT contextual-error question:
-- «الوضوح في التعليمات يقلل من الالتباس ويزيد من احتمالات سوء التنفيذ»
-- Idempotent & schema-safe across all Supabase environments.
-- ============================================================================

BEGIN;

-- 1. Unpublish from all student-facing views & RPCs (public_questions_view filters is_published = TRUE)
UPDATE public.questions
SET is_published = FALSE
WHERE stem_ar ILIKE '%الوضوح في التعليمات%'
  AND stem_ar ILIKE '%الالتباس%'
  AND stem_ar ILIKE '%سوء التنفيذ%';

-- 2. Mark lifecycle_status = 'retired' if column exists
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

-- 3. Mark status = 'archived' if a status column exists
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

COMMIT;
