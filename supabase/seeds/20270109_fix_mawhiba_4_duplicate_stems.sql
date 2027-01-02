-- ============================================================================
-- Mawhiba Deduplication Patch: Replace 4 duplicate L3 stems with unique items
-- Preserves exact id, level_id, batch_id, domain, sub_skill, grade_min/max,
-- and correct_option so total=560 and exact 25% A/B/C/D balance remain intact.
-- Idempotent: safe to re-run at any time.
-- ============================================================================

BEGIN;

UPDATE public.mawhiba_questions
SET
  stem = 'وُضِعَ مكعبان متطابقان جنباً إلى جنب ليكوّنا متوازي مستطيلات واحداً. كم وجهاً خارجياً ظاهراً للمجسم الناتج؟',
  options = '{"A":"١٢ وجهاً","B":"١٠ أوجه","C":"٨ أوجه","D":"١١ وجهاً"}'::jsonb,
  discovery_explanation = 'للمكعبين معاً ١٢ وجهاً، لكن عند التلاصق يختفي وجهان متلاصقان فيتبقى ١٢ − ٢ = ١٠ أوجه خارجية.',
  gentle_feedback_by_option = '{"A":"١٢ تمثل أوجه المكعبين وهما منفصلان لا متلاصقين.","B":"ممتاز! طرحت الوجهين المتلاصقين فبقي ١٠ أوجه.","C":"٨ طرحت ٤ أوجه بدلاً من وجهين فقط.","D":"١١ طرحت وجهاً واحداً فقط رغم تلاصق وجهين."}'::jsonb
WHERE id = 'MWB-L3-MTH-0016';

UPDATE public.mawhiba_questions
SET
  stem = 'هرم رباعي منتظم له قاعدة مربعة وأربعة أوجه مثلثة جانبية. ما مجموع عدد رؤوسه وأحرفه معاً؟',
  options = '{"A":"٩","B":"١٢","C":"٨","D":"١٣"}'::jsonb,
  discovery_explanation = 'للهرم الرباعي ٥ رؤوس (٤ بالقاعدة وقمة واحدة) و٨ أحرف (٤ بالقاعدة و٤ جانبية)، والمجموع ٥ + ٨ = ١٣.',
  gentle_feedback_by_option = '{"A":"٩ أقل من المجموع؛ راجع عدد الأحرف الجانبية.","B":"١٢ عدد أحرف المكعب لا مجموع رؤوس وأحرف الهرم.","C":"٨ هو عدد الأحرف فقط دون الرؤوس.","D":"ممتاز! ٥ رؤوس + ٨ أحرف = ١٣."}'::jsonb
WHERE id = 'MWB-L3-MTH-0018';

UPDATE public.mawhiba_questions
SET
  stem = 'ترس قائد له ٣٦ سناً يدور بسرعة ٢٠ دورة في الدقيقة، ومتشابك مع ترس منقاد له ١٢ سناً. كم سرعة دوران الترس المنقاد؟',
  options = '{"A":"٦٠ دورة في الدقيقة","B":"٢٠ دورة في الدقيقة","C":"٤٠ دورة في الدقيقة","D":"١٠ دورات في الدقيقة"}'::jsonb,
  discovery_explanation = 'نحسب السرعة بالتناسب العكسي مع عدد الأسنان: (٢٠ × ٣٦) ÷ ١٢ = ٦٠ دورة في الدقيقة.',
  gentle_feedback_by_option = '{"A":"رائع! الترس الأصغر بثلاث مرات يدور أسرع بثلاث مرات (٦٠).","B":"التساوي يحدث فقط إذا تساوى عدد الأسنان.","C":"٤٠ ناتج المضاعفة مرتين بدلاً من ٣ مرات.","D":"الترس الأصغر يدور أسرع لا أبطأ."}'::jsonb
WHERE id = 'MWB-L3-SCI-0013';

UPDATE public.mawhiba_questions
SET
  stem = 'نظام نقل حركة مكوّن من بكرتين متصلتين بحزام مستقيم غير متقاطع؛ قطر الأولى ضعف قطر الثانية. إذا دارت البكرة الكبرى ٨ دورات، فكم دورة تدور البكرة الصغرى وفي أي اتجاه؟',
  options = '{"A":"٤ دورات في الاتجاه المعاكس","B":"١٦ دورة في الاتجاه نفسه","C":"٨ دورات في الاتجاه نفسه","D":"١٦ دورة في الاتجاه المعاكس"}'::jsonb,
  discovery_explanation = 'الحزام المستقيم يحافظ على اتجاه الدوران نفسه، ولأن قطر الصغرى نصف الكبرى فهي تدور ضعف الدورات: ٨ × ٢ = ١٦ دورة.',
  gentle_feedback_by_option = '{"A":"الحزام المستقيم لا يعكس الاتجاه، والصغرى تدور أكثر.","B":"ممتاز! ضعف عدد الدورات وفي الاتجاه نفسه.","C":"عدد الدورات يتضاعف لأن قطر الصغرى أصغر للنصف.","D":"العدد صحيح لكن الاتجاه لا ينعكس في الحزام المستقيم."}'::jsonb
WHERE id = 'MWB-L3-SCI-0014';

-- Final 560/560 Uniqueness, Balance & Lab Coverage Verification
WITH norm AS (
  SELECT
    level_id,
    sub_skill,
    correct_option,
    is_published,
    stem,
    options,
    discovery_explanation,
    gentle_feedback_by_option,
    REGEXP_REPLACE(BTRIM(stem), '\s+', ' ', 'g') AS norm_stem
  FROM public.mawhiba_questions
  WHERE exam_track = 'MAWHIBA' AND is_published = true
),
dup_groups AS (
  SELECT COUNT(*)::int AS duplicate_stem_groups
  FROM (SELECT norm_stem FROM norm GROUP BY norm_stem HAVING COUNT(*) > 1) d
)
SELECT
  COUNT(*)::int AS total_published,
  COUNT(DISTINCT norm_stem)::int AS distinct_stems,
  (SELECT duplicate_stem_groups FROM dup_groups) AS duplicate_stem_groups,
  COUNT(*) FILTER (WHERE stem ~ '[A-Za-z]' OR COALESCE(discovery_explanation, '') ~ '[A-Za-z]')::int AS english_leaks,
  COUNT(*) FILTER (WHERE sub_skill IN (
    'gears_and_belts', 'levers_and_equilibrium', 'pulleys_forces_motion', 'spatial_2d_3d',
    'sequences_and_patterns', 'math_logic_venn', 'visual_geometry', 'data_graph_interpretation'
  ))::int AS total_labs_covered
FROM norm;

SELECT
  level_id,
  COUNT(*)::int AS published_count,
  COUNT(*) FILTER (WHERE correct_option = 'A')::int AS opt_a,
  COUNT(*) FILTER (WHERE correct_option = 'B')::int AS opt_b,
  COUNT(*) FILTER (WHERE correct_option = 'C')::int AS opt_c,
  COUNT(*) FILTER (WHERE correct_option = 'D')::int AS opt_d
FROM public.mawhiba_questions
WHERE exam_track = 'MAWHIBA' AND is_published = true
GROUP BY level_id
ORDER BY level_id;

COMMIT;
