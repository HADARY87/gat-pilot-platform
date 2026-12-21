-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Unified Migration: Tahsili Core + Clean Launch Swap + Distractor Anatomy
-- Safe & Idempotent (Zero Regression to GAT & STEP)
-- ============================================================================

BEGIN;

-- 1) Create tahsili_concepts table (130 concept nodes across 4 subjects & 3 grades)
CREATE TABLE IF NOT EXISTS public.tahsili_concepts (
  id TEXT PRIMARY KEY,
  subject TEXT NOT NULL CHECK (subject IN ('math', 'physics', 'chemistry', 'biology')),
  grade_level SMALLINT NOT NULL CHECK (grade_level IN (10, 11, 12)),
  title_ar TEXT NOT NULL,
  title_en TEXT NOT NULL,
  micro_card_ar TEXT,
  key_formula TEXT,
  common_trap_ar TEXT,
  lab_type TEXT CHECK (lab_type IN ('graph-sandbox', 'law-proportionality', 'reaction-explorer', 'compare-hotspot')),
  lab_config_json JSONB DEFAULT '{}'::jsonb,
  video_url TEXT,
  video_duration_sec INTEGER CHECK (video_duration_sec IS NULL OR (video_duration_sec BETWEEN 15 AND 300)),
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tahsili_concepts_subject_grade
  ON public.tahsili_concepts (subject, grade_level, sort_order)
  WHERE is_active = true;

-- Enable strict RLS on tahsili_concepts (read-only for authenticated/anon, write via service_role)
ALTER TABLE public.tahsili_concepts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'tahsili_concepts'
      AND policyname = 'tahsili_concepts_read_active'
  ) THEN
    CREATE POLICY tahsili_concepts_read_active
      ON public.tahsili_concepts
      FOR SELECT
      USING (is_active = true);
  END IF;
END $$;

-- 2) Extend public.questions safely for Tahsili, Distractor Anatomy, and Clean Launch Swap
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'questions'
  ) THEN
    ALTER TABLE public.questions
      ADD COLUMN IF NOT EXISTS subject TEXT CHECK (subject IS NULL OR subject IN ('math', 'physics', 'chemistry', 'biology')),
      ADD COLUMN IF NOT EXISTS grade_level SMALLINT CHECK (grade_level IS NULL OR grade_level IN (10, 11, 12)),
      ADD COLUMN IF NOT EXISTS concept_id TEXT REFERENCES public.tahsili_concepts(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS cognitive_mode TEXT CHECK (cognitive_mode IS NULL OR cognitive_mode IN ('recall', 'compare', 'apply', 'trap')),
      ADD COLUMN IF NOT EXISTS trigger_hint TEXT,
      ADD COLUMN IF NOT EXISTS core_solution TEXT,
      ADD COLUMN IF NOT EXISTS distractor_map JSONB DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS batch_id TEXT NOT NULL DEFAULT 'pilot_seed_v1',
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true,
      ADD COLUMN IF NOT EXISTS retired_at TIMESTAMPTZ,
      ADD COLUMN IF NOT EXISTS content_hash TEXT;

    CREATE INDEX IF NOT EXISTS idx_questions_tahsili_lookup
      ON public.questions (subject, grade_level, concept_id)
      WHERE is_active = true AND concept_id IS NOT NULL;

    CREATE INDEX IF NOT EXISTS idx_questions_batch_active
      ON public.questions (batch_id, is_active);

    CREATE INDEX IF NOT EXISTS idx_questions_content_hash
      ON public.questions (content_hash)
      WHERE content_hash IS NOT NULL;
  END IF;
END $$;

-- 3) Extend public.skills (if present) for sustainable skill-level videos & micro-labs (GAT & STEP)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'skills'
  ) THEN
    ALTER TABLE public.skills
      ADD COLUMN IF NOT EXISTS video_url TEXT,
      ADD COLUMN IF NOT EXISTS video_duration_sec INTEGER CHECK (video_duration_sec IS NULL OR (video_duration_sec BETWEEN 15 AND 300)),
      ADD COLUMN IF NOT EXISTS lab_type TEXT,
      ADD COLUMN IF NOT EXISTS lab_config_json JSONB DEFAULT '{}'::jsonb;
  END IF;
END $$;

COMMIT;
