-- ============================================================================
-- PACK 3: NARROW NON-DESTRUCTIVE QUARANTINE — EXACT DUPLICATE EXCESS ONLY
-- (2026-12-29)
--
-- Live audit baseline:
--   published: gat=1022, step=828, tahsili=916
--   dup options: 0 | no-skill: 0 | short GAT analogy (<15 chars): legit (KEPT)
--   exact duplicate stems: 19 groups, 39 excess rows
--
-- Action:
--   Quarantine ONLY exact duplicate excess rows (rn > 1, keeps oldest active).
--   NO DELETE statements. Idempotent. Protected IDs strictly excluded:
--     0184f84a-b58b-401e-909c-dfa92219b899
--     01a17901-c4d9-40d0-a170-78935cddbff8
--
-- DO NOT RUN LIVE WITHOUT MOHAMED'S APPROVAL.
-- ============================================================================

BEGIN;

WITH ranked_dups AS (
  SELECT
    q.id,
    ROW_NUMBER() OVER (
      PARTITION BY q.exam_id, LOWER(REGEXP_REPLACE(TRIM(COALESCE(q.stem_ar, '')), '\s+', ' ', 'g'))
      ORDER BY q.created_at ASC NULLS LAST, q.id ASC
    ) AS rn
  FROM public.questions q
  WHERE q.is_published = TRUE
    AND COALESCE(q.is_active, TRUE) = TRUE
    AND q.retired_at IS NULL
    AND q.id NOT IN (
      '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
      '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
    )
)
UPDATE public.questions q
SET
  is_published = FALSE,
  is_active = FALSE,
  lifecycle_status = 'quarantined'
FROM ranked_dups r
WHERE q.id = r.id
  AND r.rn > 1;

COMMIT;
