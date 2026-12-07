-- ============================================================================
-- منصة الصفوة التعليمية — فحص شامل لبنك الأسئلة (READ-ONLY AUDIT ONLY)
-- 100% استعلامات قراءة فقط (SELECT) — لا يقوم بأي تعديل أو حذف في قاعدة البيانات.
--
-- طريقة التشغيل في Supabase SQL Editor:
--   • يمكنك تشغيل كل استعلام (1، 2، 3، 4) على حدة بتظليله ثم الضغط على Run
--     لعرضه كجدول منظم وقابل للتصدير (CSV).
--   • ملاحظة: تم التحقق من جميع أسماء الأعمدة لتطابق المخطط الفعلي للمشروع:
--     exams(id, slug, title_ar)
--     sections(id, exam_id, slug, title_ar, sort_order)
--     skills(id, exam_id, section_id, slug, title_ar)
--     questions(id, exam_id, section_id, skill_id, stem_ar, difficulty_level,
--               is_published, lifecycle_status, explanation_ar)
-- ============================================================================


-- ============================================================================
-- [1] إحصائية العدد لكل اختبار وقسم + الأسئلة اليتيمة (Orphaned Questions)
-- ============================================================================
SELECT
  COALESCE(e.slug, '⚠️ بدون اختبار') AS exam_slug,
  COALESCE(e.title_ar, '⚠️ بدون اختبار') AS exam_title_ar,
  COALESCE(s.slug, '⚠️ بدون قسم (يتيم)') AS section_slug,
  COALESCE(s.title_ar, '⚠️ بدون قسم (يتيم)') AS section_title_ar,
  COUNT(q.id) AS total_questions,
  COUNT(q.id) FILTER (
    WHERE q.is_published = TRUE
      AND COALESCE(q.lifecycle_status, 'active') = 'active'
  ) AS active_published_count,
  COUNT(q.id) FILTER (
    WHERE q.is_published = FALSE
       OR COALESCE(q.lifecycle_status, 'active') <> 'active'
  ) AS archived_or_unpublished_count,
  COUNT(q.id) FILTER (WHERE q.section_id IS NULL) AS missing_section_id_count,
  COUNT(q.id) FILTER (WHERE q.skill_id IS NULL) AS missing_skill_id_count
FROM public.questions q
LEFT JOIN public.exams e ON e.id = q.exam_id
LEFT JOIN public.sections s ON s.id = q.section_id
GROUP BY e.slug, e.title_ar, s.slug, s.title_ar, s.sort_order
ORDER BY e.slug NULLS FIRST, s.sort_order NULLS FIRST, s.slug;


-- ============================================================================
-- [2] توزيع مستويات الصعوبة (سهل = 1 / متوسط = 2 / صعب = 3) داخل كل اختبار وقسم
-- ============================================================================
WITH base AS (
  SELECT
    COALESCE(e.slug, 'unknown') AS exam_slug,
    COALESCE(e.title_ar, 'غير محدد') AS exam_title_ar,
    COALESCE(s.title_ar, 'بدون قسم') AS section_title_ar,
    s.sort_order,
    q.difficulty_level
  FROM public.questions q
  LEFT JOIN public.exams e ON e.id = q.exam_id
  LEFT JOIN public.sections s ON s.id = q.section_id
  WHERE q.is_published = TRUE
    AND COALESCE(q.lifecycle_status, 'active') = 'active'
)
SELECT
  exam_slug,
  exam_title_ar,
  section_title_ar,
  COUNT(*) AS active_total,
  COUNT(*) FILTER (WHERE difficulty_level = 1) AS easy_count,
  ROUND(100.0 * COUNT(*) FILTER (WHERE difficulty_level = 1) / NULLIF(COUNT(*), 0), 1) AS easy_pct,
  COUNT(*) FILTER (WHERE difficulty_level = 2) AS medium_count,
  ROUND(100.0 * COUNT(*) FILTER (WHERE difficulty_level = 2) / NULLIF(COUNT(*), 0), 1) AS medium_pct,
  COUNT(*) FILTER (WHERE difficulty_level = 3) AS hard_count,
  ROUND(100.0 * COUNT(*) FILTER (WHERE difficulty_level = 3) / NULLIF(COUNT(*), 0), 1) AS hard_pct,
  COUNT(*) FILTER (WHERE difficulty_level IS NULL OR difficulty_level NOT IN (1, 2, 3)) AS unknown_diff_count,
  TRIM(BOTH '، ' FROM CONCAT(
    CASE WHEN COUNT(*) FILTER (WHERE difficulty_level = 1) = 0 THEN 'نقص: سهل، ' ELSE '' END,
    CASE WHEN COUNT(*) FILTER (WHERE difficulty_level = 2) = 0 THEN 'نقص: متوسط، ' ELSE '' END,
    CASE WHEN COUNT(*) FILTER (WHERE difficulty_level = 3) = 0 THEN 'نقص: صعب، ' ELSE '' END,
    CASE
      WHEN COUNT(*) FILTER (WHERE difficulty_level = 1) > 0
       AND COUNT(*) FILTER (WHERE difficulty_level = 2) > 0
       AND COUNT(*) FILTER (WHERE difficulty_level = 3) > 0
      THEN 'متوازن ✓'
      ELSE ''
    END
  )) AS balance_status
FROM base
GROUP BY exam_slug, exam_title_ar, section_title_ar, sort_order
ORDER BY exam_slug, sort_order NULLS LAST, section_title_ar;


-- ============================================================================
-- [3] فحص تداخل الأقسام واللغة والربط (Cross-Section Contamination Audit)
-- يعرض id السؤال + أول 60 حرفاً + نوع التداخل + القسم الحالي + القسم المقترح
-- ============================================================================
WITH classified AS (
  SELECT
    q.id,
    LEFT(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), E'[\\r\\n]+', ' ', 'g'), 60) AS stem_preview_60,
    e.slug AS question_exam_slug,
    se.slug AS section_exam_slug,
    s.slug AS current_section_slug,
    s.title_ar AS current_section_title,
    q.is_published,
    COALESCE(q.lifecycle_status, 'active') AS lifecycle_status,
    -- طول الحروف اللاتينية والعربية في نص السؤال
    LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '[^A-Za-z]', '', 'g')) AS latin_chars,
    LENGTH(REGEXP_REPLACE(COALESCE(q.stem_ar, ''), '[^؀-ۿ]', '', 'g')) AS arabic_chars,
    -- مؤشرات الكمي (رموز رياضية ومعادلات)
    (
      COALESCE(q.stem_ar, '') ~* '(\\frac|\\sqrt|أوجد قيمة|قارن بين|مساحة|محيط|معادلة|[0-9]+\s*[=+\-*/×÷]\s*[0-9]+|[0-9]+%)'
    ) AS has_quant_markers,
    -- مؤشرات اللفظي
    (
      COALESCE(q.stem_ar, '') ~* '(التناظر|الخطأ السياقي|إكمال الجمل|المفردة الشاذة|استيعاب المقروء|اختر العلاقة المماثلة|الكلمة الشاذة|المعنى السياقي)'
    ) AS has_verbal_markers,
    -- تصنيف القسم الحالي (كمي أم لفظي)
    (
      COALESCE(s.slug, '') ~* '(quant|math|algebra|geom|arith)'
      OR COALESCE(s.title_ar, '') ~* '(كمي|حساب|جبر|هندسة|إحصاء)'
    ) AS is_quant_section,
    (
      COALESCE(s.slug, '') ~* '(verbal|reading|analogy|sentence|context)'
      OR COALESCE(s.title_ar, '') ~* '(لفظي|تناظر|سياقي|مقروء|إكمال|مفردة)'
    ) AS is_verbal_section
  FROM public.questions q
  LEFT JOIN public.exams e ON e.id = q.exam_id
  LEFT JOIN public.sections s ON s.id = q.section_id
  LEFT JOIN public.exams se ON se.id = s.exam_id
)
SELECT
  id AS question_id,
  stem_preview_60,
  question_exam_slug,
  current_section_title AS current_section,
  CASE
    WHEN section_exam_slug IS NOT NULL AND question_exam_slug <> section_exam_slug
      THEN 'تعارض ربط الاختبار (questions.exam_id <> sections.exam_id)'
    WHEN question_exam_slug IN ('gat', 'tahsili') AND latin_chars >= 25 AND latin_chars > arabic_chars
      THEN 'تداخل لغة (نص إنجليزي طويل داخل قسم عربي)'
    WHEN question_exam_slug = 'step' AND arabic_chars >= 15 AND latin_chars < 5
      THEN 'تداخل لغة (نص عربي فقط داخل قسم STEP)'
    WHEN question_exam_slug = 'gat' AND is_verbal_section AND has_quant_markers AND NOT has_verbal_markers
      THEN 'تداخل كمي داخل قسم لفظي'
    WHEN question_exam_slug = 'gat' AND is_quant_section AND has_verbal_markers
      THEN 'تداخل لفظي داخل قسم كمي'
  END AS contamination_type,
  CASE
    WHEN section_exam_slug IS NOT NULL AND question_exam_slug <> section_exam_slug
      THEN 'مواءمة exam_id مع قسم ' || section_exam_slug
    WHEN question_exam_slug IN ('gat', 'tahsili') AND latin_chars >= 25 AND latin_chars > arabic_chars
      THEN 'نقل إلى اختبار STEP'
    WHEN question_exam_slug = 'step' AND arabic_chars >= 15 AND latin_chars < 5
      THEN 'نقل إلى اختبار القدرات (GAT) أو مراجعة الترجمة'
    WHEN question_exam_slug = 'gat' AND is_verbal_section AND has_quant_markers AND NOT has_verbal_markers
      THEN 'القسم الكمي (GAT Quantitative)'
    WHEN question_exam_slug = 'gat' AND is_quant_section AND has_verbal_markers
      THEN 'القسم اللفظي (GAT Verbal)'
  END AS suggested_section,
  is_published,
  lifecycle_status
FROM classified
WHERE
  (section_exam_slug IS NOT NULL AND question_exam_slug <> section_exam_slug)
  OR (question_exam_slug IN ('gat', 'tahsili') AND latin_chars >= 25 AND latin_chars > arabic_chars)
  OR (question_exam_slug = 'step' AND arabic_chars >= 15 AND latin_chars < 5)
  OR (question_exam_slug = 'gat' AND is_verbal_section AND has_quant_markers AND NOT has_verbal_markers)
  OR (question_exam_slug = 'gat' AND is_quant_section AND has_verbal_markers)
ORDER BY contamination_type, question_exam_slug, current_section_title;


-- ============================================================================
-- [4] جاهزية الشروحات النصية (`explanation_ar` فارغ أو قصير جداً < 20 حرفاً)
-- ============================================================================
SELECT
  COALESCE(e.slug, 'unknown') AS exam_slug,
  COALESCE(e.title_ar, 'غير محدد') AS exam_title_ar,
  COALESCE(s.title_ar, 'بدون قسم') AS section_title_ar,
  COUNT(q.id) AS total_active_questions,
  COUNT(q.id) FILTER (
    WHERE q.explanation_ar IS NULL OR LENGTH(TRIM(q.explanation_ar)) = 0
  ) AS empty_explanation_count,
  COUNT(q.id) FILTER (
    WHERE q.explanation_ar IS NOT NULL
      AND LENGTH(TRIM(q.explanation_ar)) > 0
      AND LENGTH(TRIM(q.explanation_ar)) < 20
  ) AS very_short_explanation_count,
  COUNT(q.id) FILTER (
    WHERE q.explanation_ar IS NOT NULL AND LENGTH(TRIM(q.explanation_ar)) >= 20
  ) AS ready_explanation_count,
  ROUND(
    100.0 * COUNT(q.id) FILTER (
      WHERE q.explanation_ar IS NOT NULL AND LENGTH(TRIM(q.explanation_ar)) >= 20
    ) / NULLIF(COUNT(q.id), 0),
    1
  ) AS explanation_readiness_pct
FROM public.questions q
LEFT JOIN public.exams e ON e.id = q.exam_id
LEFT JOIN public.sections s ON s.id = q.section_id
WHERE q.is_published = TRUE
  AND COALESCE(q.lifecycle_status, 'active') = 'active'
GROUP BY e.slug, e.title_ar, s.title_ar, s.sort_order
ORDER BY e.slug, s.sort_order NULLS LAST, s.title_ar;
