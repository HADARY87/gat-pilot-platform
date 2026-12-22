-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Migration: Full Decoupling of Concept Labs & Safe Atomic Question Batch Swap
-- Safe, Idempotent, Zero-Loss Architecture (Zero DELETEs on student data)
-- Protected IDs (never retired or deleted):
--   - 0184f84a-b58b-401e-909c-dfa92219b899
--   - 01a17901-c4d9-40d0-a170-78935cddbff8
-- ============================================================================

BEGIN;

-- 1) Independent Concept Labs Table (decoupled from public.questions payloads)
CREATE TABLE IF NOT EXISTS public.concept_labs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  concept_id TEXT REFERENCES public.tahsili_concepts(id) ON DELETE SET NULL,
  skill_id UUID REFERENCES public.skills(id) ON DELETE SET NULL,
  lab_type TEXT NOT NULL DEFAULT 'universal-fallback',
  lab_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  explanation_summary_ar TEXT,
  video_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_concept_labs_concept_active
  ON public.concept_labs (concept_id)
  WHERE is_active = TRUE AND concept_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_concept_labs_skill_active
  ON public.concept_labs (skill_id)
  WHERE is_active = TRUE AND skill_id IS NOT NULL;

ALTER TABLE public.concept_labs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'concept_labs'
      AND policyname = 'concept_labs_read_active'
  ) THEN
    CREATE POLICY concept_labs_read_active
      ON public.concept_labs
      FOR SELECT
      USING (is_active = TRUE);
  END IF;
END $$;

-- 2) Preserve skill-level explanations & videos even when old questions retire
ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS explanation_summary_ar TEXT,
  ADD COLUMN IF NOT EXISTS video_url TEXT;

-- Ensure soft-retire column exists on public.questions
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS retired_at TIMESTAMPTZ;

-- 3) Zero-Loss Atomic Batch Swap RPC (Soft-Retire ONLY, never hard-DELETE)
CREATE OR REPLACE FUNCTION public.swap_question_batch(
  p_new_batch_id TEXT,
  p_old_batch_id TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_protected_ids CONSTANT UUID[] := ARRAY[
    '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
    '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
  ];
  v_new_count     INTEGER;
  v_empty_skills  INTEGER;
  v_retired_count INTEGER;
BEGIN
  IF COALESCE(BTRIM(p_new_batch_id), '') = '' OR COALESCE(BTRIM(p_old_batch_id), '') = '' THEN
    RAISE EXCEPTION 'Invalid batch IDs: both p_new_batch_id and p_old_batch_id are required.';
  END IF;

  IF p_new_batch_id = p_old_batch_id THEN
    RAISE EXCEPTION 'p_new_batch_id and p_old_batch_id must differ.';
  END IF;

  -- Check active question count in new batch
  SELECT COUNT(*)::INTEGER INTO v_new_count
    FROM public.questions q
   WHERE q.batch_id = p_new_batch_id
     AND COALESCE(q.is_active, TRUE) = TRUE
     AND q.is_published = TRUE
     AND q.retired_at IS NULL;

  IF v_new_count = 0 THEN
    RAISE EXCEPTION 'Swap aborted: new batch (%) has 0 active published questions.', p_new_batch_id;
  END IF;

  -- Guarantee ZERO empty skills after swapping out old batch
  SELECT COUNT(*)::INTEGER INTO v_empty_skills
    FROM public.skills s
   WHERE NOT EXISTS (
     SELECT 1
       FROM public.questions q
      WHERE q.skill_id = s.id
        AND (
          (q.batch_id = p_new_batch_id AND COALESCE(q.is_active, TRUE) = TRUE AND q.is_published = TRUE AND q.retired_at IS NULL)
          OR (q.batch_id <> p_old_batch_id AND COALESCE(q.is_active, TRUE) = TRUE AND q.is_published = TRUE AND q.retired_at IS NULL)
          OR (q.id = ANY(v_protected_ids))
        )
   );

  IF v_empty_skills > 0 THEN
    RAISE EXCEPTION 'Swap aborted: % skill(s) would remain without an active question after retiring batch %.', v_empty_skills, p_old_batch_id;
  END IF;

  -- Soft-retire ONLY old batch rows (zero DELETEs; preserves question_attempts, student_mistakes, question_reports, question_audit_findings)
  UPDATE public.questions q
     SET is_active  = FALSE,
         retired_at = NOW()
   WHERE q.batch_id = p_old_batch_id
     AND q.retired_at IS NULL
     AND NOT (q.id = ANY(v_protected_ids));

  GET DIAGNOSTICS v_retired_count = ROW_COUNT;

  RETURN jsonb_build_object(
    'status', 'swapped',
    'new_batch_id', p_new_batch_id,
    'old_batch_id', p_old_batch_id,
    'new_batch_active_count', v_new_count,
    'empty_skills', v_empty_skills,
    'retired_count', v_retired_count,
    'swapped_at', NOW()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.swap_question_batch(TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.swap_question_batch(TEXT, TEXT) TO service_role;

COMMIT;
