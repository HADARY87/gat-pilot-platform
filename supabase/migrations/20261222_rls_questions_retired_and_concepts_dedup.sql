-- Deduplicate tahsili_concepts read policy and enforce retired_at IS NULL on public questions read

BEGIN;

DROP POLICY IF EXISTS "tahsili_concepts_select_active" ON public.tahsili_concepts;

DROP POLICY IF EXISTS "Public read active questions" ON public.questions;
CREATE POLICY "Public read active questions"
  ON public.questions
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true AND retired_at IS NULL);

COMMIT;