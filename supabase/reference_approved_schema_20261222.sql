-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Approved Production SQL Reference Documentation (2026-12-22)
--
-- Documents verified live database artifacts & guardrails (READ-ONLY reference):
--   1. Trigger `trg_01_questions_normalize_and_guard` on `public.questions`
--      with status `O` (origin / enabled).
--   2. Protected question IDs (excluded from destructive/bulk mutations):
--        - 0184f84a-b58b-401e-909c-dfa92219b899
--        - 01a17901-c4d9-40d0-a170-78935cddbff8
--   3. Curriculum concepts table: `public.tahsili_concepts` (130 active rows;
--      linked via `public.questions.concept_id` of type `TEXT`).
--   4. Unified question columns used by `AnswerFeedbackPanel.tsx` and UI:
--        concept_id (text), cognitive_mode (text), trigger_hint (text),
--        core_solution (text), distractor_map (jsonb), retired_at (timestamptz).
--   5. Full backup snapshot table: `public._questions_backup_20261222`
--      (2,515 rows verified snapshot).
-- ============================================================================

-- Verification Query 1: Trigger status (expected: tgenabled = 'O')
SELECT
  tgname AS trigger_name,
  tgenabled AS trigger_status
FROM pg_trigger
WHERE tgrelid = 'public.questions'::regclass
  AND tgname = 'trg_01_questions_normalize_and_guard';

-- Verification Query 2: Protected IDs intact
SELECT id, exam_id, skill_id, concept_id, is_active, is_published
FROM public.questions
WHERE id IN (
  '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
  '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
);

-- Verification Query 3: Backup snapshot row count (expected: 2515 rows)
SELECT COUNT(*) AS backup_row_count
FROM public._questions_backup_20261222;

-- Verification Query 4: Tahsili concepts count (expected: 130 active rows)
SELECT COUNT(*) AS active_tahsili_concepts
FROM public.tahsili_concepts
WHERE is_active = TRUE;
