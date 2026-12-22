-- Verify RLS enabled and policies on public.questions and public.tahsili_concepts
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN ('questions', 'tahsili_concepts');

SELECT tablename, policyname, cmd, roles
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN ('questions', 'tahsili_concepts')
ORDER BY tablename, policyname;

-- Deprecation note for AnswerFeedbackPanel legacy props:
-- quick_trick -> superseded by trigger_hint (keep fallback until batch migration completes)
-- explanation_ar -> superseded by core_solution
-- distractor_explanations -> merged into distractor_map