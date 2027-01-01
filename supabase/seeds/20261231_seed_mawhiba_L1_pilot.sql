-- ============================================================================
-- Mawhiba L1 Pilot Seed (4 audio-free, official-style CBT questions, 1 per domain)
-- Idempotent: ON CONFLICT (id) DO UPDATE (matches public.mawhiba_questions PK)
-- ============================================================================

INSERT INTO public.mawhiba_questions (
  id, exam_track, level_id, grade_min, grade_max, domain, sub_skill, language,
  stem, read_aloud_text, visual_spec, options, correct_option,
  discovery_explanation, gentle_feedback_by_option, interactive_lab, batch_id, is_published
) VALUES
(
  'MWB-L1-FLX-0001', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_FLEX', 'coding_symbol_substitution', 'ar',
  'في النمط الموضح، إذا كان المثلث يساوي 2 والدائرة تساوي 5، فما قيمة مثلثين معاً؟',
  NULL,
  '{"type":"svg_scene","sceneId":"flex_rule_switch_l1","svgPath":"video-pipeline/scenes/flex_rule_switch_l1.svg"}'::jsonb,
  '{"A":"4","B":"7","C":"10","D":"2"}'::jsonb,
  'A',
  'استبدلنا كل مثلث بالعدد 2 حسب القاعدة المعطاة، فصار 2 + 2 = 4.',
  '{"A":"رائع! استبدلت المثلث بقيمته بدقة.","B":"قريب جداً! 7 هي قيمة مثلث واحد مع دائرة واحدة، أما هنا فلدينا مثلثان فقط.","C":"محاولة طيبة! 10 هي قيمة دائرتين معاً، راجع قيمة المثلث في أعلى الشكل.","D":"فكرة أولية جيدة! العدد 2 يمثل مثلثاً واحداً فقط، اجمعه مع نفسه للمثلثين."}'::jsonb,
  '{"labType":"symbol_substitution","childPrompt":"بدّل كل رمز بقيمته ثم اجمع الناتج."}'::jsonb,
  'L1-pilot-01', true
),
(
  'MWB-L1-MTH-0001', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_MATH_SPATIAL', 'spatial_2d_3d', 'ar',
  'يتجه السهم للأعلى ثم لليمين ثم للأسفل. إلى أي اتجاه سيتجه السهم الرابع في هذا النمط؟',
  NULL,
  '{"type":"svg_scene","sceneId":"math_spatial_pattern_l1","svgPath":"video-pipeline/scenes/math_spatial_pattern_l1.svg"}'::jsonb,
  '{"A":"لليسار","B":"للأعلى","C":"لليمين","D":"للأسفل"}'::jsonb,
  'A',
  'في كل خطوة يدور السهم ربع دورة (90°) مع عقارب الساعة: أعلى ← يمين ← أسفل ← يسار.',
  '{"A":"أحسنت! تتبّعت اتجاه الدوران خطوة بخطوة.","B":"الأعلى هو موضع الخطوة الخامسة بعد أن يكمل السهم دورة كاملة.","C":"اليمين كان في الخطوة الثانية، لاحظ أن السهم يستمر بالدوران باتجاه عقارب الساعة.","D":"الأسفل هو المربع الثالث الحالي، ما الاتجاه الذي يليه عند متابعة الدوران؟"}'::jsonb,
  '{"labType":"shape_rotation","childPrompt":"أدر السهم ربع دورة إضافية لمعرفة الاتجاه الرابع."}'::jsonb,
  'L1-pilot-01', true
),
(
  'MWB-L1-SCI-0001', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_SCI', 'gears_and_belts', 'ar',
  'إذا دار الترس الأول (على اليمين) مع اتجاه عقارب الساعة، ففي أي اتجاه سيدور الترس الثالث المتصل به عبر الترس الأوسط؟',
  NULL,
  '{"type":"svg_scene","sceneId":"gears_three_inline","svgPath":"video-pipeline/scenes/gears_three_inline.svg"}'::jsonb,
  '{"A":"مع اتجاه عقارب الساعة","B":"عكس اتجاه عقارب الساعة","C":"يتوقف ولا يتحرك","D":"يدور في الاتجاهين بالتناوب"}'::jsonb,
  'A',
  'كل ترسين متلامسين يدوران في اتجاهين متعاكسين؛ فالترس الأول يدور مع العقارب، فيدفع الثاني عكس العقارب، ثم يدفع الثاني الترس الثالث ليعود مع العقارب.',
  '{"A":"رائع! اكتشفت كيف يعود الاتجاه مع عقارب الساعة عند الترس الثالث.","B":"قريب جداً! الترس الأوسط فعلاً يدور عكس عقارب الساعة، لكن لاحظ ماذا يحدث عندما يدفع الترس الثالث.","C":"لنجرّبها معاً: أسنان التروس متشابكة، لذا بمجرد دوران الترس الأول تنتقل الحركة مباشرة للثاني ثم الثالث.","D":"ملاحظة ذكية، لكن الترس الأول يدور في اتجاه واحد ثابت، لذلك يحافظ كل ترس على اتجاه واحد مستمر."}'::jsonb,
  '{"labType":"mechanical_gears","childPrompt":"اضغط زر التدوير وراقب كيف ينعكس الاتجاه عند كل ترس جديد!"}'::jsonb,
  'L1-pilot-01', true
),
(
  'MWB-L1-VRB-0001', 'MAWHIBA', 'L1', 3, 5, 'MAWHIBA_VERBAL', 'verbal_analogy', 'ar',
  'أكمل العلاقة اللفظية التالية: نحلة : عسل ، مثل بقرة : ... ؟',
  NULL,
  '{"type":"svg_scene","sceneId":"verbal_analogy_l1","svgPath":"video-pipeline/scenes/verbal_analogy_l1.svg"}'::jsonb,
  '{"A":"حليب","B":"مزرعة","C":"عشب","D":"قرن"}'::jsonb,
  'A',
  'العلاقة بين النحلة والعسل هي (كائن حي وما ينتجه)، ولذلك تنتج البقرة الحليب.',
  '{"A":"ممتاز! طابقت علاقة المنتج بين الزوجين بدقة.","B":"المزرعة هي مكان العيش وليست ما تنتجه البقرة.","C":"العشب هو غذاء البقرة، وليس المنتج الذي نحصل عليه منها كما نحصل على العسل من النحلة.","D":"القرن جزء من جسم البقرة وليس منتجاً لها."}'::jsonb,
  '{"labType":"verbal_bridge","childPrompt":"حدّد العلاقة في الزوج الأول ثم طبّقها على الزوج الثاني."}'::jsonb,
  'L1-pilot-01', true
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
  is_published = EXCLUDED.is_published;
