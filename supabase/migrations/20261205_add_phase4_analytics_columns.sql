-- ============================================================================
-- Migration: Phase 4 Mistake Autopsy & Spaced-Repetition Vault Columns
-- Idempotent: safe to run on existing databases without affecting current rows
-- ============================================================================

ALTER TABLE public.question_attempts
  ADD COLUMN IF NOT EXISTS mistake_reason TEXT;

ALTER TABLE public.student_mistakes
  ADD COLUMN IF NOT EXISTS mistake_reason TEXT,
  ADD COLUMN IF NOT EXISTS review_stage SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS consecutive_correct SMALLINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_review_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '1 day');
