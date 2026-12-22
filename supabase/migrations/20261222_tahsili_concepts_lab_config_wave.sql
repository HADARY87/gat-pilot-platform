-- Seed safe lab_config_json defaults and batch_id for active tahsili_concepts (130 concepts)
-- Preserves any existing keys inside lab_config_json while adding wave metadata.

BEGIN;

UPDATE public.tahsili_concepts
SET lab_config_json = COALESCE(lab_config_json, '{}'::jsonb)
  || jsonb_build_object(
       'batch_id', 'wave_lab_config_20261222',
       'family', CASE lower(coalesce(subject, ''))
         WHEN 'physics'   THEN 'numeric-proportional'
         WHEN 'math'      THEN 'numeric-proportional'
         WHEN 'chemistry' THEN 'equilibrium-systems'
         WHEN 'biology'   THEN 'equilibrium-systems'
         ELSE 'universal-fallback'
       END,
       'min', CASE lower(coalesce(subject, ''))
         WHEN 'chemistry' THEN 0
         ELSE 0
       END,
       'max', CASE lower(coalesce(subject, ''))
         WHEN 'chemistry' THEN 14
         WHEN 'physics'   THEN 120
         ELSE 100
       END,
       'step', CASE lower(coalesce(subject, ''))
         WHEN 'chemistry' THEN 0.5
         WHEN 'physics'   THEN 0.5
         WHEN 'biology'   THEN 5
         ELSE 1
       END,
       'unit', CASE lower(coalesce(subject, ''))
         WHEN 'chemistry' THEN 'pH'
         WHEN 'physics'   THEN 'm/s'
         WHEN 'biology'   THEN '%'
         ELSE ''
       END
     )
WHERE is_active = true
  AND (lab_config_json IS NULL OR NOT (lab_config_json ? 'batch_id'));

COMMIT;