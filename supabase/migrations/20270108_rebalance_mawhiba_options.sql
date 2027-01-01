-- ============================================================================
-- Idempotent Rebalance of correct_option (A/B/C/D = ~25% each per level_id)
-- Safely swaps matching values inside BOTH options & gentle_feedback_by_option.
-- ============================================================================

BEGIN;

WITH numbered AS (
  SELECT
    id,
    correct_option AS old_key,
    (ARRAY['A', 'B', 'C', 'D'])[1 + ((ROW_NUMBER() OVER (PARTITION BY level_id ORDER BY id) - 1) % 4)] AS new_key,
    options,
    gentle_feedback_by_option
  FROM public.mawhiba_questions
  WHERE exam_track = 'MAWHIBA'
    AND is_published = true
    AND options ? 'A' AND options ? 'B' AND options ? 'C' AND options ? 'D'
),
swapped AS (
  SELECT
    id,
    old_key,
    new_key,
    CASE
      WHEN old_key = new_key THEN options
      ELSE jsonb_set(
        jsonb_set(options, ARRAY[new_key], options -> old_key),
        ARRAY[old_key],
        options -> new_key
      )
    END AS new_options,
    CASE
      WHEN old_key = new_key THEN gentle_feedback_by_option
      ELSE jsonb_set(
        jsonb_set(
          gentle_feedback_by_option,
          ARRAY[new_key],
          COALESCE(gentle_feedback_by_option -> old_key, '""'::jsonb)
        ),
        ARRAY[old_key],
        COALESCE(gentle_feedback_by_option -> new_key, '""'::jsonb)
      )
    END AS new_feedback
  FROM numbered
  WHERE old_key <> new_key
)
UPDATE public.mawhiba_questions q
SET
  options = s.new_options,
  gentle_feedback_by_option = s.new_feedback,
  correct_option = s.new_key
FROM swapped s
WHERE q.id = s.id;

SELECT
  level_id,
  COUNT(*)::int AS total_published,
  COUNT(*) FILTER (WHERE correct_option = 'A')::int AS cnt_a,
  COUNT(*) FILTER (WHERE correct_option = 'B')::int AS cnt_b,
  COUNT(*) FILTER (WHERE correct_option = 'C')::int AS cnt_c,
  COUNT(*) FILTER (WHERE correct_option = 'D')::int AS cnt_d
FROM public.mawhiba_questions
WHERE exam_track = 'MAWHIBA' AND is_published = true
GROUP BY level_id
ORDER BY level_id;

COMMIT;
