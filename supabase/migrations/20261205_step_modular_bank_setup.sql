-- ============================================================================
-- Migration: STEP Modular 2000-Question Bank (40/30/20/10) + Dedup & Lifecycle
-- ============================================================================

ALTER TABLE public.sections
  ADD COLUMN IF NOT EXISTS weight NUMERIC(4,2) DEFAULT 0.25;

ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS passage_text TEXT,
  ADD COLUMN IF NOT EXISTS audio_url TEXT,
  ADD COLUMN IF NOT EXISTS video_url TEXT,
  ADD COLUMN IF NOT EXISTS content_hash TEXT,
  ADD COLUMN IF NOT EXISTS lifecycle_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS listening_script TEXT,
  ADD COLUMN IF NOT EXISTS batch_label TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_questions_section_content_hash
  ON public.questions (section_id, content_hash)
  WHERE content_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_questions_lifecycle_active
  ON public.questions (exam_id, section_id, lifecycle_status)
  WHERE lifecycle_status = 'active';

DO $$
DECLARE
  v_step_exam_id UUID;
  v_sec_reading_id UUID;
  v_sec_grammar_id UUID;
  v_sec_listening_id UUID;
  v_sec_comp_id UUID;
BEGIN
  INSERT INTO public.exams (slug, title_ar, is_active)
  VALUES ('step', 'اختبار ستيب (STEP)', TRUE)
  ON CONFLICT (slug) DO UPDATE SET is_active = TRUE
  RETURNING id INTO v_step_exam_id;

  IF v_step_exam_id IS NULL THEN
    SELECT id INTO v_step_exam_id FROM public.exams WHERE slug = 'step' LIMIT 1;
  END IF;

  INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
  VALUES (v_step_exam_id, 'step-reading', 'Reading Comprehension (فهم المقروء)', 75, 1, 0.40)
  ON CONFLICT (exam_id, slug) DO UPDATE
    SET title_ar = EXCLUDED.title_ar,
        default_question_sec = EXCLUDED.default_question_sec,
        sort_order = EXCLUDED.sort_order,
        weight = EXCLUDED.weight
  RETURNING id INTO v_sec_reading_id;

  INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
  VALUES (v_step_exam_id, 'step-grammar', 'Grammar & Structure (القواعد والتراكيب)', 45, 2, 0.30)
  ON CONFLICT (exam_id, slug) DO UPDATE
    SET title_ar = EXCLUDED.title_ar,
        default_question_sec = EXCLUDED.default_question_sec,
        sort_order = EXCLUDED.sort_order,
        weight = EXCLUDED.weight
  RETURNING id INTO v_sec_grammar_id;

  INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
  VALUES (v_step_exam_id, 'step-listening', 'Listening Comprehension (فهم المسموع)', 55, 3, 0.20)
  ON CONFLICT (exam_id, slug) DO UPDATE
    SET title_ar = EXCLUDED.title_ar,
        default_question_sec = EXCLUDED.default_question_sec,
        sort_order = EXCLUDED.sort_order,
        weight = EXCLUDED.weight
  RETURNING id INTO v_sec_listening_id;

  INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
  VALUES (v_step_exam_id, 'step-compositional', 'Compositional Analysis (التحليل الكتابي)', 50, 4, 0.10)
  ON CONFLICT (exam_id, slug) DO UPDATE
    SET title_ar = EXCLUDED.title_ar,
        default_question_sec = EXCLUDED.default_question_sec,
        sort_order = EXCLUDED.sort_order,
        weight = EXCLUDED.weight
  RETURNING id INTO v_sec_comp_id;

  INSERT INTO public.skills (exam_id, section_id, slug, title_ar, target_time_sec)
  VALUES
    (v_step_exam_id, v_sec_reading_id, 'step-reading-core', 'Reading Comprehension', 75),
    (v_step_exam_id, v_sec_grammar_id, 'step-grammar-core', 'Grammar & Structure', 45),
    (v_step_exam_id, v_sec_listening_id, 'step-listening-core', 'Listening Comprehension', 55),
    (v_step_exam_id, v_sec_comp_id, 'step-compositional-core', 'Compositional Analysis', 50)
  ON CONFLICT (section_id, slug) DO NOTHING;
END;
$$;

CREATE OR REPLACE VIEW public.public_questions_view AS
SELECT
  q.id,
  q.exam_id,
  q.section_id,
  q.skill_id,
  q.question_type,
  q.stem_ar,
  q.media_rel_path,
  q.option_a,
  q.option_b,
  q.option_c,
  q.option_d,
  q.target_time_sec,
  q.difficulty_level,
  q.is_diagnostic_eligible,
  q.is_published,
  q.passage_text,
  q.audio_url,
  q.video_url,
  q.lifecycle_status,
  q.listening_script,
  q.batch_label,
  q.content_hash
FROM public.questions q
WHERE q.is_published = TRUE
  AND COALESCE(q.lifecycle_status, 'active') = 'active';
