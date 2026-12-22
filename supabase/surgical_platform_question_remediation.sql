-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Comprehensive Platform Question Audit & Remediation SQL
-- Covers: tahsili, gat, step (including tahsili_balanced_v2, tahsili_batch_v2,
--         gat_new_skills_v1, step_new_skills_v1, tahsili_new_skills_mp_v1,
--         tahsili_new_skills_cb_v1)
--
-- Non-Negotiable Guardrails:
--   * Mandatory full snapshot backup: public._questions_backup_20261222
--   * Zero hard DELETEs on public.questions (safe deactivation only: is_active = false)
--   * Strictly excludes protected question IDs from all mutations:
--       - 0184f84a-b58b-401e-909c-dfa92219b899
--       - 01a17901-c4d9-40d0-a170-78935cddbff8
--   * 100% idempotent & transactional (safe preview with ROLLBACK option)
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. Mandatory Full Backup Snapshot
-- ============================================================================
CREATE TABLE IF NOT EXISTS public._questions_backup_20261222 AS
SELECT * FROM public.questions;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS review_reason TEXT,
  ADD COLUMN IF NOT EXISTS retired_at TIMESTAMPTZ;

-- ============================================================================
-- 2. Deterministic Calculus Skill Re-Mapping (Tahsili ONLY)
--    Creates math_12_15 / math_12_16 / math_12_18 if missing, and moves
--    misfiled calculus/derivative/integral/limit questions off geometry,
--    vectors, trigonometry, or parametric skills into their true skills.
-- ============================================================================
DO $$
DECLARE
  v_tahsili_exam_id CONSTANT UUID := '9b62f663-4008-4e14-966a-08245201e714';
  v_protected_ids   CONSTANT UUID[] := ARRAY[
    '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
    '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
  ];
  v_sec_math_id     UUID;
  v_skill_lim_id    UUID;
  v_skill_der_id    UUID;
  v_skill_int_id    UUID;
BEGIN
  SELECT id INTO v_sec_math_id
    FROM public.sections
   WHERE exam_id = v_tahsili_exam_id
     AND (slug IN ('tahsili-math', 'math') OR title_ar = 'الرياضيات')
   ORDER BY sort_order ASC, created_at ASC
   LIMIT 1;

  IF v_sec_math_id IS NOT NULL THEN
    -- Ensure dedicated calculus skills exist
    INSERT INTO public.skills (exam_id, section_id, slug, title_ar, axis_ar, axis_order, sort_order, target_time_sec)
    VALUES
      (v_tahsili_exam_id, v_sec_math_id, 'math_12_15', 'تقدير النهايات بيانياً وجبرياً', 'الرياضيات', 1, 33, 68),
      (v_tahsili_exam_id, v_sec_math_id, 'math_12_16', 'المشتقة وقواعد الاشتقاق والسرعة اللحظية', 'الرياضيات', 1, 34, 68),
      (v_tahsili_exam_id, v_sec_math_id, 'math_12_18', 'التكامل غير المحدد والمحدد والمساحة تحت المنحنى', 'الرياضيات', 1, 36, 68)
    ON CONFLICT (section_id, slug) DO NOTHING;

    SELECT id INTO v_skill_lim_id FROM public.skills WHERE exam_id = v_tahsili_exam_id AND slug = 'math_12_15' LIMIT 1;
    SELECT id INTO v_skill_der_id FROM public.skills WHERE exam_id = v_tahsili_exam_id AND slug = 'math_12_16' LIMIT 1;
    SELECT id INTO v_skill_int_id FROM public.skills WHERE exam_id = v_tahsili_exam_id AND slug = 'math_12_18' LIMIT 1;

    -- Integrals -> math_12_18
    IF v_skill_int_id IS NOT NULL THEN
      UPDATE public.questions q
         SET skill_id   = v_skill_int_id,
             section_id = v_sec_math_id,
             concept_id = 'math_12_18',
             subject    = 'math'
       WHERE q.exam_id = v_tahsili_exam_id
         AND q.id <> ALL(v_protected_ids)
         AND q.skill_id IS DISTINCT FROM v_skill_int_id
         AND (q.subject IS NULL OR q.subject = 'math')
         AND q.stem_ar ~* '(∫|\\int|التكامل|تكامل|\bdx\b)';
    END IF;

    -- Derivatives -> math_12_16
    IF v_skill_der_id IS NOT NULL THEN
      UPDATE public.questions q
         SET skill_id   = v_skill_der_id,
             section_id = v_sec_math_id,
             concept_id = 'math_12_16',
             subject    = 'math'
       WHERE q.exam_id = v_tahsili_exam_id
         AND q.id <> ALL(v_protected_ids)
         AND q.skill_id IS DISTINCT FROM v_skill_der_id
         AND q.skill_id IS DISTINCT FROM v_skill_int_id
         AND (q.subject IS NULL OR q.subject = 'math')
         AND q.stem_ar ~* '(f''+|المشتقة|مشتقة|اشتقاق|dy\s*/\s*dx)'
         AND q.stem_ar !~* '(∫|\\int|التكامل|تكامل)';
    END IF;

    -- Limits -> math_12_15
    IF v_skill_lim_id IS NOT NULL THEN
      UPDATE public.questions q
         SET skill_id   = v_skill_lim_id,
             section_id = v_sec_math_id,
             concept_id = 'math_12_15',
             subject    = 'math'
       WHERE q.exam_id = v_tahsili_exam_id
         AND q.id <> ALL(v_protected_ids)
         AND q.skill_id IS DISTINCT FROM v_skill_lim_id
         AND q.skill_id IS DISTINCT FROM v_skill_int_id
         AND q.skill_id IS DISTINCT FROM v_skill_der_id
         AND (q.subject IS NULL OR q.subject = 'math')
         AND q.stem_ar ~* '(\blim\b|\\lim|النهاية|نهاية)'
         AND q.stem_ar !~* '(∫|\\int|التكامل|تكامل|f''+|المشتقة|مشتقة)';
    END IF;
  END IF;
END $$;

-- ============================================================================
-- 3. Canonical LaTeX/KaTeX Normalization (All Tracks, Non-Destructive)
--    Preserves existing $...$ / $$...$$ blocks; normalizes raw integrals,
--    limits, powers, subscripts, fractions, radicals, and chemical equilibria.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.normalize_platform_katex_text(p_text TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_result TEXT := '';
  v_parts  TEXT[];
  v_part   TEXT;
  v_idx    INTEGER;
  v_seg    TEXT;
BEGIN
  IF p_text IS NULL THEN
    RETURN NULL;
  END IF;

  v_seg := BTRIM(p_text);
  IF v_seg = '' THEN
    RETURN '';
  END IF;

  -- Clean stray backticks and known OCR corruption
  v_seg := REPLACE(v_seg, '`', '');
  v_seg := REGEXP_REPLACE(v_seg, 'e\s*J\s*\(\s*x\s*/\s*1\s*\)', '$\\int \\frac{1}{x}\\,dx$', 'g');

  -- Split around existing $...$ and $$...$$ blocks so valid KaTeX stays untouched
  v_parts := REGEXP_SPLIT_TO_ARRAY(
    REGEXP_REPLACE(v_seg, '(\$\$[\s\S]*?\$\$|\$(?:\\.|[^$\\])+\$)', E'\x1E\\1\x1E', 'g'),
    E'\x1E'
  );

  FOR v_idx IN 1..COALESCE(ARRAY_LENGTH(v_parts, 1), 0) LOOP
    v_part := v_parts[v_idx];
    IF v_part = '' THEN
      CONTINUE;
    END IF;

    IF v_part LIKE '$%' AND v_part LIKE '%$' AND LENGTH(v_part) >= 2 THEN
      -- Existing delimited KaTeX block: keep intact
      v_result := v_result || v_part;
    ELSE
      -- Plain segment: wrap raw scientific/math notation into explicit $...$
      v_part := REGEXP_REPLACE(
        v_part,
        '∫\s*(?:_\{([^}]+)\}|_([0-9A-Za-z+\-]+))?\s*(?:\^\{([^}]+)\}|\^([0-9A-Za-z+\-]+))?\s*([^\n،؛؟$]{1,60}?\s*d[xyz])',
        '$\\int_{\1\2}^{\3\4} \5$',
        'g'
      );
      v_part := REGEXP_REPLACE(v_part, '\\int_\{\}\^\{\}', '\\int', 'g');
      v_part := REGEXP_REPLACE(v_part, '\blim\s*_\{([^}]+)\}', '$\\lim_{\1}$', 'g');
      v_part := REGEXP_REPLACE(v_part, '⇌', '$\\rightleftharpoons$', 'g');
      v_part := REGEXP_REPLACE(v_part, '\\?frac\{([^{}]+)\}\{([^{}]+)\}', '$\\frac{\1}{\2}$', 'g');
      v_part := REGEXP_REPLACE(v_part, '\\?sqrt\{([^{}]+)\}', '$\\sqrt{\1}$', 'g');
      v_part := REGEXP_REPLACE(v_part, '√\s*\(([^()]{1,40})\)', '$\\sqrt{\1}$', 'g');
      v_part := REGEXP_REPLACE(
        v_part,
        '(?<![\\$A-Za-z0-9\u0621-\u064A])([A-Za-z0-9]+(?:\^\{[^{}]+\}|_\{[^{}]+\})+)(?![A-Za-z0-9{}$])',
        '$\1$',
        'g'
      );
      -- Normalize stray whitespace before Arabic/English punctuation
      v_part := REGEXP_REPLACE(v_part, '[ \t]+([؟،؛!.])', '\1', 'g');
      v_part := REGEXP_REPLACE(v_part, '[ \t]{2,}', ' ', 'g');
      v_result := v_result || v_part;
    END IF;
  END LOOP;

  RETURN BTRIM(v_result);
END;
$$;

-- Apply KaTeX normalization (strictly skipping protected question IDs)
UPDATE public.questions q
   SET stem_ar        = public.normalize_platform_katex_text(q.stem_ar),
       option_a       = public.normalize_platform_katex_text(q.option_a),
       option_b       = public.normalize_platform_katex_text(q.option_b),
       option_c       = public.normalize_platform_katex_text(q.option_c),
       option_d       = public.normalize_platform_katex_text(q.option_d),
       explanation_ar = public.normalize_platform_katex_text(q.explanation_ar)
 WHERE q.id NOT IN (
   '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
   '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
 )
 AND (
   q.stem_ar IS DISTINCT FROM public.normalize_platform_katex_text(q.stem_ar)
   OR q.option_a IS DISTINCT FROM public.normalize_platform_katex_text(q.option_a)
   OR q.option_b IS DISTINCT FROM public.normalize_platform_katex_text(q.option_b)
   OR q.option_c IS DISTINCT FROM public.normalize_platform_katex_text(q.option_c)
   OR q.option_d IS DISTINCT FROM public.normalize_platform_katex_text(q.option_d)
   OR q.explanation_ar IS DISTINCT FROM public.normalize_platform_katex_text(q.explanation_ar)
 );

-- ============================================================================
-- 4. Safe Deactivation of Mathematically Inconsistent Questions (Zero DELETE)
--    Flags invalid `correct_option`, blank options, or unbalanced `$` delimiters.
-- ============================================================================
UPDATE public.questions q
   SET is_active     = FALSE,
       is_published  = FALSE,
       retired_at    = COALESCE(q.retired_at, NOW()),
       needs_review  = TRUE,
       review_reason = ARRAY_TO_STRING(
         ARRAY_REMOVE(ARRAY[
           CASE WHEN q.correct_option NOT IN ('A', 'B', 'C', 'D') THEN 'INVALID_CORRECT_OPTION' END,
           CASE WHEN COALESCE(BTRIM(q.option_a), '') = ''
                  OR COALESCE(BTRIM(q.option_b), '') = ''
                  OR COALESCE(BTRIM(q.option_c), '') = ''
                  OR COALESCE(BTRIM(q.option_d), '') = '' THEN 'EMPTY_OPTION' END,
           CASE WHEN ((LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'))
                      - LENGTH(REPLACE(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'), '$', ''))) % 2 = 1)
                THEN 'UNBALANCED_KATEX_DOLLAR' END,
           CASE WHEN q.stem_ar ~ 'e\s*J\s*\(' THEN 'BROKEN_OCR_TOKEN' END
         ], NULL),
         ','
       )
 WHERE q.id NOT IN (
   '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
   '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
 )
 AND (
   q.correct_option NOT IN ('A', 'B', 'C', 'D')
   OR COALESCE(BTRIM(q.option_a), '') = ''
   OR COALESCE(BTRIM(q.option_b), '') = ''
   OR COALESCE(BTRIM(q.option_c), '') = ''
   OR COALESCE(BTRIM(q.option_d), '') = ''
   OR ((LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'))
        - LENGTH(REPLACE(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'), '$', ''))) % 2 = 1)
   OR q.stem_ar ~ 'e\s*J\s*\('
 );

-- ============================================================================
-- 5. Final Verification SELECT Queries
-- ============================================================================

-- 5A) Counts by exam_slug and batch_id (active vs deactivated vs needs_review)
SELECT
  COALESCE(e.slug, 'unknown') AS exam_type,
  COALESCE(q.batch_id, q.batch_label, 'untagged') AS batch_id,
  COUNT(*) AS total_questions,
  COUNT(*) FILTER (WHERE COALESCE(q.is_active, TRUE) = TRUE AND q.is_published = TRUE) AS active_published,
  COUNT(*) FILTER (WHERE COALESCE(q.is_active, TRUE) = FALSE) AS deactivated,
  COUNT(*) FILTER (WHERE q.needs_review = TRUE) AS needs_review
FROM public.questions q
LEFT JOIN public.exams e ON e.id = q.exam_id
GROUP BY 1, 2
ORDER BY 1, 2;

-- 5B) Remaining mismatched calculus skill_ids in Tahsili
SELECT
  s.slug AS current_skill_slug,
  s.title_ar AS current_skill_title,
  COUNT(*) AS mismatched_count
FROM public.questions q
LEFT JOIN public.skills s ON s.id = q.skill_id
WHERE q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
  AND COALESCE(q.is_active, TRUE) = TRUE
  AND q.stem_ar ~* '(∫|\\int|التكامل|تكامل|\bdx\b|f''+|المشتقة|مشتقة|\blim\b|\\lim)'
  AND COALESCE(s.slug, '') NOT IN ('math_12_15', 'math_12_16', 'math_12_17', 'math_12_18')
GROUP BY s.slug, s.title_ar
ORDER BY mismatched_count DESC;

-- 5C) Remaining raw math patterns across active published questions
SELECT
  COALESCE(e.slug, 'unknown') AS exam_type,
  COUNT(*) FILTER (WHERE q.stem_ar ~ '∫\s*_' AND q.stem_ar NOT LIKE '%$%') AS raw_undelimited_integrals,
  COUNT(*) FILTER (WHERE q.stem_ar ~ '\blim\s*_' AND q.stem_ar NOT LIKE '%$%') AS raw_undelimited_limits,
  COUNT(*) FILTER (WHERE q.stem_ar ~ '⇌' AND q.stem_ar NOT LIKE '%$%') AS raw_equilibria,
  COUNT(*) FILTER (WHERE q.stem_ar ~ 'e\s*J\s*\(') AS broken_ej_ocr,
  COUNT(*) FILTER (WHERE ((LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'))
                         - LENGTH(REPLACE(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '\\\$', '', 'g'), '$', ''))) % 2 = 1)) AS unbalanced_dollars
FROM public.questions q
LEFT JOIN public.exams e ON e.id = q.exam_id
WHERE COALESCE(q.is_active, TRUE) = TRUE
GROUP BY 1
ORDER BY 1;

-- Safe preview: change ROLLBACK to COMMIT after reviewing 5A/5B/5C outputs!
ROLLBACK;
