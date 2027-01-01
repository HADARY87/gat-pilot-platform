-- ============================================================================
-- Mawhiba L2 & L3 Batch Seed (8 audio-free CBT questions: 4 L2 + 4 L3)
-- Does NOT modify L1 rows. Idempotent: ON CONFLICT (id) DO UPDATE.
-- ============================================================================

INSERT INTO public.mawhiba_questions (
  id, exam_track, level_id, grade_min, grade_max, domain, sub_skill, language,
  stem, read_aloud_text, visual_spec, options, correct_option,
  discovery_explanation, gentle_feedback_by_option, interactive_lab, batch_id, is_published
) VALUES
(
  'MWB-L2-FLX-0001', 'MAWHIBA', 'L2', 6, 8, 'MAWHIBA_FLEX', 'logical_ordering', 'ar',
  'إذا كان سالم أسرع من خالد، وفهد أسرع من سالم، فمن هو الأسرع بين الثلاثة؟',
  NULL,
  '{"type":"svg_scene","sceneId":"l2_flx_order_01","svgPath":"video-pipeline/scenes/l2_flx_order_01.svg"}'::jsonb,
  '{"A":"فهد","B":"سالم","C":"خالد","D":"يتساوى الثلاثة"}'::jsonb,
  'A',
  'الترتيب من الأسرع إلى الأبطأ: فهد ← سالم ← خالد، إذن فهد هو الأسرع.',
  '{"A":"ممتاز! رتّبت المعطيات بتسلسل صحيح.","B":"سالم أسرع من خالد لكن فهد أسرع منه.","C":"خالد هو الأبطأ بين الثلاثة.","D":"المعطيات تحدد تفوقاً واضحاً في السرعة."}'::jsonb,
  '{"labType":"logical_ordering","childPrompt":"رتب الأسماء من الأسرع إلى الأبطأ."}'::jsonb,
  'L2-batch-01', true
),
(
  'MWB-L2-MTH-0001', 'MAWHIBA', 'L2', 6, 8, 'MAWHIBA_MATH_SPATIAL', 'number_sense', 'ar',
  'ما العدد التالي في النمط: ٣ ، ٦ ، ١٢ ، ٢٤ ، ... ؟',
  NULL,
  '{"type":"svg_scene","sceneId":"l2_mth_double_01","svgPath":"video-pipeline/scenes/l2_mth_double_01.svg"}'::jsonb,
  '{"A":"٤٨","B":"٣٦","C":"٣٠","D":"٢٨"}'::jsonb,
  'A',
  'كل حد يساوي ضعف الحد السابق: ٢٤ × ٢ = ٤٨.',
  '{"A":"رائع! لاحظت المضاعفة في كل خطوة.","B":"٣٦ ناتج جمع ١٢ وليس الضرب في ٢.","C":"النمط يضاعف العدد ولا يزيد ٦ ثابتة.","D":"الفرق يتضاعف في كل خطوة ولا يبقى ٤."}'::jsonb,
  '{"labType":"number_sense","childPrompt":"اضرب آخر حد في ٢."}'::jsonb,
  'L2-batch-01', true
),
(
  'MWB-L2-SCI-0001', 'MAWHIBA', 'L2', 6, 8, 'MAWHIBA_SCI', 'pulleys_forces_motion', 'ar',
  'إذا لزم رفع جسم وزنه ١٠ نيوتن باستخدام بكرة ثابتة مفردة، فما مقدار القوة اللازمة؟',
  NULL,
  '{"type":"svg_scene","sceneId":"l2_sci_pulley_01","svgPath":"video-pipeline/scenes/l2_sci_pulley_01.svg"}'::jsonb,
  '{"A":"١٠ نيوتن","B":"٥ نيوتن","C":"٢٠ نيوتن","D":"٢ نيوتن"}'::jsonb,
  'A',
  'البكرة الثابتة المفردة تغيّر اتجاه القوة فقط ولا تقلّل مقدارها، لذا تبقى القوة ١٠ نيوتن.',
  '{"A":"أحسنت! البكرة الثابتة تعكس الاتجاه فقط.","B":"تقليل القوة للنصف يحدث في البكرة المتحركة لا الثابتة.","C":"البكرة الثابتة لا تضاعف القوة المطلوبة.","D":"القوة المطلوبة تساوي وزن الجسم هنا."}'::jsonb,
  '{"labType":"pulleys","childPrompt":"قارن اتجاه القوة ومقدارها."}'::jsonb,
  'L2-batch-01', true
),
(
  'MWB-L2-VRB-0001', 'MAWHIBA', 'L2', 6, 8, 'MAWHIBA_VERBAL', 'sentence_completion', 'ar',
  'أكمل الجملة: القراءة المستمرة ___ حصيلة الطالب اللغوية.',
  NULL,
  '{"type":"svg_scene","sceneId":"l2_vrb_complete_01","svgPath":"video-pipeline/scenes/l2_vrb_complete_01.svg"}'::jsonb,
  '{"A":"تُثري","B":"تُضعف","C":"تُلغي","D":"تُعطّل"}'::jsonb,
  'A',
  'السياق إيجابي ويدل على الفائدة، لذلك أنسب كلمة هي (تُثري).',
  '{"A":"ممتاز! اخترت الكلمة الموافقة للسياق الإيجابي.","B":"تُضعف تعاكس فائدة القراءة المستمرة.","C":"تُلغي لا تناسب أثر القراءة الإيجابي.","D":"تُعطّل تناقض المعنى المقصود في الجملة."}'::jsonb,
  '{"labType":"sentence_completion","childPrompt":"حدّد إشارة الجملة ثم اختر الكلمة."}'::jsonb,
  'L2-batch-01', true
),
(
  'MWB-L3-FLX-0001', 'MAWHIBA', 'L3', 9, 10, 'MAWHIBA_FLEX', 'counterfactual_premises', 'ar',
  'بناءً على الافتراض: «كل الكواكب أكبر من الأرض باستثناء الأرض نفسها»، ما النتيجة المنطقية الصحيحة؟',
  NULL,
  '{"type":"svg_scene","sceneId":"l3_flx_premise_01","svgPath":"video-pipeline/scenes/l3_flx_premise_01.svg"}'::jsonb,
  '{"A":"الأرض أصغر الكواكب وفق الافتراض","B":"الأرض أكبر الكواكب","C":"جميع الكواكب متساوية الحجم","D":"لا يمكن المقارنة"}'::jsonb,
  'A',
  'نتبع الافتراض حرفياً دون الاعتماد على معلومات خارجية، فتكون الأرض أصغر الكواكب.',
  '{"A":"صحيح! التزمت بالافتراض منطقياً.","B":"هذا يناقض الافتراض المعطى صراحةً.","C":"الافتراض يذكر تفاوتاً واضحاً في الحجم.","D":"المقارنة ممكنة ومباشرة من النص."}'::jsonb,
  '{"labType":"counterfactual","childPrompt":"طبّق الافتراض كما هو."}'::jsonb,
  'L3-batch-01', true
),
(
  'MWB-L3-MTH-0001', 'MAWHIBA', 'L3', 9, 10, 'MAWHIBA_MATH_SPATIAL', 'math_logic_venn', 'ar',
  'في شكل فن الموضح (٧ فقط في الأولى، ٥ في التقاطع، ٦ فقط في الثانية)، ما العدد الكلي للعناصر؟',
  NULL,
  '{"type":"svg_scene","sceneId":"l3_mth_venn_01","svgPath":"video-pipeline/scenes/l3_mth_venn_01.svg"}'::jsonb,
  '{"A":"١٨","B":"٢٣","C":"١٢","D":"١٣"}'::jsonb,
  'A',
  'نجمع المناطق المنفصلة مرة واحدة فقط: ٧ + ٥ + ٦ = ١٨.',
  '{"A":"ممتاز! لم تكرر عدّ منطقة التقاطع.","B":"٢٣ تحسب التقاطع مرتين.","C":"١٢ تشمل الأولى والتقاطع فقط دون الثانية.","D":"١٣ تنسى منطقة التقاطع."}'::jsonb,
  '{"labType":"venn_logic","childPrompt":"اجمع كل منطقة مرة واحدة فقط."}'::jsonb,
  'L3-batch-01', true
),
(
  'MWB-L3-SCI-0001', 'MAWHIBA', 'L3', 9, 10, 'MAWHIBA_SCI', 'experimental_design', 'ar',
  'لاختبار أثر الضوء على نمو نباتين، ما المتغير الذي يجب تغييره فقط بين المجموعتين؟',
  NULL,
  '{"type":"svg_scene","sceneId":"l3_sci_control_01","svgPath":"video-pipeline/scenes/l3_sci_control_01.svg"}'::jsonb,
  '{"A":"الضوء","B":"كمية الماء","C":"نوع التربة","D":"حجم الأصيص"}'::jsonb,
  'A',
  'في التجربة المضبوطة نغيّر المتغير المستقل فقط (الضوء) ونثبت بقية العوامل.',
  '{"A":"رائع! الضوء هو المتغير المستقل المطلوب اختباره.","B":"كمية الماء يجب تثبيتها لضبط التجربة.","C":"نوع التربة عامل ثابت لا يُغيَّر هنا.","D":"حجم الأصيص يجب أن يبقى متطابقاً."}'::jsonb,
  '{"labType":"experimental_design","childPrompt":"غيّر عاملاً واحداً وثبّت البقية."}'::jsonb,
  'L3-batch-01', true
),
(
  'MWB-L3-VRB-0001', 'MAWHIBA', 'L3', 9, 10, 'MAWHIBA_VERBAL', 'logical_text_inference', 'ar',
  'من العبارة: «إذا لم يُمطر اليوم فستُقام المباراة في الملعب المفتوح»، ما الذي نستنتجه إذا لم تُمطر اليوم؟',
  NULL,
  '{"type":"svg_scene","sceneId":"l3_vrb_infer_01","svgPath":"video-pipeline/scenes/l3_vrb_infer_01.svg"}'::jsonb,
  '{"A":"تُقام المباراة في الملعب المفتوح","B":"تُلغى المباراة","C":"تُنقل المباراة لملعب مغلق","D":"لا يمكن الاستنتاج"}'::jsonb,
  'A',
  'عند تحقق الشرط (لم يُمطر اليوم) تتحقق النتيجة المرتبطة به مباشرةً.',
  '{"A":"أحسنت! طبّقت العلاقة الشرطية بدقة.","B":"الإلغاء غير مذكور في العبارة.","C":"العبارة تؤكد إقامتها في الملعب المفتوح.","D":"الشرط متحقق فالنتيجة مؤكدة."}'::jsonb,
  '{"labType":"text_inference","childPrompt":"تحقق من الشرط لتصل إلى النتيجة."}'::jsonb,
  'L3-batch-01', true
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
