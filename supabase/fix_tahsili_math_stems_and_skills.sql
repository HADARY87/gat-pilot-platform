-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Reviewable SQL Script: Fix Tahsili Math Misaligned Skills & Broken Stems
-- Target Track ONLY: tahsili (exam_id = '9b62f663-4008-4e14-966a-08245201e714')
--
-- Guardrails:
--   * Zero changes to GAT or STEP.
--   * Strictly excludes protected question IDs:
--       - 0184f84a-b58b-401e-909c-dfa92219b899
--       - 01a17901-c4d9-40d0-a170-78935cddbff8
--   * Run Part A (Dry-Run SELECT) first to inspect exact rows before Part B.
--   * Part B runs inside BEGIN ... ROLLBACK by default for safe preview.
--     Change ROLLBACK to COMMIT only after verifying the previewed rows.
-- ============================================================================

-- ============================================================================
-- PART A: DRY-RUN SELECT — Inspect misaligned integral / derivative / limit
--         questions and broken OCR/LaTeX stems in tahsili-math
-- ============================================================================

-- A1) Questions containing integrals, derivatives, or limits currently mapped
--     to 'المعادلات الوسيطية والمنحنيات' or any non-matching skill
SELECT
  q.id AS question_id,
  s.slug AS current_skill_slug,
  s.title_ar AS current_skill_title,
  q.concept_id AS current_concept_id,
  CASE
    WHEN q.stem_ar ~* '(∫|\\int|التكامل|تكامل|\bdx\b)' THEN 'math_12_18'
    WHEN q.stem_ar ~* '(f''+|المشتقة|مشتقة|اشتقاق|dy\s*/\s*dx)' THEN 'math_12_16'
    WHEN q.stem_ar ~* '(\blim\b|\\lim|النهاية|نهاية)' THEN 'math_12_15'
    ELSE NULL
  END AS suggested_skill_slug,
  q.stem_ar,
  q.option_a,
  q.option_b,
  q.option_c,
  q.option_d
FROM public.questions q
LEFT JOIN public.skills s ON s.id = q.skill_id
WHERE q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
  AND q.id NOT IN (
    '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
    '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
  )
  AND (
    COALESCE(s.title_ar, '') LIKE '%المعادلات الوسيطية%'
    OR q.stem_ar ~* '(∫|\\int|التكامل|تكامل|\bdx\b|f''+|المشتقة|مشتقة|اشتقاق|dy\s*/\s*dx|\blim\b|\\lim|النهاية|نهاية)'
  )
  AND COALESCE(s.slug, '') NOT IN ('math_12_15', 'math_12_16', 'math_12_17', 'math_12_18')
ORDER BY suggested_skill_slug NULLS LAST, s.slug, q.id;

-- A2) Questions with broken OCR/RTL stems (e.g., "e J (x/1)", unbalanced "$", raw "∫_{")
SELECT
  q.id AS question_id,
  s.slug AS skill_slug,
  s.title_ar AS skill_title,
  q.stem_ar,
  (q.stem_ar ~ 'e\s*J\s*\(') AS has_broken_ej_token,
  ((LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'))
    - LENGTH(REPLACE(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'), '$', ''))) % 2 = 1) AS has_unbalanced_dollar,
  (q.stem_ar ~ '∫\s*_' AND q.stem_ar NOT LIKE '%$%') AS has_undelimited_integral,
  (q.stem_ar ~ '\blim\s*_' AND q.stem_ar NOT LIKE '%$%') AS has_undelimited_limit
FROM public.questions q
LEFT JOIN public.skills s ON s.id = q.skill_id
WHERE q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
  AND (
    q.stem_ar ~ 'e\s*J\s*\('
    OR q.stem_ar ~ '∫\s*_'
    OR q.stem_ar ~ '\blim\s*_'
    OR ((LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'))
         - LENGTH(REPLACE(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'), '$', ''))) % 2 = 1)
  )
ORDER BY q.id;

-- ============================================================================
-- PART B: GUARDED UPDATES (Preview inside transaction; ends with ROLLBACK)
-- ============================================================================
BEGIN;

-- B1) Re-map misaligned integral / derivative / limit questions to exact
--     curriculum skills (math_12_18, math_12_16, math_12_15)
DO $$
DECLARE
  v_tahsili_exam_id CONSTANT UUID := '9b62f663-4008-4e14-966a-08245201e714';
  v_protected_ids   CONSTANT UUID[] := ARRAY[
    '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
    '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
  ];
  v_sec_math_id     UUID;
  v_skill_int_id    UUID;
  v_skill_der_id    UUID;
  v_skill_lim_id    UUID;
BEGIN
  SELECT id INTO v_sec_math_id
    FROM public.sections
   WHERE exam_id = v_tahsili_exam_id
     AND (slug IN ('tahsili-math', 'math') OR title_ar = 'الرياضيات')
   ORDER BY sort_order ASC
   LIMIT 1;

  SELECT id INTO v_skill_int_id FROM public.skills WHERE exam_id = v_tahsili_exam_id AND slug = 'math_12_18' LIMIT 1;
  SELECT id INTO v_skill_der_id FROM public.skills WHERE exam_id = v_tahsili_exam_id AND slug = 'math_12_16' LIMIT 1;
  SELECT id INTO v_skill_lim_id FROM public.skills WHERE exam_id = v_tahsili_exam_id AND slug = 'math_12_15' LIMIT 1;

  -- Integrals -> math_12_18
  IF v_skill_int_id IS NOT NULL THEN
    WITH moved AS (
      UPDATE public.questions q
         SET skill_id   = v_skill_int_id,
             section_id = COALESCE(v_sec_math_id, q.section_id),
             concept_id = 'math_12_18',
             subject    = 'math'
       WHERE q.exam_id = v_tahsili_exam_id
         AND q.id <> ALL(v_protected_ids)
         AND q.skill_id IS DISTINCT FROM v_skill_int_id
         AND (q.subject IS NULL OR q.subject = 'math')
         AND q.stem_ar ~* '(∫|\\int|التكامل|تكامل|\bdx\b)'
      RETURNING q.id, q.concept_id
    )
    INSERT INTO public.tahsili_alignment_log (
      question_id, old_skill_id, new_skill_id, old_concept_id, new_concept_id, alignment_reason, needs_review, created_at
    )
    SELECT
      m.id, NULL, v_skill_int_id, NULL, 'math_12_18', 'CALCULUS_REMAP_INTEGRAL_TO_MATH_12_18', FALSE, NOW()
    FROM moved m;
  END IF;

  -- Derivatives -> math_12_16 (excluding integrals already moved above)
  IF v_skill_der_id IS NOT NULL THEN
    WITH moved AS (
      UPDATE public.questions q
         SET skill_id   = v_skill_der_id,
             section_id = COALESCE(v_sec_math_id, q.section_id),
             concept_id = 'math_12_16',
             subject    = 'math'
       WHERE q.exam_id = v_tahsili_exam_id
         AND q.id <> ALL(v_protected_ids)
         AND q.skill_id IS DISTINCT FROM v_skill_der_id
         AND q.skill_id IS DISTINCT FROM v_skill_int_id
         AND (q.subject IS NULL OR q.subject = 'math')
         AND q.stem_ar ~* '(f''+|المشتقة|مشتقة|اشتقاق|dy\s*/\s*dx)'
         AND q.stem_ar !~* '(∫|\\int|التكامل|تكامل)'
      RETURNING q.id
    )
    INSERT INTO public.tahsili_alignment_log (
      question_id, old_skill_id, new_skill_id, old_concept_id, new_concept_id, alignment_reason, needs_review, created_at
    )
    SELECT
      m.id, NULL, v_skill_der_id, NULL, 'math_12_16', 'CALCULUS_REMAP_DERIVATIVE_TO_MATH_12_16', FALSE, NOW()
    FROM moved m;
  END IF;

  -- Limits -> math_12_15 (excluding integrals & derivatives)
  IF v_skill_lim_id IS NOT NULL THEN
    WITH moved AS (
      UPDATE public.questions q
         SET skill_id   = v_skill_lim_id,
             section_id = COALESCE(v_sec_math_id, q.section_id),
             concept_id = 'math_12_15',
             subject    = 'math'
       WHERE q.exam_id = v_tahsili_exam_id
         AND q.id <> ALL(v_protected_ids)
         AND q.skill_id IS DISTINCT FROM v_skill_lim_id
         AND q.skill_id IS DISTINCT FROM v_skill_int_id
         AND q.skill_id IS DISTINCT FROM v_skill_der_id
         AND (q.subject IS NULL OR q.subject = 'math')
         AND q.stem_ar ~* '(\blim\b|\\lim|النهاية|نهاية)'
         AND q.stem_ar !~* '(∫|\\int|التكامل|تكامل|f''+|المشتقة|مشتقة)'
      RETURNING q.id
    )
    INSERT INTO public.tahsili_alignment_log (
      question_id, old_skill_id, new_skill_id, old_concept_id, new_concept_id, alignment_reason, needs_review, created_at
    )
    SELECT
      m.id, NULL, v_skill_lim_id, NULL, 'math_12_15', 'CALCULUS_REMAP_LIMIT_TO_MATH_12_15', FALSE, NOW()
    FROM moved m;
  END IF;
END $$;

-- B2) Repair known broken OCR/RTL token "e J (x/1)" -> "$\int \frac{1}{x}\,dx$"
--     and strip stray unbalanced trailing '$' (never touches protected IDs)
UPDATE public.questions q
   SET stem_ar = BTRIM(
         REGEXP_REPLACE(
           REGEXP_REPLACE(q.stem_ar, 'e\s*J\s*\(\s*x\s*/\s*1\s*\)', '$\\int \\frac{1}{x}\\,dx$', 'g'),
           '\s*->\s*',
           ' \\to ',
           'g'
         )
       )
 WHERE q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
   AND q.id NOT IN (
     '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
     '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
   )
   AND (
     q.stem_ar ~ 'e\s*J\s*\(\s*x\s*/\s*1\s*\)'
     OR (q.stem_ar ~ '\blim_' AND q.stem_ar LIKE '%->%')
   );

-- B3) Flag any remaining unverified OCR/unbalanced-dollar math stems for manual review
UPDATE public.questions q
   SET needs_review  = TRUE,
       review_reason = CASE
                         WHEN COALESCE(BTRIM(q.review_reason), '') = '' THEN 'BROKEN_MATH_STEM_OCR'
                         WHEN POSITION('BROKEN_MATH_STEM_OCR' IN q.review_reason) = 0 THEN q.review_reason || ',BROKEN_MATH_STEM_OCR'
                         ELSE q.review_reason
                       END
 WHERE q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
   AND q.id NOT IN (
     '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
     '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
   )
   AND (
     q.stem_ar ~ 'e\s*J\s*\('
     OR ((LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'))
          - LENGTH(REPLACE(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'), '$', ''))) % 2 = 1)
   );

-- ============================================================================
-- PART C: VERIFICATION SELECT (run inside same transaction before deciding)
-- ============================================================================
SELECT
  s.slug,
  s.title_ar,
  COUNT(q.id) AS total_questions
FROM public.skills s
LEFT JOIN public.questions q
  ON q.skill_id = s.id
 AND q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
 AND q.is_published = TRUE
WHERE s.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
  AND s.slug IN ('math_12_15', 'math_12_16', 'math_12_17', 'math_12_18')
GROUP BY s.slug, s.title_ar
ORDER BY s.slug;

-- Safe default: preview only! Change to COMMIT; after reviewing Part A & C output.
ROLLBACK;
