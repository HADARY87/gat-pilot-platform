-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform / alsafwa-platform)
-- Surgical Closeout for ALL Prior Sub-Notes
-- File: supabase/closeout_all_subnotes.sql
--
-- Hard Guardrails:
--   * ZERO DELETEs from public.skills or public.questions.
--   * NEVER alter id, slug, or sort_order of existing rows.
--   * Protected question ID '01a17901-c4d9-40d0-a170-78935cddbff8' untouched.
--   * Fully idempotent (safe to re-run in Supabase SQL Editor).
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1) Reconcile 3 misplaced legacy axes + matching section_id
-- ----------------------------------------------------------------------------

-- 1a) GAT: gat-equations & gat-inequalities -> axis_ar = 'الجبر والمعادلات'
WITH gat_algebra_section AS (
  SELECT s.id AS section_id
    FROM public.sections s
   WHERE s.exam_id = '0aed56c8-4bd7-4d37-b5f7-1698306a0429'
     AND (
       s.slug ILIKE '%quant%'
       OR s.slug ILIKE '%algebra%'
       OR s.title_ar ILIKE '%الجبر%'
       OR s.title_ar ILIKE '%الكمي%'
     )
   ORDER BY
     CASE
       WHEN s.slug ILIKE '%algebra%' OR s.title_ar ILIKE '%الجبر%' THEN 0
       WHEN s.slug ILIKE '%quant%'   OR s.title_ar ILIKE '%الكمي%' THEN 1
       ELSE 2
     END,
     s.sort_order NULLS LAST
   LIMIT 1
)
UPDATE public.skills sk
   SET axis_ar    = 'الجبر والمعادلات',
       section_id = COALESCE((SELECT section_id FROM gat_algebra_section), sk.section_id)
 WHERE sk.exam_id = '0aed56c8-4bd7-4d37-b5f7-1698306a0429'
   AND (
     sk.id IN (
       '88defb65-07e5-4bbd-be36-dbfd5e76180f', -- gat-equations
       'b2698926-04aa-4a6a-bfe1-f1949b34d0a2'  -- gat-inequalities
     )
     OR sk.slug IN ('gat-equations', 'gat-inequalities')
   )
   AND (
     sk.axis_ar IS DISTINCT FROM 'الجبر والمعادلات'
     OR (
       (SELECT section_id FROM gat_algebra_section) IS NOT NULL
       AND sk.section_id IS DISTINCT FROM (SELECT section_id FROM gat_algebra_section)
     )
   );

-- 1b) STEP: step-conditionals -> axis_ar = 'القواعد والتراكيب (Grammar)'
WITH step_grammar_section AS (
  SELECT s.id AS section_id
    FROM public.sections s
   WHERE s.exam_id = 'f27e248b-0c70-478b-8787-e4aa28e0632d'
     AND (
       s.slug ILIKE '%grammar%'
       OR s.title_ar ILIKE '%القواعد%'
       OR s.title_ar ILIKE '%Grammar%'
     )
   ORDER BY
     CASE
       WHEN s.slug = 'grammar' OR s.slug ILIKE '%grammar%' THEN 0
       ELSE 1
     END,
     s.sort_order NULLS LAST
   LIMIT 1
)
UPDATE public.skills sk
   SET axis_ar    = 'القواعد والتراكيب (Grammar)',
       section_id = COALESCE((SELECT section_id FROM step_grammar_section), sk.section_id)
 WHERE sk.exam_id = 'f27e248b-0c70-478b-8787-e4aa28e0632d'
   AND (
     sk.id = '147e0c84-fa55-4673-882e-64fff0155696' -- step-conditionals
     OR sk.slug = 'step-conditionals'
   )
   AND (
     sk.axis_ar IS DISTINCT FROM 'القواعد والتراكيب (Grammar)'
     OR (
       (SELECT section_id FROM step_grammar_section) IS NOT NULL
       AND sk.section_id IS DISTINCT FROM (SELECT section_id FROM step_grammar_section)
     )
   );

-- ----------------------------------------------------------------------------
-- 2) Tahsili Chemistry near-duplicate differentiation (non-destructive)
--    Only refines title_ar if the paired slugs currently share the same title_ar
--    (normalized by trim/lower). Does NOT alter id, slug, or sort_order.
-- ----------------------------------------------------------------------------
WITH chem_pairs (slug_a, slug_b, suffix_a, suffix_b) AS (
  VALUES
    ('tahsili-chemistry_c08', 'tahsili-chemistry_c18', ' (تأسيسي)', ' (تطبيقي متقدم)'),
    ('tahsili-chemistry_c09', 'tahsili-chemistry_c21', ' (تأسيسي)', ' (تطبيقي متقدم)'),
    ('tahsili-chemistry_c10', 'tahsili-chemistry_c22', ' (تأسيسي)', ' (تطبيقي متقدم)'),
    ('tahsili-chemistry_c11', 'tahsili-chemistry_c23', ' (تأسيسي)', ' (تطبيقي متقدم)')
),
overlapping AS (
  SELECT p.slug_a, p.slug_b, p.suffix_a, p.suffix_b
    FROM chem_pairs p
    JOIN public.skills a
      ON a.exam_id = '9b62f663-4008-4e14-966a-08245201e714' AND a.slug = p.slug_a
    JOIN public.skills b
      ON b.exam_id = '9b62f663-4008-4e14-966a-08245201e714' AND b.slug = p.slug_b
   WHERE btrim(lower(a.title_ar)) = btrim(lower(b.title_ar))
),
upd_a AS (
  UPDATE public.skills s
     SET title_ar = btrim(s.title_ar) || o.suffix_a
    FROM overlapping o
   WHERE s.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
     AND s.slug = o.slug_a
     AND s.title_ar NOT LIKE '%' || o.suffix_a
  RETURNING s.id
)
UPDATE public.skills s
   SET title_ar = btrim(s.title_ar) || o.suffix_b
  FROM overlapping o
 WHERE s.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
   AND s.slug = o.slug_b
   AND s.title_ar NOT LIKE '%' || o.suffix_b;

COMMIT;

-- ============================================================================
-- 3) Verification Queries (Read-Only)
-- ============================================================================

-- (a) Remaining zero-question skills across the 3 active exam_id values
SELECT e.slug AS exam_slug,
       s.id,
       s.slug AS skill_slug,
       s.title_ar,
       s.axis_ar,
       s.section_id
  FROM public.skills s
  JOIN public.exams e ON e.id = s.exam_id
  LEFT JOIN public.questions q
    ON q.skill_id = s.id
   AND COALESCE(q.is_published, TRUE) = TRUE
 WHERE s.exam_id IN (
   '0aed56c8-4bd7-4d37-b5f7-1698306a0429', -- GAT
   '9b62f663-4008-4e14-966a-08245201e714', -- Tahsili
   'f27e248b-0c70-478b-8787-e4aa28e0632d'  -- STEP
 )
 GROUP BY e.slug, s.id, s.slug, s.title_ar, s.axis_ar, s.section_id
HAVING COUNT(q.id) = 0
 ORDER BY e.slug, s.axis_ar NULLS FIRST, s.slug;

-- (b) Any skills with axis_ar = 'غير محدد' or section_id IS NULL
SELECT e.slug AS exam_slug,
       s.id,
       s.slug AS skill_slug,
       s.title_ar,
       s.axis_ar,
       s.section_id
  FROM public.skills s
  JOIN public.exams e ON e.id = s.exam_id
 WHERE s.exam_id IN (
   '0aed56c8-4bd7-4d37-b5f7-1698306a0429',
   '9b62f663-4008-4e14-966a-08245201e714',
   'f27e248b-0c70-478b-8787-e4aa28e0632d'
 )
   AND (
     s.axis_ar = 'غير محدد'
     OR s.axis_ar IS NULL
     OR btrim(s.axis_ar) = ''
     OR s.section_id IS NULL
   )
 ORDER BY e.slug, s.slug;

-- (c) Duplicate title_ar per exam_id
SELECT e.slug AS exam_slug,
       s.exam_id,
       btrim(s.title_ar) AS title_ar,
       COUNT(*) AS dup_count,
       array_agg(s.slug ORDER BY s.slug) AS slugs
  FROM public.skills s
  JOIN public.exams e ON e.id = s.exam_id
 WHERE s.exam_id IN (
   '0aed56c8-4bd7-4d37-b5f7-1698306a0429',
   '9b62f663-4008-4e14-966a-08245201e714',
   'f27e248b-0c70-478b-8787-e4aa28e0632d'
 )
 GROUP BY e.slug, s.exam_id, btrim(s.title_ar)
HAVING COUNT(*) > 1
 ORDER BY e.slug, dup_count DESC, title_ar;
