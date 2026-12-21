BEGIN;

WITH ref_skill AS (
  SELECT id, section_id FROM public.skills ORDER BY id LIMIT 1
),
ref_section AS (
  SELECT id, exam_id FROM public.sections WHERE id = (SELECT section_id FROM ref_skill) LIMIT 1
),
ref_exam AS (
  SELECT COALESCE(
    (SELECT id FROM public.exams WHERE lower(slug) LIKE '%tahsili%' LIMIT 1),
    (SELECT exam_id FROM ref_section),
    (SELECT id FROM public.exams ORDER BY id LIMIT 1)
  ) AS id
),
payload (
  subject, grade_level, concept_id, cognitive_mode, question_type, difficulty_level,
  target_time_sec, stem_ar, option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_map, diagram_svg, batch_id, is_active, content_hash
) AS (
  VALUES
  ('math', 10, 'math_10_02', 'apply', 'mcq', 3, 75, 'في الشكل المجاور، إذا كان ميل المستقيم L1 يساوي 3، فما ميل المستقيم L2 العمودي عليه؟', '-3', '-1/3', '1/3', '3', 'B', 'بما أن L2 عمودي على L1، فإن m2 = -1 / m1 = -1 / 3.', '{"0":"عكس الإشارة فقط دون قلب الكسر","2":"قلب الكسر فقط دون عكس الإشارة","3":"أخذ نفس الميل (ينطبق على التوازي لا التعامد)"}'::jsonb, '<svg viewBox="0 0 200 120" xmlns="http://www.w3.org/2000/svg"><line x1="20" y1="100" x2="120" y2="20" stroke="#10b981" stroke-width="2.5"/><line x1="60" y1="10" x2="170" y2="95" stroke="#f59e0b" stroke-width="2.5"/><text x="125" y="25" fill="#e2e8f0" font-size="12">L1</text><text x="172" y="98" fill="#e2e8f0" font-size="12">L2</text></svg>', 'pilot_seed_v1', true, 'pilot_seed_v1_01_math_10_02'),
  ('math', 11, 'math_11_09', 'recall', 'mcq', 3, 60, 'في متتابعة هندسية حدها الأول a1 = 4 وأساسها r = 0.5، ما قيمة الحد الرابع a4؟', '0.5', '1', '2', '0.25', 'A', 'a4 = 4 * (0.5)^3 = 4 * 0.125 = 0.5.', '{"1":"حساب a3 بدلاً من a4","2":"حساب a2 بدلاً من a4","3":"قسمة 0.5 على 2 بالخطأ"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_02_math_11_09'),
  ('math', 12, 'math_12_16', 'apply', 'mcq', 3, 60, 'إذا كانت f(x) = 3x^2 - 4x + 7، فما قيمة المشتقة f''(2)؟', '4', '8', '12', '16', 'B', 'f''(x) = 6x - 4، وبالتعويض عند x = 2 نحصل على f''(2) = 12 - 4 = 8.', '{"0":"نسيان ضرب المعامل 3 في الأس 2","2":"نسيان طرح 4 بعد التعويض","3":"جمع 4 بدلاً من طرحها"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_03_math_12_16'),
  ('physics', 10, 'phys_10_04', 'apply', 'mcq', 3, 60, 'أثرت قوة محصلة مقدارها 24 N على جسم كتلته 6 kg، فما تسارعه بوحدة m/s^2؟', '4', '18', '30', '144', 'A', 'a = 24 / 6 = 4 m/s^2.', '{"1":"طرح الكتلة من القوة بدلاً من القسمة","2":"جمع القوة والكتلة","3":"ضرب F * m بدلاً من القسمة"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_04_phys_10_04'),
  ('physics', 11, 'phys_11_03', 'trap', 'mcq', 4, 60, 'جسم كتلته 5 kg يتحرك بسرعة ثابتة مقدارها 10 m/s. ما مقدار القوة المحصلة المؤثرة عليه؟', '0 N', '50 N', '2 N', '15 N', 'A', 'ثبات السرعة يعني انعدام التسارع، ومنه F = m * a = 5 * 0 = 0 N.', '{"1":"فخ تعويض السرعة مكان التسارع (m * v)","2":"قسمة الكتلة على السرعة","3":"جمع الكتلة والسرعة"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_05_phys_11_03'),
  ('physics', 12, 'phys_12_08', 'apply', 'mcq', 3, 75, 'في الدائرة الكهربائية الموضحة في الرسم البياني، إذا كان الجهد V = 12 V والمقاومة R = 3 ohm، فما شدة التيار I؟', '4 A', '36 A', '0.25 A', '9 A', 'A', 'I = 12 / 3 = 4 A.', '{"1":"ضرب V * R بدلاً من القسمة","2":"عكس النسبة (R / V)","3":"طرح R من V"}'::jsonb, '<svg viewBox="0 0 220 90" xmlns="http://www.w3.org/2000/svg"><rect x="20" y="20" width="180" height="50" fill="none" stroke="#10b981" stroke-width="2"/><rect x="85" y="12" width="50" height="16" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/><text x="96" y="24" fill="#f59e0b" font-size="10">R = 3</text><text x="16" y="50" fill="#e2e8f0" font-size="10">V</text></svg>', 'pilot_seed_v1', true, 'pilot_seed_v1_06_phys_12_08'),
  ('chemistry', 10, 'chem_10_04', 'apply', 'mcq', 3, 60, 'احسب عدد المولات في 36 g من الماء H2O علماً أن الكتلة المولية له 18 g/mol.', '2 mol', '0.5 mol', '54 mol', '648 mol', 'A', 'n = 36 / 18 = 2 mol.', '{"1":"عكس القسمة (M / m)","2":"جمع الكتلة مع الكتلة المولية","3":"ضرب الكتلة في الكتلة المولية"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_07_chem_10_04'),
  ('chemistry', 11, 'chem_11_01', 'recall', 'mcq', 3, 60, 'ما التوزيع الإلكتروني الصحيح لذرة عنصر عددها الذري Z = 8 (الأكسجين)؟', '1s^2 2s^2 2p^4', '1s^2 2s^2 2p^6', '1s^2 2s^4 2p^2', '1s^2 2p^6', 'A', '2 + 2 + 4 = 8 إلكترونات وفق مبدأ أوفباو.', '{"1":"مجموع 10 إلكترونات (يمثل أيون O^2- أو Ne)","2":"مخالفة قاعدة ملء 2s قبل 2p","3":"إغفال المستوى الفرعي 2s"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_08_chem_11_01'),
  ('chemistry', 12, 'chem_12_07', 'compare', 'comparison', 3, 60, 'أي المحاليل التالية يُعد الأعلى حمضية عند درجة 25 C؟', 'pH = 2', 'pH = 5', 'pH = 7', 'pH = 11', 'A', 'pH = 2 يمثل تركيز أيونات H+ الأعلى مقارنة بـ 5 و7 و11.', '{"1":"حمضي لكن أقل تركيزاً لأيونات H+ من pH = 2","2":"محلول متعادل","3":"محلول قاعدي"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_09_chem_12_07'),
  ('biology', 10, 'bio_10_02', 'compare', 'comparison', 3, 60, 'ما الخاصية التي تميّز البكتيريا عن الفيروسات من حيث التركيب الخلوي؟', 'تمتلك غشاءً بلازمياً وريبوسومات', 'تتكاثر فقط داخل عائل حي', 'تفتقر إلى المادة الوراثية تماماً', 'لا تتأثر بالمضادات الحيوية مطلقاً', 'A', 'البكتيريا بدائية النوى ذات بنية خلوية مستقلة، بينما الفيروسات تفتقر للعضيات الخلوية.', '{"1":"صفة تميّز الفيروسات (تطفل إجباري)","2":"كلاهما يمتلك مادة وراثية (DNA أو RNA)","3":"البكتيريا تتأثر بالمضادات الحيوية بينما الفيروسات لا تتأثر"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_10_bio_10_02'),
  ('biology', 11, 'bio_11_06', 'recall', 'mcq', 3, 60, 'أي حجرات القلب تضخ الدم المؤكسج إلى جميع أنحاء الجسم عبر الشريان الأبهر؟', 'البطين الأيسر', 'الأذين الأيمن', 'البطين الأيمن', 'الأذين الأيسر', 'A', 'يستقبل البطين الأيسر الدم المؤكسج من الأذين الأيسر ويدفعه في الدورة الجهازية.', '{"1":"يستقبل الدم غير المؤكسج من الجسم","2":"يضخ الدم غير المؤكسج إلى الرئتين","3":"يستقبل الدم المؤكسج من الرئتين ولا يضخه للأبهر"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_11_bio_11_06'),
  ('biology', 12, 'bio_12_05', 'recall', 'mcq', 3, 60, 'أين تحدث التفاعلات الضوئية في البناء الضوئي داخل البلاستيدة الخضراء؟', 'أغشية الثايلاكويد', 'اللحمة (الستروما)', 'الغشاء الخارجي فقط', 'السيتوبلازم', 'A', 'تحتوي أغشية الثايلاكويد على الكلوروفيل والأنظمة الضوئية لإنتاج ATP و NADPH.', '{"1":"موقع حلقة كالفن (التفاعلات اللاضوئية)","2":"لا يحتوي على أنظمة البناء الضوئي","3":"البناء الضوئي يحدث داخل البلاستيدة لا السيتوبلازم"}'::jsonb, NULL, 'pilot_seed_v1', true, 'pilot_seed_v1_12_bio_12_05')
)
INSERT INTO public.questions (
  exam_id, section_id, skill_id, subject, grade_level, concept_id, cognitive_mode,
  question_type, difficulty_level, target_time_sec, stem_ar,
  option_a, option_b, option_c, option_d, correct_option,
  explanation_ar, distractor_map, diagram_svg, batch_id, is_active, content_hash
)
SELECT
  ref_exam.id,
  ref_skill.section_id,
  ref_skill.id,
  p.subject,
  p.grade_level,
  p.concept_id,
  p.cognitive_mode,
  p.question_type,
  p.difficulty_level,
  p.target_time_sec,
  p.stem_ar,
  p.option_a,
  p.option_b,
  p.option_c,
  p.option_d,
  p.correct_option,
  p.explanation_ar,
  p.distractor_map,
  p.diagram_svg,
  p.batch_id,
  p.is_active,
  p.content_hash
FROM payload p
CROSS JOIN ref_exam
CROSS JOIN ref_skill
WHERE NOT EXISTS (
  SELECT 1
  FROM public.questions q
  WHERE q.section_id = ref_skill.section_id
    AND q.content_hash = p.content_hash
)
RETURNING id, batch_id, subject, concept_id;

COMMIT;

