-- Reference snapshot: public._questions_backup_20261222 (2,515 rows)
-- Protected IDs:
--   0184f84a-b58b-401e-909c-dfa92219b899
--   01a17901-c4d9-40d0-a170-78935cddbff8
-- Trigger state: trg_01_questions_normalize_and_guard (tgenabled = 'O')

CREATE TABLE IF NOT EXISTS public.tahsili_concepts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  subject text NOT NULL CHECK (subject IN ('math', 'physics', 'chemistry', 'biology')),
  grade_level smallint NOT NULL CHECK (grade_level IN (10, 11, 12)),
  title_ar text NOT NULL,
  video_url text,
  video_duration_sec integer CHECK (video_duration_sec IS NULL OR (video_duration_sec BETWEEN 60 AND 150)),
  lab_type text CHECK (lab_type IN ('graph-sandbox', 'law-proportionality', 'reaction-explorer', 'compare-hotspot')),
  lab_config_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS concept_id text,
  ADD COLUMN IF NOT EXISTS cognitive_mode text CHECK (cognitive_mode IS NULL OR cognitive_mode IN ('recall', 'compare', 'apply', 'trap')),
  ADD COLUMN IF NOT EXISTS trigger_hint text,
  ADD COLUMN IF NOT EXISTS core_solution text,
  ADD COLUMN IF NOT EXISTS distractor_map jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS retired_at timestamptz;
