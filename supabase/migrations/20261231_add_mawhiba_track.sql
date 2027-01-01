-- ============================================================================
-- Mawhiba Track (Discovery Oasis) - Isolated Schema & 24 Sub-Skills Seed
-- Safe additive migration: does NOT modify or delete GAT / TAHSILI / STEP rows
-- ============================================================================

-- 1. جدول المهارات الفرعية المعزول لمسار موهبة (4 محاور × 6 مهارات = 24)
CREATE TABLE IF NOT EXISTS public.mawhiba_skills (
  id text PRIMARY KEY,
  exam_track text NOT NULL DEFAULT 'MAWHIBA' CHECK (exam_track = 'MAWHIBA'),
  domain text NOT NULL CHECK (domain IN (
    'MAWHIBA_FLEX',
    'MAWHIBA_MATH_SPATIAL',
    'MAWHIBA_SCI',
    'MAWHIBA_VERBAL'
  )),
  name_ar text NOT NULL,
  name_en text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. جدول أسئلة موهبة المستقل (يدعم L1/L2/L3 والقراءة الصوتية والمختبر)
CREATE TABLE IF NOT EXISTS public.mawhiba_questions (
  id text PRIMARY KEY,
  exam_track text NOT NULL DEFAULT 'MAWHIBA' CHECK (exam_track = 'MAWHIBA'),
  level_id text NOT NULL CHECK (level_id IN ('L1', 'L2', 'L3')),
  grade_min int NOT NULL CHECK (grade_min BETWEEN 3 AND 10),
  grade_max int NOT NULL CHECK (grade_max BETWEEN 3 AND 10 AND grade_max >= grade_min),
  domain text NOT NULL CHECK (domain IN (
    'MAWHIBA_FLEX',
    'MAWHIBA_MATH_SPATIAL',
    'MAWHIBA_SCI',
    'MAWHIBA_VERBAL'
  )),
  sub_skill text NOT NULL REFERENCES public.mawhiba_skills(id),
  language text NOT NULL DEFAULT 'ar' CHECK (language IN ('ar', 'en')),
  stem text NOT NULL,
  read_aloud_text text,
  visual_spec jsonb,
  options jsonb NOT NULL,
  correct_option text NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
  discovery_explanation text NOT NULL,
  gentle_feedback_by_option jsonb NOT NULL,
  interactive_lab jsonb,
  media_ref jsonb,
  batch_id text NOT NULL,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mawhiba_questions_lookup
  ON public.mawhiba_questions (level_id, domain, sub_skill, language, is_published);

-- 3. تفعيل RLS (قراءة للأسئلة المنشورة فقط، ومنع الكتابة من العميل)
ALTER TABLE public.mawhiba_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mawhiba_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "mawhiba_skills_read_active" ON public.mawhiba_skills;
CREATE POLICY "mawhiba_skills_read_active"
  ON public.mawhiba_skills
  FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "mawhiba_questions_read_published" ON public.mawhiba_questions;
CREATE POLICY "mawhiba_questions_read_published"
  ON public.mawhiba_questions
  FOR SELECT
  USING (is_published = true);

-- 4. بذر المهارات الـ 24 (Idempotent: قابل لإعادة التشغيل بأمان)
INSERT INTO public.mawhiba_skills (id, domain, name_ar, name_en, sort_order) VALUES
  -- المرونة العقلية (MAWHIBA_FLEX)
  ('counterfactual_premises', 'MAWHIBA_FLEX', 'الافتراضات غير المألوفة', 'Counterfactual Premises', 1),
  ('coding_symbol_substitution', 'MAWHIBA_FLEX', 'الترميز والاستبدال', 'Coding & Symbol Substitution', 2),
  ('rule_shifting', 'MAWHIBA_FLEX', 'تبديل القاعدة', 'Rule Shifting', 3),
  ('reclassification', 'MAWHIBA_FLEX', 'إعادة التصنيف', 'Reclassification', 4),
  ('logical_ordering', 'MAWHIBA_FLEX', 'الترتيب والاحتمالات المنطقية', 'Logical Ordering & Constraints', 5),
  ('alternative_solutions', 'MAWHIBA_FLEX', 'الحلول البديلة والمواقف المفتوحة', 'Alternative Solutions', 6),

  -- الاستدلال الرياضي والمكاني (MAWHIBA_MATH_SPATIAL)
  ('sequences_and_patterns', 'MAWHIBA_MATH_SPATIAL', 'المتتاليات والأنماط العددية والهندسية', 'Sequences & Patterns', 1),
  ('spatial_2d_3d', 'MAWHIBA_MATH_SPATIAL', 'الاستدلال المكاني ثنائي وثلاثي الأبعاد', '2D/3D Spatial Reasoning', 2),
  ('number_sense', 'MAWHIBA_MATH_SPATIAL', 'التفكير العددي والحس الرياضي', 'Number Sense', 3),
  ('visual_geometry', 'MAWHIBA_MATH_SPATIAL', 'الهندسة والقياس البصري', 'Visual Geometry', 4),
  ('non_routine_word_problems', 'MAWHIBA_MATH_SPATIAL', 'المسائل اللفظية غير الروتينية', 'Non-Routine Word Problems', 5),
  ('math_logic_venn', 'MAWHIBA_MATH_SPATIAL', 'المنطق الرياضي وأشكال فن', 'Mathematical Logic & Venn Diagrams', 6),

  -- الاستدلال العلمي والميكانيكي (MAWHIBA_SCI)
  ('gears_and_belts', 'MAWHIBA_SCI', 'التروس والسيور', 'Gears & Belts', 1),
  ('levers_and_equilibrium', 'MAWHIBA_SCI', 'الروافع والاتزان', 'Levers & Equilibrium', 2),
  ('pulleys_forces_motion', 'MAWHIBA_SCI', 'البكرات والقوى والحركة', 'Pulleys, Forces & Motion', 3),
  ('experimental_design', 'MAWHIBA_SCI', 'التفكير التجريبي وضبط المتغيرات', 'Experimental Design & Control Group', 4),
  ('cause_and_effect', 'MAWHIBA_SCI', 'الملاحظة والتفسير السببي', 'Cause & Effect', 5),
  ('data_graph_interpretation', 'MAWHIBA_SCI', 'قراءة البيانات والرسوم البيانية', 'Data & Graph Interpretation', 6),

  -- الاستدلال اللغوي وفهم المقروء (MAWHIBA_VERBAL)
  ('verbal_analogy', 'MAWHIBA_VERBAL', 'التناظر اللفظي', 'Verbal Analogy', 1),
  ('sentence_completion', 'MAWHIBA_VERBAL', 'إكمال الجمل', 'Sentence Completion', 2),
  ('contextual_error', 'MAWHIBA_VERBAL', 'الخطأ السياقي', 'Contextual Error', 3),
  ('odd_word_out', 'MAWHIBA_VERBAL', 'المفردة المختلفة / الشاذة', 'Odd Word Out', 4),
  ('reading_comprehension', 'MAWHIBA_VERBAL', 'فهم المقروء والتحليل', 'Reading Comprehension', 5),
  ('logical_text_inference', 'MAWHIBA_VERBAL', 'الاستنتاج من العبارة', 'Logical Text Inference', 6)
ON CONFLICT (id) DO NOTHING;