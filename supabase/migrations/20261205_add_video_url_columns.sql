-- ============================================================================
-- Migration: Add optional video_url (and STEP passage/audio) columns safely
-- Idempotent: safe to re-run multiple times with ADD COLUMN IF NOT EXISTS
-- ============================================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS passage_text TEXT,
  ADD COLUMN IF NOT EXISTS audio_url TEXT;

ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS video_url TEXT;

-- Refresh sanitized public view to include non-sensitive media/passage/video fields
-- (Still NEVER exposes correct_option, explanation_ar, or distractor_explanations)
CREATE OR REPLACE VIEW public.public_questions_view AS
SELECT
  q.id,
  q.exam_id,
  q.section_id,
  q.skill_id,
  q.question_type,
  q.stem_ar,
  q.media_rel_path,
  q.option_a,
  q.option_b,
  q.option_c,
  q.option_d,
  q.target_time_sec,
  q.difficulty_level,
  q.is_diagnostic_eligible,
  q.is_published,
  q.passage_text,
  q.audio_url,
  q.video_url
FROM public.questions q
WHERE q.is_published = TRUE;
