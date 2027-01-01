-- ============================================================================
-- Mawhiba L1 Batch 02 Seed (4 audio-free, official-style CBT questions, 1 per domain)
-- Does NOT modify L1-pilot-01 rows.
-- Idempotent: ON CONFLICT (id) DO UPDATE (matches public.mawhiba_questions PK)
-- ============================================================================

INSERT INTO public.mawhiba_questions (
  id, exam_track, level_id, grade_min, grade_max, domain, sub_skill, language,
  stem, read_aloud_text, visual_spec, options, correct_option,
  discovery_explanation, gentle_feedback_by_option, interactive_lab, batch_id, is_published
) VALUES
(
  'MWB-L1-FLX-0002', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_FLEX', 'rule_shifting', 'ar',
  'وفق القاعدة الجديدة: إذا كان المربع يساوي ٣ والنجمة تساوي ٤، فما قيمة نجمتين معاً؟',
  NULL,
  '{"type":"svg_scene","sceneId":"flex_rule_shift_02","svgPath":"video-pipeline/scenes/flex_rule_shift_02.svg"}'::jsonb,
  '{"A":"٨","B":"٧","C":"٦","D":"٤"}'::jsonb,
  'A',
  'حسب القاعدة الجديدة قيمة النجمة ٤، لذا فإن نجمتين معاً تساويان ٤ + ٤ = ٨.',
  '{"A":"رائع! طبّقت القاعدة الجديدة بدقة.","B":"قريب جداً! ٧ هي قيمة مربع ونجمة معاً، أما هنا فنريد نجمتين فقط.","C":"٦ هي قيمة مربعين معاً (٣ + ٣)، انتبه إلى رمز النجمة.","D":"٤ هي قيمة نجمة واحدة فقط، اجمعها مع نفسها للنجمتين."}'::jsonb,
  '{"labType":"rule_shifting","childPrompt":"استبدل كل نجمة بالعدد ٤ واجمع."}'::jsonb,
  'L1-batch-02', true
),
(
  'MWB-L1-MTH-0002', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_MATH_SPATIAL', 'sequences_and_patterns', 'ar',
  'ما العدد التالي في المتتالية: ٢ ، ٥ ، ٨ ، ... ؟',
  NULL,
  '{"type":"svg_scene","sceneId":"math_pattern_seq_02","svgPath":"video-pipeline/scenes/math_pattern_seq_02.svg"}'::jsonb,
  '{"A":"١١","B":"٩","C":"١٠","D":"١٢"}'::jsonb,
  'A',
  'الزيادة ثابتة بين كل عددين وهي +٣، لذلك ٨ + ٣ = ١١.',
  '{"A":"أحسنت! اكتشفت قاعدة الزيادة +٣ بدقة.","B":"لاحظ أن الفرق بين ٢ و٥ هو ٣ وليس ١.","C":"قريب! جرب حساب ٨ + ٣ بدلاً من ٨ + ٢.","D":"١٢ تزيد بمقدار ٤ عن ٨، بينما الزيادة الثابتة هنا هي ٣."}'::jsonb,
  '{"labType":"pattern_sequence","childPrompt":"أضف ٣ إلى آخر عدد ظاهر لإيجاد العدد التالي."}'::jsonb,
  'L1-batch-02', true
),
(
  'MWB-L1-SCI-0002', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_SCI', 'levers_and_equilibrium', 'ar',
  'في ميزان الرافعة المتزن ونقطة الارتكاز في المنتصف، إذا وُضعت كتلة ٤ كجم على اليسار، فكم يجب أن تكون الكتلة على اليمين ليبقى الميزان متزناً؟',
  NULL,
  '{"type":"svg_scene","sceneId":"sci_lever_balance_02","svgPath":"video-pipeline/scenes/sci_lever_balance_02.svg"}'::jsonb,
  '{"A":"٤ كجم","B":"٢ كجم","C":"٨ كجم","D":"٦ كجم"}'::jsonb,
  'A',
  'عندما تكون نقطة الارتكاز في المنتصف والمسافتان متساويتين، يتزن الميزان عندما تتساوى الكتلتان (٤ كجم = ٤ كجم).',
  '{"A":"ممتاز! تساوي المسافتين يعني تساوي الكتلتين.","B":"٢ كجم أخف من ٤ كجم، سيميل الميزان نحو اليسار.","C":"٨ كجم أثقل من ٤ كجم، سيميل الميزان نحو اليمين.","D":"٦ كجم أكبر من ٤ كجم ولن يتحقق الاتزان."}'::jsonb,
  '{"labType":"lever_balance","childPrompt":"وازن الكتلتين على جانبي نقطة الارتكاز."}'::jsonb,
  'L1-batch-02', true
),
(
  'MWB-L1-VRB-0002', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_VERBAL', 'odd_word_out', 'ar',
  'أي الكلمات التالية هي الكلمة المختلفة عن البقية؟',
  NULL,
  '{"type":"svg_scene","sceneId":"verbal_odd_word_02","svgPath":"video-pipeline/scenes/verbal_odd_word_02.svg"}'::jsonb,
  '{"A":"كتاب","B":"تفاح","C":"موز","D":"برتقال"}'::jsonb,
  'A',
  'التفاح والموز والبرتقال جميعها فواكه، أما الكتاب فهو ليس من الفواكه.',
  '{"A":"رائع! اكتشفت أن البقية فواكه والكتاب مختلف.","B":"التفاح من الفواكه مثل الموز والبرتقال.","C":"الموز من الفواكه مثل التفاح والبرتقال.","D":"البرتقال من الفواكه مثل التفاح والموز."}'::jsonb,
  '{"labType":"odd_word_out","childPrompt":"اختر الكلمة التي لا تنتمي لمجموعة الفواكه."}'::jsonb,
  'L1-batch-02', true
)
ON CONFLICT (id) DO UPDATE SET
  stem = EXCLUDED.stem,
  read_aloud_text = EXCLUDED.read_aloud_text,
  visual_spec = EXCLUDED.visual_spec,
  options = EXCLUDED.options,
  correct_option = EXCLUDED.correct_option,
  discovery_explanation = EXCLUDED.discovery_explanation,
  gentle_feedback_by_option = EXCLUDED.gentle_feedback_by_option,
  interactive_lab = EXCLUDED.interactive_lab,
  batch_id = EXCLUDED.batch_id,
  is_published = EXCLUDED.is_published;
