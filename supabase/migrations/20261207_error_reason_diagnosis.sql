-- ============================================================================
-- Step 6: Error Reason Self-Diagnosis ("تشخيص سبب الخطأ")
-- Adds optional `error_reason` column to `question_attempts` and `student_mistakes`
-- Values: 'rushed_reading' | 'concept_gap' | 'time_pressure' | 'guessing'
-- 100% Idempotent & safe across all Supabase environments.
-- ============================================================================

BEGIN;

ALTER TABLE public.question_attempts
  ADD COLUMN IF NOT EXISTS error_reason TEXT;

ALTER TABLE public.student_mistakes
  ADD COLUMN IF NOT EXISTS error_reason TEXT;

COMMIT;
