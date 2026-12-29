-- ============================================================================
-- PACK 3: READ-ONLY CONTENT CLEAN AUDIT (2026-12-29)
-- No writes, no deletes, no mutations. Run in Supabase SQL Editor.
-- Protected IDs excluded from worst-30 defect listing:
--   0184f84a-b58b-401e-909c-dfa92219b899
--   01a17901-c4d9-40d0-a170-78935cddbff8
-- ============================================================================

-- 1) Summary counts per exam / section / skill (published & active)
WITH base AS (
  SELECT
    q.id,
    q.exam_id,
    q.section_id,
    q.skill_id,
    e.slug AS exam_slug,
    sec.title_ar AS section_title,
    sk.slug AS skill_slug,
    sk.title_ar AS skill_title,
    TRIM(COALESCE(q.stem_ar, '')) AS stem_clean,
    LOWER(REGEXP_REPLACE(TRIM(COALESCE(q.stem_ar, '')), '\s+', ' ', 'g')) AS stem_norm,
    (
      SELECT COUNT(DISTINCT LOWER(REGEXP_REPLACE(TRIM(COALESCE(opt, '')), '[\s$]+', '', 'g')))
      FROM unnest(ARRAY[q.option_a, q.option_b, q.option_c, q.option_d]) AS opt
      WHERE TRIM(COALESCE(opt, '')) <> ''
    ) AS distinct_opts,
    (q.stem_ar ~* '(في الشكل|الشكل المقابل|الرسم المقابل|في الرسم|الصورة التالية|المخطط التالي)'
     AND COALESCE(TRIM(q.diagram_svg), '') = ''
     AND COALESCE(TRIM(q.media_rel_path), '') = '') AS false_diagram_claim,
    (q.stem_ar ~* '(استمع|المقطع الصوتي|في التسجيل|التسجيل الصوتي|listen to the|audio clip)'
     AND COALESCE(TRIM(q.audio_url), '') = ''
     AND COALESCE(TRIM(q.listening_script), '') = '') AS false_audio_claim,
    (q.stem_ar ~* '(TODO|placeholder|مثال عام|نص تجريبي|question stem)'
     OR LENGTH(TRIM(COALESCE(q.stem_ar, ''))) < 15) AS generic_or_short_stem
  FROM public.questions q
  LEFT JOIN public.exams e ON e.id = q.exam_id
  LEFT JOIN public.sections sec ON sec.id = q.section_id
  LEFT JOIN public.skills sk ON sk.id = q.skill_id
  WHERE q.is_published = TRUE
    AND COALESCE(q.is_active, TRUE) = TRUE
    AND q.retired_at IS NULL
),
dups AS (
  SELECT stem_norm, COUNT(*) AS cnt
  FROM base
  GROUP BY stem_norm
  HAVING COUNT(*) > 1
)
SELECT
  b.exam_slug,
  b.section_title,
  b.skill_slug,
  b.skill_title,
  COUNT(*)::INT AS published_count,
  SUM(CASE WHEN b.distinct_opts < 4 THEN 1 ELSE 0 END)::INT AS dup_options_count,
  SUM(CASE WHEN d.stem_norm IS NOT NULL THEN 1 ELSE 0 END)::INT AS dup_stem_count,
  SUM(CASE WHEN b.generic_or_short_stem THEN 1 ELSE 0 END)::INT AS generic_stem_count,
  SUM(CASE WHEN b.false_diagram_claim THEN 1 ELSE 0 END)::INT AS false_diagram_count,
  SUM(CASE WHEN b.false_audio_claim THEN 1 ELSE 0 END)::INT AS false_audio_count,
  (COUNT(*) < 8) AS is_thin_skill
FROM base b
LEFT JOIN dups d ON d.stem_norm = b.stem_norm
GROUP BY b.exam_slug, b.section_title, b.skill_slug, b.skill_title
ORDER BY is_thin_skill DESC, dup_options_count DESC, dup_stem_count DESC, published_count ASC;

-- 2) Worst 30 defect examples with IDs (excluding protected IDs)
WITH base AS (
  SELECT
    q.id,
    e.slug AS exam_slug,
    sk.slug AS skill_slug,
    LEFT(TRIM(COALESCE(q.stem_ar, '')), 120) AS stem_preview,
    LOWER(REGEXP_REPLACE(TRIM(COALESCE(q.stem_ar, '')), '\s+', ' ', 'g')) AS stem_norm,
    (
      SELECT COUNT(DISTINCT LOWER(REGEXP_REPLACE(TRIM(COALESCE(opt, '')), '[\s$]+', '', 'g')))
      FROM unnest(ARRAY[q.option_a, q.option_b, q.option_c, q.option_d]) AS opt
      WHERE TRIM(COALESCE(opt, '')) <> ''
    ) < 4 AS has_dup_options,
    (q.stem_ar ~* '(في الشكل|الشكل المقابل|الرسم المقابل|في الرسم|الصورة التالية|المخطط التالي)'
     AND COALESCE(TRIM(q.diagram_svg), '') = ''
     AND COALESCE(TRIM(q.media_rel_path), '') = '') AS false_diagram_claim,
    (q.stem_ar ~* '(استمع|المقطع الصوتي|في التسجيل|التسجيل الصوتي|listen to the|audio clip)'
     AND COALESCE(TRIM(q.audio_url), '') = ''
     AND COALESCE(TRIM(q.listening_script), '') = '') AS false_audio_claim,
    (q.stem_ar ~* '(TODO|placeholder|مثال عام|نص تجريبي|question stem)'
     OR LENGTH(TRIM(COALESCE(q.stem_ar, ''))) < 15) AS generic_or_short_stem
  FROM public.questions q
  LEFT JOIN public.exams e ON e.id = q.exam_id
  LEFT JOIN public.skills sk ON sk.id = q.skill_id
  WHERE q.is_published = TRUE
    AND COALESCE(q.is_active, TRUE) = TRUE
    AND q.retired_at IS NULL
    AND q.id NOT IN (
      '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
      '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
    )
),
dups AS (
  SELECT stem_norm
  FROM base
  GROUP BY stem_norm
  HAVING COUNT(*) > 1
)
SELECT
  b.id,
  b.exam_slug,
  b.skill_slug,
  CONCAT_WS(', ',
    CASE WHEN b.has_dup_options THEN 'DUP_OPTIONS' END,
    CASE WHEN b.generic_or_short_stem THEN 'GENERIC_OR_SHORT_STEM' END,
    CASE WHEN b.false_diagram_claim THEN 'FALSE_DIAGRAM_CLAIM' END,
    CASE WHEN b.false_audio_claim THEN 'FALSE_AUDIO_CLAIM' END,
    CASE WHEN d.stem_norm IS NOT NULL THEN 'DUP_STEM' END
  ) AS defect_flags,
  b.stem_preview
FROM base b
LEFT JOIN dups d ON d.stem_norm = b.stem_norm
WHERE b.has_dup_options
   OR b.generic_or_short_stem
   OR b.false_diagram_claim
   OR b.false_audio_claim
   OR d.stem_norm IS NOT NULL
ORDER BY
  b.has_dup_options DESC,
  b.generic_or_short_stem DESC,
  b.false_diagram_claim DESC,
  b.false_audio_claim DESC
LIMIT 30;
