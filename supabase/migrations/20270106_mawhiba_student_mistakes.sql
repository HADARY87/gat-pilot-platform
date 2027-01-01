-- Mawhiba mistake notebook: per-user wrong answers for Mawhiba questions.
-- Mawhiba questions live in public.mawhiba_questions (text ids), outside the
-- main question bank, so they get their own mistakes table.
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS public.mawhiba_student_mistakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  question_id text NOT NULL REFERENCES public.mawhiba_questions (id) ON DELETE CASCADE,
  level_id text,
  sub_skill text,
  batch_id text,
  chosen_option text,
  correct_option text,
  attempts int NOT NULL DEFAULT 1,
  is_mastered boolean NOT NULL DEFAULT false,
  last_wrong_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

ALTER TABLE public.mawhiba_student_mistakes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mawhiba_student_mistakes_select_own" ON public.mawhiba_student_mistakes;
CREATE POLICY "mawhiba_student_mistakes_select_own"
  ON public.mawhiba_student_mistakes
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "mawhiba_student_mistakes_insert_own" ON public.mawhiba_student_mistakes;
CREATE POLICY "mawhiba_student_mistakes_insert_own"
  ON public.mawhiba_student_mistakes
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "mawhiba_student_mistakes_update_own" ON public.mawhiba_student_mistakes;
CREATE POLICY "mawhiba_student_mistakes_update_own"
  ON public.mawhiba_student_mistakes
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "mawhiba_student_mistakes_delete_own" ON public.mawhiba_student_mistakes;
CREATE POLICY "mawhiba_student_mistakes_delete_own"
  ON public.mawhiba_student_mistakes
  FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mawhiba_student_mistakes TO authenticated;
