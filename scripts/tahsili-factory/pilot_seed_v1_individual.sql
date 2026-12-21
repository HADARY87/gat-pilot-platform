-- Row 1
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'math', 10::smallint, 'math_10_02', 'mcq', 3::smallint, 75, 'في الشكل المجاور، إذا كان ميل المستقيم L1 يساوي 3، فما ميل المستقيم L2 العمودي عليه؟', '-3', '-1/3', '1/3', '3', 'B', 'بما أن L2 عمودي على L1، فإن m2 = -1 / m1 = -1 / 3.', '{"A":"عكس الإشارة فقط دون قلب الكسر","C":"قلب الكسر فقط دون عكس الإشارة","D":"أخذ نفس الميل (ينطبق على التوازي لا التعامد)"}'::jsonb, '<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="100" x2="120" y2="20" stroke="#10b981" stroke-width="2.5"/><line x1="60" y1="10" x2="170" y2="95" stroke="#f59e0b" stroke-width="2.5"/><text x="125" y="25" fill="#e2e8f0" font-size="12">L1</text><text x="172" y="98" fill="#e2e8f0" font-size="12">L2</text></svg>', 'pilot_seed_v1', true, 'pilot_seed_v1_01_math_10_02')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 2
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'math', 11::smallint, 'math_11_09', 'mcq', 3::smallint, 75, 'في متتابعة هندسية حدها الأول a1 = 4 وأساسها r = 0.5، ما قيمة الحد الرابع a4؟', '0.5', '1', '2', '0.25', 'A', 'a4 = 4 * (0.5)^3 = 4 * 0.125 = 0.5.', '{"B":"حساب a3 بدلاً من a4","C":"حساب a2 بدلاً من a4","D":"قسمة 0.5 على 2 بالخطأ"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_02_math_11_09')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 3
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'math', 12::smallint, 'math_12_16', 'mcq', 3::smallint, 75, 'إذا كانت f(x) = 3x^2 - 4x + 7، فما قيمة المشتقة f''(2)؟', '4', '8', '12', '16', 'B', 'f''(x) = 6x - 4، وبالتعويض عند x = 2 نحصل على f''(2) = 12 - 4 = 8.', '{"A":"نسيان ضرب المعامل 3 في الأس 2","C":"نسيان طرح 4 بعد التعويض","D":"جمع 4 بدلاً من طرحها"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_03_math_12_16')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 4
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'physics', 10::smallint, 'phys_10_04', 'mcq', 3::smallint, 75, 'أثرت قوة محصلة مقدارها 24 N على جسم كتلته 6 kg، فما تسارعه بوحدة m/s^2؟', '4', '18', '30', '144', 'A', 'a = 24 / 6 = 4 m/s^2.', '{"B":"طرح الكتلة من القوة بدلاً من القسمة","C":"جمع القوة والكتلة","D":"ضرب F * m بدلاً من القسمة"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_04_phys_10_04')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 5
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'physics', 11::smallint, 'phys_11_03', 'mcq', 3::smallint, 75, 'جسم كتلته 5 kg يتحرك بسرعة ثابتة مقدارها 10 m/s. ما مقدار القوة المحصلة المؤثرة عليه؟', '0 N', '50 N', '2 N', '15 N', 'A', 'ثبات السرعة يعني انعدام التسارع، ومنه F = m * a = 5 * 0 = 0 N.', '{"B":"فخ تعويض السرعة مكان التسارع (m * v)","C":"قسمة الكتلة على السرعة","D":"جمع الكتلة والسرعة"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_05_phys_11_03')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 6
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'physics', 12::smallint, 'phys_12_08', 'mcq', 3::smallint, 75, 'في الدائرة الكهربائية الموضحة في الرسم البياني، إذا كان الجهد V = 12 V والمقاومة R = 3 ohm، فما شدة التيار I؟', '4 A', '36 A', '0.25 A', '9 A', 'A', 'I = 12 / 3 = 4 A.', '{"B":"ضرب V * R بدلاً من القسمة","C":"عكس النسبة (R / V)","D":"طرح R من V"}'::jsonb, '<svg viewBox="0 0 220 90" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="20" width="180" height="50" fill="none" stroke="#10b981" stroke-width="2"/><rect x="85" y="12" width="50" height="16" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/><text x="96" y="24" fill="#f59e0b" font-size="10">R = 3</text><text x="16" y="50" fill="#e2e8f0" font-size="10">V</text></svg>', 'pilot_seed_v1', true, 'pilot_seed_v1_06_phys_12_08')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 7
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'chemistry', 10::smallint, 'chem_10_04', 'mcq', 3::smallint, 75, 'احسب عدد المولات في 36 g من الماء H2O علماً أن الكتلة المولية له 18 g/mol.', '2 mol', '0.5 mol', '54 mol', '648 mol', 'A', 'n = 36 / 18 = 2 mol.', '{"B":"عكس القسمة (M / m)","C":"جمع الكتلة مع الكتلة المولية","D":"ضرب الكتلة في الكتلة المولية"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_07_chem_10_04')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 8
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'chemistry', 11::smallint, 'chem_11_01', 'mcq', 3::smallint, 75, 'ما التوزيع الإلكتروني الصحيح لذرة عنصر عددها الذري Z = 8 (الأكسجين)؟', '1s^2 2s^2 2p^4', '1s^2 2s^2 2p^6', '1s^2 2s^4 2p^2', '1s^2 2p^6', 'A', '2 + 2 + 4 = 8 إلكترونات وفق مبدأ أوفباو.', '{"B":"مجموع 10 إلكترونات (يمثل أيون O^2- أو Ne)","C":"مخالفة قاعدة ملء 2s قبل 2p","D":"إغفال المستوى الفرعي 2s"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_08_chem_11_01')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 9
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'chemistry', 12::smallint, 'chem_12_07', 'mcq', 3::smallint, 75, 'أي المحاليل التالية يُعد الأعلى حمضية عند درجة 25 C؟', 'pH = 2', 'pH = 5', 'pH = 7', 'pH = 11', 'A', 'pH = 2 يمثل تركيز أيونات H+ الأعلى مقارنة بـ 5 و7 و11.', '{"B":"حمضي لكن أقل تركيزاً لأيونات H+ من pH = 2","C":"محلول متعادل","D":"محلول قاعدي"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_09_chem_12_07')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 10
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'biology', 10::smallint, 'bio_10_02', 'mcq', 3::smallint, 75, 'ما الخاصية التي تميّز البكتيريا عن الفيروسات من حيث التركيب الخلوي؟', 'تمتلك غشاءً بلازمياً وريبوسومات', 'تتكاثر فقط داخل عائل حي', 'تفتقر إلى المادة الوراثية تماماً', 'لا تتأثر بالمضادات الحيوية مطلقاً', 'A', 'البكتيريا بدائية النوى ذات بنية خلوية مستقلة، بينما الفيروسات تفتقر للعضيات الخلوية.', '{"B":"صفة تميّز الفيروسات (تطفل إجباري)","C":"كلاهما يمتلك مادة وراثية (DNA أو RNA)","D":"البكتيريا تتأثر بالمضادات الحيوية بينما الفيروسات لا تتأثر"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_10_bio_10_02')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 11
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'biology', 11::smallint, 'bio_11_06', 'mcq', 3::smallint, 75, 'أي حجرات القلب تضخ الدم المؤكسج إلى جميع أنحاء الجسم عبر الشريان الأبهر؟', 'البطين الأيسر', 'الأذين الأيمن', 'البطين الأيمن', 'الأذين الأيسر', 'A', 'يستقبل البطين الأيسر الدم المؤكسج من الأذين الأيسر ويدفعه في الدورة الجهازية.', '{"B":"يستقبل الدم غير المؤكسج من الجسم","C":"يضخ الدم غير المؤكسج إلى الرئتين","D":"يستقبل الدم المؤكسج من الرئتين ولا يضخه للأبهر"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_11_bio_11_06')
RETURNING id, batch_id, subject, concept_id, correct_option;

-- Row 12
INSERT INTO public.questions (exam_id, section_id, skill_id, subject, grade_level, concept_id,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_explanations, diagram_svg, batch_id, is_active, content_hash)
VALUES
  ('f27e248b-0c70-478b-8787-e4aa28e0632d'::uuid, '718c8cd6-2b41-4252-a713-eb19dd4f8c76'::uuid, '03742fc5-6a40-4bea-ad2e-c136d7537aa1'::uuid, 'biology', 12::smallint, 'bio_12_05', 'mcq', 3::smallint, 75, 'أين تحدث التفاعلات الضوئية في البناء الضوئي داخل البلاستيدة الخضراء؟', 'أغشية الثايلاكويد', 'اللحمة (الستروما)', 'الغشاء الخارجي فقط', 'السيتوبلازم', 'A', 'تحتوي أغشية الثايلاكويد على الكلوروفيل والأنظمة الضوئية لإنتاج ATP و NADPH.', '{"B":"موقع حلقة كالفن (التفاعلات اللاضوئية)","C":"لا يحتوي على أنظمة البناء الضوئي","D":"البناء الضوئي يحدث داخل البلاستيدة لا السيتوبلازم"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_12_bio_12_05')
RETURNING id, batch_id, subject, concept_id, correct_option;