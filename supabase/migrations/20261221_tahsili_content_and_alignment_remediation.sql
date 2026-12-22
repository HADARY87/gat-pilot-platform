-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Surgical Tahsili Content & Skill-to-Question Alignment Remediation
-- Target Track ONLY: tahsili (exam_id = '9b62f663-4008-4e14-966a-08245201e714')
--
-- Non-Negotiable Guardrails:
--   * Zero changes to GAT or STEP tracks.
--   * Strictly excludes protected question IDs:
--       - 0184f84a-b58b-401e-909c-dfa92219b899
--       - 01a17901-c4d9-40d0-a170-78935cddbff8
--   * Keeps public.skills.id and public.skills.slug 100% immutable.
--   * Idempotent & transaction-safe.
--   * Ambiguous questions are flagged `needs_review = TRUE` (no cosmetic moves).
-- ============================================================================

BEGIN;

-- ============================================================================
-- 0. Schema Preparation (Idempotent Columns & Staging Audit Table with Admin RLS)
-- ============================================================================

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS review_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_questions_tahsili_needs_review
  ON public.questions (exam_id, needs_review)
  WHERE exam_id = '9b62f663-4008-4e14-966a-08245201e714' AND needs_review = TRUE;

CREATE TABLE IF NOT EXISTS public.tahsili_alignment_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  run_batch TEXT NOT NULL DEFAULT 'tahsili_remediation_20261221',
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  old_section_id UUID,
  new_section_id UUID,
  old_skill_id UUID,
  new_skill_id UUID,
  old_concept_id TEXT,
  new_concept_id TEXT,
  old_subject TEXT,
  new_subject TEXT,
  match_score INTEGER NOT NULL DEFAULT 0,
  topic_hits INTEGER NOT NULL DEFAULT 0,
  match_method TEXT NOT NULL,
  matched_keywords TEXT[] NOT NULL DEFAULT '{}',
  action_taken TEXT NOT NULL CHECK (action_taken IN ('remapped', 'kept', 'flagged_needs_review')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (run_batch, question_id)
);

CREATE INDEX IF NOT EXISTS idx_tahsili_alignment_log_action
  ON public.tahsili_alignment_log (run_batch, action_taken);

CREATE INDEX IF NOT EXISTS idx_tahsili_alignment_log_question
  ON public.tahsili_alignment_log (question_id);

ALTER TABLE public.tahsili_alignment_log ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename  = 'tahsili_alignment_log'
      AND policyname = 'Admins manage tahsili alignment log'
  ) THEN
    CREATE POLICY "Admins manage tahsili alignment log"
      ON public.tahsili_alignment_log
      FOR ALL
      TO authenticated
      USING (public.is_admin((SELECT auth.uid())))
      WITH CHECK (public.is_admin((SELECT auth.uid())));
  END IF;
END $$;

REVOKE ALL ON TABLE public.tahsili_alignment_log FROM anon;

-- ============================================================================
-- 1. Canonical Curriculum Skill Titles (All 130 Tahsili Skills — Zero Generic Labels)
--    Keeps `id` and `slug` immutable; mirrors clean titles into `public.tahsili_concepts`.
-- ============================================================================

WITH canonical_catalog (slug, subject, grade_level, title_ar, axis_ar, axis_order, sort_order) AS (
  VALUES
    -- Mathematics (36 skills: Grade 10 = 7, Grade 11 = 11, Grade 12 = 18)
    ('math_10_01', 'math', 10, 'التبرير والبرهان والمنطق الرياضي', 'الرياضيات', 1, 1),
    ('math_10_02', 'math', 10, 'التوازي والتعامد والميل', 'الرياضيات', 1, 2),
    ('math_10_03', 'math', 10, 'المثلثات المتطابقة والزوايا', 'الرياضيات', 1, 3),
    ('math_10_04', 'math', 10, 'العلاقات في المثلث والمنصفات', 'الرياضيات', 1, 4),
    ('math_10_05', 'math', 10, 'الأشكال الرباعية والمضلعات', 'الرياضيات', 1, 5),
    ('math_10_06', 'math', 10, 'التشابه والتحويلات الهندسية', 'الرياضيات', 1, 6),
    ('math_10_07', 'math', 10, 'الدائرة والأقواس والمماسات', 'الرياضيات', 1, 7),
    ('math_11_01', 'math', 11, 'الدوال والمتباينات والبرمجة الخطية', 'الرياضيات', 1, 8),
    ('math_11_02', 'math', 11, 'المصفوفات والعمليات عليها', 'الرياضيات', 1, 9),
    ('math_11_03', 'math', 11, 'المحددات وقاعدة كرامر والنظير الضربي', 'الرياضيات', 1, 10),
    ('math_11_04', 'math', 11, 'الأعداد المركبة والعمليات عليها', 'الرياضيات', 1, 11),
    ('math_11_05', 'math', 11, 'كثيرات الحدود والقسمة التركيبية', 'الرياضيات', 1, 12),
    ('math_11_06', 'math', 11, 'الجذور والأصفار ونظرية الباقي', 'الرياضيات', 1, 13),
    ('math_11_07', 'math', 11, 'تركيب الدوال والدالة العكسية والجذرية', 'الرياضيات', 1, 14),
    ('math_11_08', 'math', 11, 'العلاقات والدوال النسبية والتغير', 'الرياضيات', 1, 15),
    ('math_11_09', 'math', 11, 'المتتابعات والمتسلسلات الحسابية والهندسية', 'الرياضيات', 1, 16),
    ('math_11_10', 'math', 11, 'الاحتمالات والتباديل والتوافيق', 'الرياضيات', 1, 17),
    ('math_11_11', 'math', 11, 'حساب المثلثات وقانونا الجيوب وجيب التمام', 'الرياضيات', 1, 18),
    ('math_12_01', 'math', 12, 'تحليل الدوال والاتصال وسلوك الطرفين', 'الرياضيات', 1, 19),
    ('math_12_02', 'math', 12, 'القيم القصوى ومتوسط معدل التغير', 'الرياضيات', 1, 20),
    ('math_12_03', 'math', 12, 'الدوال الرئيسية والتحويلات الهندسية للمنحنيات', 'الرياضيات', 1, 21),
    ('math_12_04', 'math', 12, 'الدوال الأسية وحل المعادلات الأسية', 'الرياضيات', 1, 22),
    ('math_12_05', 'math', 12, 'الدوال اللوغاريتمية وخصائصها', 'الرياضيات', 1, 23),
    ('math_12_06', 'math', 12, 'المتطابقات المثلثية الأساسية ومجموع زاويتين', 'الرياضيات', 1, 24),
    ('math_12_07', 'math', 12, 'متطابقات ضعف الزاوية ونصفها وحل المعادلات', 'الرياضيات', 1, 25),
    ('math_12_08', 'math', 12, 'القطع المكافئ وخصائصه', 'الرياضيات', 1, 26),
    ('math_12_09', 'math', 12, 'القطع الناقص والدائرة', 'الرياضيات', 1, 27),
    ('math_12_10', 'math', 12, 'القطع الزائد وتحديد نوع القطع المخروطي', 'الرياضيات', 1, 28),
    ('math_12_11', 'math', 12, 'المتجهات في المستوى والضرب الداخلي', 'الرياضيات', 1, 29),
    ('math_12_12', 'math', 12, 'المتجهات في الفضاء والضرب الاتجاهي', 'الرياضيات', 1, 30),
    ('math_12_13', 'math', 12, 'الإحداثيات القطبية والصورة القطبية للأعداد المركبة', 'الرياضيات', 1, 31),
    ('math_12_14', 'math', 12, 'التوزيع الطبيعي وذات الحدين والإحصاء', 'الرياضيات', 1, 32),
    ('math_12_15', 'math', 12, 'تقدير النهايات بيانياً وجبرياً', 'الرياضيات', 1, 33),
    ('math_12_16', 'math', 12, 'المشتقة وقواعد الاشتقاق والسرعة اللحظية', 'الرياضيات', 1, 34),
    ('math_12_17', 'math', 12, 'تطبيقات الاشتقاق والقيم العظمى والصغرى', 'الرياضيات', 1, 35),
    ('math_12_18', 'math', 12, 'التكامل غير المحدد والمحدد والمساحة تحت المنحنى', 'الرياضيات', 1, 36),

    -- Physics (32 skills: Grade 10 = 6, Grade 11 = 10, Grade 12 = 16)
    ('phys_10_01', 'physics', 10, 'القياس والوحدات والكميات القياسية والمتجهة', 'الفيزياء', 2, 37),
    ('phys_10_02', 'physics', 10, 'الحركة في خط مستقيم ومنحنيات الموقع والسرعة', 'الفيزياء', 2, 38),
    ('phys_10_03', 'physics', 10, 'التسارع ومعادلات الحركة والسقوط الحر', 'الفيزياء', 2, 39),
    ('phys_10_04', 'physics', 10, 'قوانين نيوتن للحركة والوزن', 'الفيزياء', 2, 40),
    ('phys_10_05', 'physics', 10, 'الاحتكاك والحركة على سطح مائل', 'الفيزياء', 2, 41),
    ('phys_10_06', 'physics', 10, 'المقذوفات والحركة الدائرية المنتظمة', 'الفيزياء', 2, 42),
    ('phys_11_01', 'physics', 11, 'قانون الجذب الكوني وحركة الكواكب', 'الفيزياء', 2, 43),
    ('phys_11_02', 'physics', 11, 'الحركة الدورانية والعزم والاتزان', 'الفيزياء', 2, 44),
    ('phys_11_03', 'physics', 11, 'الزخم والدفع وحفظ الزخم', 'الفيزياء', 2, 45),
    ('phys_11_04', 'physics', 11, 'الشغل والقدرة والآلات البسيطة', 'الفيزياء', 2, 46),
    ('phys_11_05', 'physics', 11, 'الطاقة الحركية والوضع وحفظ الطاقة', 'الفيزياء', 2, 47),
    ('phys_11_06', 'physics', 11, 'الحرارة والديناميكا الحرارية والتمدد', 'الفيزياء', 2, 48),
    ('phys_11_07', 'physics', 11, 'حالات المادة والضغط ومبدأ باسكال وأرخميدس', 'الفيزياء', 2, 49),
    ('phys_11_08', 'physics', 11, 'الاهتزازات والبندول وقانون هوك', 'الفيزياء', 2, 50),
    ('phys_11_09', 'physics', 11, 'خصائص الموجات وتداخلها', 'الفيزياء', 2, 51),
    ('phys_11_10', 'physics', 11, 'الصوت وتأثير دوبلر والرنين في الأعمدة الهوائية', 'الفيزياء', 2, 52),
    ('phys_12_01', 'physics', 12, 'أساسيات الضوء والاستقطاب وتأثير دوبلر للضوء', 'الفيزياء', 2, 53),
    ('phys_12_02', 'physics', 12, 'الانعكاس والمرايا المستوية والكروية', 'الفيزياء', 2, 54),
    ('phys_12_03', 'physics', 12, 'الانكسار وقانون سنل والانعكاس الكلي الداخلي', 'الفيزياء', 2, 55),
    ('phys_12_04', 'physics', 12, 'العدسات المحدبة والمقعرة وعيوب الإبصار', 'الفيزياء', 2, 56),
    ('phys_12_05', 'physics', 12, 'التداخل والحيود وتجربة شقي يونج', 'الفيزياء', 2, 57),
    ('phys_12_06', 'physics', 12, 'الكهرباء الساكنة وقانون كولوم', 'الفيزياء', 2, 58),
    ('phys_12_07', 'physics', 12, 'المجال الكهربائي والجهد والمكثفات', 'الفيزياء', 2, 59),
    ('phys_12_08', 'physics', 12, 'التيار الكهربائي وقانون أوم والقدرة الكهربائية', 'الفيزياء', 2, 60),
    ('phys_12_09', 'physics', 12, 'دوائر التوالي والتوازي والمركبة', 'الفيزياء', 2, 61),
    ('phys_12_10', 'physics', 12, 'المجالات المغناطيسية والقوة المغناطيسية', 'الفيزياء', 2, 62),
    ('phys_12_11', 'physics', 12, 'الحث الكهرومغناطيسي وقانون لنز والمحولات', 'الفيزياء', 2, 63),
    ('phys_12_12', 'physics', 12, 'الكهرومغناطيسية ومطياف الكتلة والموجات', 'الفيزياء', 2, 64),
    ('phys_12_13', 'physics', 12, 'نظرية الكم والتأثير الكهروضوئي وتأثير كومبتون', 'الفيزياء', 2, 65),
    ('phys_12_14', 'physics', 12, 'الذرة ونموذج بور وطيف الهيدروجين والليزر', 'الفيزياء', 2, 66),
    ('phys_12_15', 'physics', 12, 'إلكترونيات الحالة الصلبة وأشباه الموصلات والدايود', 'الفيزياء', 2, 67),
    ('phys_12_16', 'physics', 12, 'الفيزياء النووية والاضمحلال وعمر النصف', 'الفيزياء', 2, 68),

    -- Chemistry (32 skills: Grade 10 = 6, Grade 11 = 10, Grade 12 = 16)
    ('chem_10_01', 'chemistry', 10, 'المادة وخواصها وتغيراتها والمخاليط', 'الكيمياء', 3, 69),
    ('chem_10_02', 'chemistry', 10, 'تركيب الذرة والنظائر والعدد الذري والكتلي', 'الكيمياء', 3, 70),
    ('chem_10_03', 'chemistry', 10, 'التفاعلات الكيميائية ووزن المعادلات وأنواعها', 'الكيمياء', 3, 71),
    ('chem_10_04', 'chemistry', 10, 'المول وعدد أفوجادرو والكتلة المولية', 'الكيمياء', 3, 72),
    ('chem_10_05', 'chemistry', 10, 'الصيغة الأولية والجزيئية والنسبة المئوية بالكتلة', 'الكيمياء', 3, 73),
    ('chem_10_06', 'chemistry', 10, 'الحسابات الكيميائية والمادة المحددة والمردود المئوي', 'الكيمياء', 3, 74),
    ('chem_11_01', 'chemistry', 11, 'التوزيع الإلكتروني ومبادئ أوفباو وباولي وهوند', 'الكيمياء', 3, 75),
    ('chem_11_02', 'chemistry', 11, 'الجدول الدوري وتدرج خواص العناصر', 'الكيمياء', 3, 76),
    ('chem_11_03', 'chemistry', 11, 'الروابط الأيونية وتسمية المركبات الأيونية', 'الكيمياء', 3, 77),
    ('chem_11_04', 'chemistry', 11, 'الروابط التساهمية وتراكيب لويس والتهجين', 'الكيمياء', 3, 78),
    ('chem_11_05', 'chemistry', 11, 'أشكال الجزيئات والقطبية والقوى بين الجزيئية', 'الكيمياء', 3, 79),
    ('chem_11_06', 'chemistry', 11, 'قوانين الغازات (بويل، شارل، جاي لوساك، العام)', 'الكيمياء', 3, 80),
    ('chem_11_07', 'chemistry', 11, 'قانون الغاز المثالي وقانون دالتون وجراهام', 'الكيمياء', 3, 81),
    ('chem_11_08', 'chemistry', 11, 'المحاليل والتركيز (المولارية والمولالية)', 'الكيمياء', 3, 82),
    ('chem_11_09', 'chemistry', 11, 'الخواص الجامعة للمحاليل والضغط الأسموزي', 'الكيمياء', 3, 83),
    ('chem_11_10', 'chemistry', 11, 'الحرارة الكيميائية والمحتوى الحراري وقانون هس', 'الكيمياء', 3, 84),
    ('chem_12_01', 'chemistry', 12, 'سرعة التفاعل ونظرية التصادم والعوامل المؤثرة', 'الكيمياء', 3, 85),
    ('chem_12_02', 'chemistry', 12, 'قوانين سرعة التفاعل ورتبة التفاعل', 'الكيمياء', 3, 86),
    ('chem_12_03', 'chemistry', 12, 'الاتزان الكيميائي وثابت الاتزان Keq', 'الكيمياء', 3, 87),
    ('chem_12_04', 'chemistry', 12, 'مبدأ لوشاتلييه والعوامل المؤثرة في الاتزان', 'الكيمياء', 3, 88),
    ('chem_12_05', 'chemistry', 12, 'ثابت حاصل الذائبية Ksp والترسيب', 'الكيمياء', 3, 89),
    ('chem_12_06', 'chemistry', 12, 'نظريات الأحماض والقواعد (أرهينيوس، برونستد، لويس)', 'الكيمياء', 3, 90),
    ('chem_12_07', 'chemistry', 12, 'قوة الأحماض والقواعد وحساب pH و pOH', 'الكيمياء', 3, 91),
    ('chem_12_08', 'chemistry', 12, 'التعادل والمعايرة والمحاليل المنظمة', 'الكيمياء', 3, 92),
    ('chem_12_09', 'chemistry', 12, 'الأكسدة والاختزال وأعداد التأكسد', 'الكيمياء', 3, 93),
    ('chem_12_10', 'chemistry', 12, 'الخلايا الجلفانية وجهد الخلية القياسي', 'الكيمياء', 3, 94),
    ('chem_12_11', 'chemistry', 12, 'البطاريات والتحليل الكهربائي والتآكل', 'الكيمياء', 3, 95),
    ('chem_12_12', 'chemistry', 12, 'الهيدروكربونات (الألكانات والألكينات والألكاينات)', 'الكيمياء', 3, 96),
    ('chem_12_13', 'chemistry', 12, 'المتشكلات والهيدروكربونات الأروماتية', 'الكيمياء', 3, 97),
    ('chem_12_14', 'chemistry', 12, 'المجموعات الوظيفية: الهاليدات والكحولات والإيثرات والأمينات', 'الكيمياء', 3, 98),
    ('chem_12_15', 'chemistry', 12, 'مركبات الكربونيل وتفاعلات المركبات العضوية', 'الكيمياء', 3, 99),
    ('chem_12_16', 'chemistry', 12, 'البوليمرات والكيمياء الحيوية (البروتينات والكربوهيدرات والليبيدات)', 'الكيمياء', 3, 100),

    -- Biology (30 skills: Grade 10 = 6, Grade 11 = 9, Grade 12 = 15)
    ('bio_10_01', 'biology', 10, 'مدخل علم الأحياء والتصنيف الحديث والممالك', 'الأحياء', 4, 101),
    ('bio_10_02', 'biology', 10, 'البكتيريا والبدائيات والفيروسات والبريونات', 'الأحياء', 4, 102),
    ('bio_10_03', 'biology', 10, 'الطلائعيات والفطريات وأهميتها البيئية', 'الأحياء', 4, 103),
    ('bio_10_04', 'biology', 10, 'مدخل إلى الحيوانات والإسفنجيات واللاسعات', 'الأحياء', 4, 104),
    ('bio_10_05', 'biology', 10, 'الديدان والرخويات وتنوعها', 'الأحياء', 4, 105),
    ('bio_10_06', 'biology', 10, 'المفصليات وشوكيات الجلد واللافقاريات الحبلية', 'الأحياء', 4, 106),
    ('bio_11_01', 'biology', 11, 'الأسماك والبرمائيات والتكيفات الحيوية', 'الأحياء', 4, 107),
    ('bio_11_02', 'biology', 11, 'الزواحف والطيور وخصائصها', 'الأحياء', 4, 108),
    ('bio_11_03', 'biology', 11, 'الثدييات وتنوعها وتصنيفها', 'الأحياء', 4, 109),
    ('bio_11_04', 'biology', 11, 'الجهاز الهيكلي والعضلي في الإنسان', 'الأحياء', 4, 110),
    ('bio_11_05', 'biology', 11, 'الجهاز العصبي والحواس والعقاقير', 'الأحياء', 4, 111),
    ('bio_11_06', 'biology', 11, 'جهاز الدوران والتنفس والإخراج', 'الأحياء', 4, 112),
    ('bio_11_07', 'biology', 11, 'الجهاز الهضمي والتغذية والغدد الصماء', 'الأحياء', 4, 113),
    ('bio_11_08', 'biology', 11, 'التكاثر والنمو في الإنسان', 'الأحياء', 4, 114),
    ('bio_11_09', 'biology', 11, 'جهاز المناعة والمناعة المتخصصة وغير المتخصصة', 'الأحياء', 4, 115),
    ('bio_12_01', 'biology', 12, 'مقدمة في النباتات والنباتات اللاوعائية والوعائية', 'الأحياء', 4, 116),
    ('bio_12_02', 'biology', 12, 'تركيب النبات والأنسجة والهرمونات النباتية', 'الأحياء', 4, 117),
    ('bio_12_03', 'biology', 12, 'التكاثر في النباتات الزهرية', 'الأحياء', 4, 118),
    ('bio_12_04', 'biology', 12, 'الخلية وعضياتها والغشاء البلازمي والنقل الخلوي', 'الأحياء', 4, 119),
    ('bio_12_05', 'biology', 12, 'البناء الضوئي والتفاعلات الضوئية وحلقة كالفن', 'الأحياء', 4, 120),
    ('bio_12_06', 'biology', 12, 'التنفس الخلوي وحلقة كربس والتخمر', 'الأحياء', 4, 121),
    ('bio_12_07', 'biology', 12, 'الانقسام المتساوي ودورة الخلية والسرطان', 'الأحياء', 4, 122),
    ('bio_12_08', 'biology', 12, 'الانقسام المنصف والتكاثر الجنسي والتنوع الوراثي', 'الأحياء', 4, 123),
    ('bio_12_09', 'biology', 12, 'الوراثة المندلية ومربع بانيت', 'الأحياء', 4, 124),
    ('bio_12_10', 'biology', 12, 'الوراثة المعقدة وفصائل الدم والصفات المرتبطة بالجنس', 'الأحياء', 4, 125),
    ('bio_12_11', 'biology', 12, 'الوراثة الجزيئية: DNA و RNA وتضاعف DNA وبناء البروتين', 'الأحياء', 4, 126),
    ('bio_12_12', 'biology', 12, 'الطفرات والتنظيم الجيني والتقنية الحيوية', 'الأحياء', 4, 127),
    ('bio_12_13', 'biology', 12, 'مبادئ علم البيئة وانتقال الطاقة وتدوير المواد', 'الأحياء', 4, 128),
    ('bio_12_14', 'biology', 12, 'المجتمعات والمناطق الحيوية وديناميكية الجماعات', 'الأحياء', 4, 129),
    ('bio_12_15', 'biology', 12, 'التنوع الحيوي والمحافظة عليه وسلوك الحيوان', 'الأحياء', 4, 130)
),
updated_concepts AS (
  UPDATE public.tahsili_concepts tc
     SET title_ar   = cc.title_ar,
         sort_order = cc.sort_order,
         updated_at = NOW()
    FROM canonical_catalog cc
   WHERE tc.id = cc.slug
     AND (
       tc.title_ar IS DISTINCT FROM cc.title_ar
       OR tc.sort_order IS DISTINCT FROM cc.sort_order
     )
  RETURNING tc.id
)
UPDATE public.skills s
   SET title_ar   = cc.title_ar,
       axis_ar    = cc.axis_ar,
       axis_order = cc.axis_order::SMALLINT,
       sort_order = cc.sort_order
  FROM canonical_catalog cc
 WHERE s.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
   AND s.slug = cc.slug
   AND (
     s.title_ar IS DISTINCT FROM cc.title_ar
     OR s.axis_ar IS DISTINCT FROM cc.axis_ar
     OR s.axis_order IS DISTINCT FROM cc.axis_order::SMALLINT
     OR s.sort_order IS DISTINCT FROM cc.sort_order
   );

-- ============================================================================
-- 2. Question Stem, Options & Explanation Formatting Cleanup
--    Strictly scoped to Tahsili (excluding the 2 protected question IDs).
-- ============================================================================

CREATE OR REPLACE FUNCTION public.normalize_tahsili_math_text(p_text TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v TEXT;
  v_dollar_count INTEGER;
BEGIN
  IF p_text IS NULL THEN
    RETURN NULL;
  END IF;

  v := BTRIM(p_text);
  IF v = '' THEN
    RETURN '';
  END IF;

  -- Strip leftover Markdown backticks
  v := REPLACE(v, '`', '');

  -- Strip synthetic seed tags like [math_10_01-v2-0-1] or (math_10_01-v2-0-1)
  v := REGEXP_REPLACE(v, '\s*[\[\(](?:math|phys|chem|bio)_[0-9]{2}_[0-9]{2}[-_a-z0-9]*[\]\)]', '', 'gi');

  -- Strip redundant template prefixes / duplicate Arabic labels at start
  v := REGEXP_REPLACE(v, '^(?:(?:السؤال|سؤال|الشرح|التفسير|الحل|الإجابة)\s*[:：\-]\s*)+', '', 'g');

  -- Strip leftover empty or filler parentheticals
  v := REGEXP_REPLACE(v, '\(\s*(?:القاعدة المعتمدة|بدون|لا يوجد|null|undefined)?\s*\)', '', 'gi');

  -- Fix broken ASCII math operators & notation cleanly
  v := REGEXP_REPLACE(v, '\s*\^\s*', '^', 'g');
  v := REGEXP_REPLACE(v, '->', '→', 'g');
  v := REGEXP_REPLACE(v, '<=', '≤', 'g');
  v := REGEXP_REPLACE(v, '>=', '≥', 'g');
  v := REGEXP_REPLACE(v, '!=', '≠', 'g');
  v := REGEXP_REPLACE(v, '\bsqrt\s*\(', '√(', 'gi');
  v := REGEXP_REPLACE(v, '([0-9]+(?:\.[0-9]+)?)\s*deg\b', '\1°', 'gi');

  -- Replace standalone ASCII 'pi' only when not inside a LaTeX \pi command
  v := REGEXP_REPLACE(v, '(^|[^\\A-Za-z])pi([^A-Za-z]|$)', '\1π\2', 'g');

  -- Fix stray single unbalanced '$' delimiter if present (outside escaped \$)
  v_dollar_count := (LENGTH(REGEXP_REPLACE(v, '\\\$', '', 'g')) - LENGTH(REPLACE(REGEXP_REPLACE(v, '\\\$', '', 'g'), '$', '')));
  IF (v_dollar_count % 2) = 1 THEN
    v := REGEXP_REPLACE(v, '\$\s*$', '', 'g');
  END IF;

  -- Collapse whitespace cleanly (preserving newlines)
  v := REGEXP_REPLACE(v, '[ \t]{2,}', ' ', 'g');
  v := REGEXP_REPLACE(v, '\s+([،؛؟\.])', '\1', 'g');
  v := BTRIM(v);

  RETURN v;
END;
$$;

-- 2a) Normalize text fields on Tahsili questions (excluding the 2 protected IDs)
UPDATE public.questions q
   SET stem_ar        = public.normalize_tahsili_math_text(q.stem_ar),
       option_a       = public.normalize_tahsili_math_text(q.option_a),
       option_b       = public.normalize_tahsili_math_text(q.option_b),
       option_c       = public.normalize_tahsili_math_text(q.option_c),
       option_d       = public.normalize_tahsili_math_text(q.option_d),
       explanation_ar = CASE
                          WHEN COALESCE(BTRIM(public.normalize_tahsili_math_text(q.explanation_ar)), '') <> ''
                            THEN public.normalize_tahsili_math_text(q.explanation_ar)
                          WHEN COALESCE(BTRIM(q.core_solution), '') <> ''
                            THEN public.normalize_tahsili_math_text(
                              CASE
                                WHEN COALESCE(BTRIM(q.trigger_hint), '') <> ''
                                  THEN q.trigger_hint || E'\n' || q.core_solution
                                ELSE q.core_solution
                              END
                            )
                          ELSE COALESCE(q.explanation_ar, '')
                        END,
       trigger_hint   = public.normalize_tahsili_math_text(q.trigger_hint),
       core_solution  = public.normalize_tahsili_math_text(q.core_solution)
 WHERE q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
   AND q.id NOT IN (
     '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
     '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
   );

-- 2b) Flag any Tahsili question with structural/explanation defects for review
UPDATE public.questions q
   SET needs_review  = TRUE,
       review_reason = ARRAY_TO_STRING(
         ARRAY_REMOVE(ARRAY[
           CASE WHEN COALESCE(BTRIM(q.option_a), '') = ''
                  OR COALESCE(BTRIM(q.option_b), '') = ''
                  OR COALESCE(BTRIM(q.option_c), '') = ''
                  OR COALESCE(BTRIM(q.option_d), '') = '' THEN 'empty_option' END,
           CASE WHEN q.correct_option NOT IN ('A', 'B', 'C', 'D') THEN 'invalid_correct_option' END,
           CASE WHEN COALESCE(BTRIM(q.explanation_ar), '') = '' THEN 'missing_explanation' END
         ], NULL),
         ','
       )
 WHERE q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
   AND q.id NOT IN (
     '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
     '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
   )
   AND (
     COALESCE(BTRIM(q.option_a), '') = ''
     OR COALESCE(BTRIM(q.option_b), '') = ''
     OR COALESCE(BTRIM(q.option_c), '') = ''
     OR COALESCE(BTRIM(q.option_d), '') = ''
     OR q.correct_option NOT IN ('A', 'B', 'C', 'D')
     OR COALESCE(BTRIM(q.explanation_ar), '') = ''
   );

-- ============================================================================
-- 3. True Skill-to-Question Alignment Audit & Verified Remap
--    Evaluates every Tahsili question against subject + grade + topic keywords
--    (never blind concept_id = slug and never random balancing).
--    Logs every decision into public.tahsili_alignment_log.
-- ============================================================================

DO $$
DECLARE
  v_tahsili_exam_id CONSTANT UUID := '9b62f663-4008-4e14-966a-08245201e714';
  v_run_batch       CONSTANT TEXT := 'tahsili_remediation_20261221';
  v_protected_ids   CONSTANT UUID[] := ARRAY[
    '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
    '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
  ];
BEGIN
  WITH tahsili_skills AS (
    SELECT
      s.id AS skill_id,
      s.section_id,
      s.slug,
      s.title_ar,
      tc.subject,
      tc.grade_level,
      -- Extract meaningful Arabic/scientific topic tokens (>= 3 chars, excluding stop-words)
      (
        SELECT ARRAY_AGG(DISTINCT tok)
        FROM (
          SELECT REGEXP_REPLACE(tok_raw, '^ال', '') AS tok
          FROM REGEXP_SPLIT_TO_TABLE(
            REGEXP_REPLACE(
              COALESCE(s.title_ar, '') || ' ' || COALESCE(tc.key_formula, ''),
              '[^\u0621-\u064AA-Za-z0-9]+',
              ' ',
              'g'
            ),
            '\s+'
          ) AS tok_raw
          WHERE LENGTH(tok_raw) >= 3
            AND tok_raw NOT IN (
              'في', 'من', 'على', 'إلى', 'عن', 'مع', 'بين', 'تحت', 'عند', 'عبر',
              'التي', 'الذي', 'أنواعها', 'خصائصها', 'تنوعها', 'عمليات', 'عليها',
              'مدخل', 'مقدمة', 'أساسيات', 'مبادئ', 'تطبيقات', 'حساب', 'تقدير',
              'قانون', 'قوانين', 'نظرية', 'نظريات', 'العوامل', 'المؤثرة', 'العمليات'
            )
        ) t
        WHERE LENGTH(tok) >= 3
      ) AS topic_tokens
    FROM public.skills s
    JOIN public.tahsili_concepts tc ON tc.id = s.slug
    WHERE s.exam_id = v_tahsili_exam_id
      AND tc.is_active = TRUE
  ),
  target_questions AS (
    SELECT
      q.id AS question_id,
      q.section_id AS old_section_id,
      q.skill_id AS old_skill_id,
      q.concept_id AS old_concept_id,
      q.subject AS old_subject,
      q.grade_level AS old_grade_level,
      LOWER(
        COALESCE(q.stem_ar, '') || ' ' ||
        COALESCE(q.explanation_ar, '') || ' ' ||
        COALESCE(q.option_a, '') || ' ' ||
        COALESCE(q.option_b, '') || ' ' ||
        COALESCE(q.option_c, '') || ' ' ||
        COALESCE(q.option_d, '')
      ) AS full_text
    FROM public.questions q
    WHERE q.exam_id = v_tahsili_exam_id
      AND COALESCE(q.is_active, TRUE) = TRUE
      AND NOT (q.id = ANY(v_protected_ids))
  ),
  scored_candidates AS (
    SELECT
      tq.question_id,
      tq.old_section_id,
      tq.old_skill_id,
      tq.old_concept_id,
      tq.old_subject,
      tq.old_grade_level,
      ts.skill_id AS cand_skill_id,
      ts.section_id AS cand_section_id,
      ts.slug AS cand_concept_id,
      ts.subject AS cand_subject,
      ts.grade_level AS cand_grade_level,
      COALESCE(matched.hits, 0) AS topic_hits,
      COALESCE(matched.kws, ARRAY[]::TEXT[]) AS matched_keywords,
      -- True alignment score: requires topic hits > 0 for any verification
      (
        COALESCE(matched.hits, 0) * 10
        + CASE WHEN tq.old_subject IS NOT NULL AND tq.old_subject = ts.subject THEN 4 ELSE 0 END
        + CASE WHEN tq.old_grade_level IS NOT NULL AND tq.old_grade_level = ts.grade_level THEN 3 ELSE 0 END
        + CASE WHEN tq.old_concept_id IS NOT NULL AND tq.old_concept_id = ts.slug AND COALESCE(matched.hits, 0) > 0 THEN 5 ELSE 0 END
      ) AS match_score
    FROM target_questions tq
    CROSS JOIN tahsili_skills ts
    LEFT JOIN LATERAL (
      SELECT
        COUNT(*)::INTEGER AS hits,
        ARRAY_AGG(kw) AS kws
      FROM UNNEST(COALESCE(ts.topic_tokens, ARRAY[]::TEXT[])) AS kw
      WHERE STRPOS(tq.full_text, LOWER(kw)) > 0
    ) matched ON TRUE
    WHERE (tq.old_subject IS NULL OR tq.old_subject = ts.subject)
  ),
  ranked AS (
    SELECT
      sc.*,
      ROW_NUMBER() OVER (
        PARTITION BY sc.question_id
        ORDER BY sc.match_score DESC, sc.topic_hits DESC, (sc.cand_skill_id = sc.old_skill_id) DESC
      ) AS rn,
      LEAD(sc.match_score) OVER (
        PARTITION BY sc.question_id
        ORDER BY sc.match_score DESC, sc.topic_hits DESC, (sc.cand_skill_id = sc.old_skill_id) DESC
      ) AS second_best_score
    FROM scored_candidates sc
  ),
  decisions AS (
    SELECT
      r.question_id,
      r.old_section_id,
      r.old_skill_id,
      r.old_concept_id,
      r.old_subject,
      r.cand_section_id,
      r.cand_skill_id,
      r.cand_concept_id,
      r.cand_subject,
      r.match_score,
      r.topic_hits,
      r.matched_keywords,
      CASE
        -- Ambiguous: no topic match, or tied top candidates without current-skill confirmation
        WHEN r.topic_hits = 0 THEN 'flagged_needs_review'
        WHEN r.match_score = COALESCE(r.second_best_score, -1)
             AND r.cand_skill_id <> r.old_skill_id THEN 'flagged_needs_review'
        -- Already aligned to the verified skill & section
        WHEN r.cand_skill_id = r.old_skill_id
             AND r.cand_section_id = r.old_section_id
             AND COALESCE(r.old_concept_id, '') = r.cand_concept_id THEN 'kept'
        -- Verified remap: strong topic match (>= 2 hits, or >= 1 hit corroborated by concept_id) and unique winner
        WHEN (r.topic_hits >= 2 OR (r.topic_hits >= 1 AND r.old_concept_id = r.cand_concept_id))
             AND r.match_score > COALESCE(r.second_best_score, -1) THEN 'remapped'
        ELSE 'flagged_needs_review'
      END AS action_taken,
      CASE
        WHEN r.topic_hits = 0 THEN 'ambiguous_no_topic_match'
        WHEN r.match_score = COALESCE(r.second_best_score, -1) AND r.cand_skill_id <> r.old_skill_id THEN 'ambiguous_tied_candidates'
        WHEN r.cand_skill_id = r.old_skill_id AND r.cand_section_id = r.old_section_id THEN 'already_aligned'
        WHEN r.old_concept_id = r.cand_concept_id AND r.topic_hits >= 1 THEN 'verified_concept_and_topic'
        WHEN r.topic_hits >= 2 AND r.match_score > COALESCE(r.second_best_score, -1) THEN 'verified_topic_remap'
        ELSE 'ambiguous_low_confidence'
      END AS match_method
    FROM ranked r
    WHERE r.rn = 1
  ),
  logged AS (
    INSERT INTO public.tahsili_alignment_log (
      run_batch,
      question_id,
      old_section_id,
      new_section_id,
      old_skill_id,
      new_skill_id,
      old_concept_id,
      new_concept_id,
      old_subject,
      new_subject,
      match_score,
      topic_hits,
      match_method,
      matched_keywords,
      action_taken,
      notes
    )
    SELECT
      v_run_batch,
      d.question_id,
      d.old_section_id,
      CASE WHEN d.action_taken = 'remapped' THEN d.cand_section_id ELSE d.old_section_id END,
      d.old_skill_id,
      CASE WHEN d.action_taken = 'remapped' THEN d.cand_skill_id ELSE d.old_skill_id END,
      d.old_concept_id,
      CASE WHEN d.action_taken = 'remapped' THEN d.cand_concept_id ELSE d.old_concept_id END,
      d.old_subject,
      CASE WHEN d.action_taken = 'remapped' THEN d.cand_subject ELSE d.old_subject END,
      d.match_score,
      d.topic_hits,
      d.match_method,
      d.matched_keywords,
      d.action_taken,
      CASE
        WHEN d.action_taken = 'flagged_needs_review' THEN 'Flagged for manual curriculum review; no cosmetic move applied.'
        WHEN d.action_taken = 'remapped' THEN 'Verified topic-matched remap applied.'
        ELSE 'Already aligned to verified curriculum skill.'
      END
    FROM decisions d
    ON CONFLICT (run_batch, question_id) DO UPDATE SET
      new_section_id   = EXCLUDED.new_section_id,
      new_skill_id     = EXCLUDED.new_skill_id,
      new_concept_id   = EXCLUDED.new_concept_id,
      new_subject      = EXCLUDED.new_subject,
      match_score      = EXCLUDED.match_score,
      topic_hits       = EXCLUDED.topic_hits,
      match_method     = EXCLUDED.match_method,
      matched_keywords = EXCLUDED.matched_keywords,
      action_taken     = EXCLUDED.action_taken,
      notes            = EXCLUDED.notes
    RETURNING question_id, new_section_id, new_skill_id, new_concept_id, new_subject, action_taken, match_method
  ),
  apply_remaps AS (
    UPDATE public.questions q
       SET section_id    = l.new_section_id,
           skill_id      = l.new_skill_id,
           concept_id    = l.new_concept_id,
           subject       = COALESCE(l.new_subject, q.subject),
           needs_review  = CASE WHEN q.review_reason IS NULL THEN FALSE ELSE q.needs_review END
      FROM logged l
     WHERE q.id = l.question_id
       AND l.action_taken = 'remapped'
       AND q.exam_id = v_tahsili_exam_id
       AND NOT (q.id = ANY(v_protected_ids))
    RETURNING q.id
  )
  UPDATE public.questions q
     SET needs_review  = TRUE,
         review_reason = CASE
                           WHEN COALESCE(BTRIM(q.review_reason), '') = '' THEN l.match_method
                           WHEN POSITION(l.match_method IN q.review_reason) = 0 THEN q.review_reason || ',' || l.match_method
                           ELSE q.review_reason
                         END
    FROM logged l
   WHERE q.id = l.question_id
     AND l.action_taken = 'flagged_needs_review'
     AND q.exam_id = v_tahsili_exam_id
     AND NOT (q.id = ANY(v_protected_ids));
END $$;

COMMIT;
