BEGIN;
GRANT SELECT, INSERT, UPDATE ON TABLE public.questions TO authenticated;
DROP POLICY IF EXISTS "Admins manage questions" ON public.questions;
CREATE POLICY "Admins manage questions"
  ON public.questions
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));
COMMIT;
