-- Ensure anon and authenticated can SELECT published Mawhiba questions & active skills
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.mawhiba_questions TO anon, authenticated;
GRANT SELECT ON TABLE public.mawhiba_skills TO anon, authenticated;

DROP POLICY IF EXISTS "mawhiba_questions_read_published" ON public.mawhiba_questions;
CREATE POLICY "mawhiba_questions_read_published"
  ON public.mawhiba_questions
  FOR SELECT
  TO anon, authenticated
  USING (is_published = true);

NOTIFY pgrst, 'reload schema';
