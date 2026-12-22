-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Tahsili 130-Skill Curriculum Hierarchy & Per-Skill Question Counts RPC
-- Target exam_id: 9b62f663-4008-4e14-966a-08245201e714
-- Safe, Idempotent, Non-Destructive:
--   * Does NOT run any UPDATE or DELETE on public.questions
--   * Does NOT modify protected IDs:
--       0184f84a-b58b-401e-909c-dfa92219b899
--       01a17901-c4d9-40d0-a170-78935cddbff8
--   * Zero regression to GAT & STEP
-- ============================================================================

BEGIN;

-- 1) Ensure required hierarchy columns exist on public.sections & public.skills
ALTER TABLE public.sections
  ADD COLUMN IF NOT EXISTS weight NUMERIC(4,2) DEFAULT 0.25;

ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS axis_ar TEXT,
  ADD COLUMN IF NOT EXISTS axis_order SMALLINT,
  ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_skills_exam_axis_sort
  ON public.skills (exam_id, axis_order, sort_order);

-- 2) Ensure Tahsili exam, 4 canonical sections (sort_order 1..4), and 130 skills
DO $$
DECLARE
  v_tahsili_exam_id CONSTANT UUID := '9b62f663-4008-4e14-966a-08245201e714';
  v_sec_math_id      UUID;
  v_sec_physics_id   UUID;
  v_sec_chemistry_id UUID;
  v_sec_biology_id   UUID;
BEGIN
  -- 2a) Ensure tahsili exam row exists with the canonical exam_id
  IF NOT EXISTS (SELECT 1 FROM public.exams WHERE id = v_tahsili_exam_id) THEN
    INSERT INTO public.exams (id, slug, title_ar, is_active)
    VALUES (v_tahsili_exam_id, 'tahsili', 'اختبار التحصيلي (Tahsili)', TRUE)
    ON CONFLICT (slug) DO UPDATE
      SET title_ar = EXCLUDED.title_ar,
          is_active = TRUE;
  ELSE
    UPDATE public.exams
       SET is_active = TRUE
     WHERE id = v_tahsili_exam_id;
  END IF;

  -- 2b) Ensure the 4 Tahsili sections exist (الرياضيات، الفيزياء، الكيمياء، الأحياء)
  -- Mathematics (sort_order = 1)
  SELECT id INTO v_sec_math_id
    FROM public.sections
   WHERE exam_id = v_tahsili_exam_id
     AND (slug IN ('tahsili-math', 'math') OR title_ar = 'الرياضيات')
   ORDER BY sort_order ASC, created_at ASC
   LIMIT 1;

  IF v_sec_math_id IS NULL THEN
    INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
    VALUES (v_tahsili_exam_id, 'tahsili-math', 'الرياضيات', 68, 1, 0.25)
    RETURNING id INTO v_sec_math_id;
  ELSE
    UPDATE public.sections
       SET title_ar = 'الرياضيات',
           default_question_sec = 68,
           sort_order = 1,
           weight = 0.25
     WHERE id = v_sec_math_id;
  END IF;

  -- Physics (sort_order = 2)
  SELECT id INTO v_sec_physics_id
    FROM public.sections
   WHERE exam_id = v_tahsili_exam_id
     AND (slug IN ('tahsili-physics', 'physics') OR title_ar = 'الفيزياء')
   ORDER BY sort_order ASC, created_at ASC
   LIMIT 1;

  IF v_sec_physics_id IS NULL THEN
    INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
    VALUES (v_tahsili_exam_id, 'tahsili-physics', 'الفيزياء', 68, 2, 0.25)
    RETURNING id INTO v_sec_physics_id;
  ELSE
    UPDATE public.sections
       SET title_ar = 'الفيزياء',
           default_question_sec = 68,
           sort_order = 2,
           weight = 0.25
     WHERE id = v_sec_physics_id;
  END IF;

  -- Chemistry (sort_order = 3)
  SELECT id INTO v_sec_chemistry_id
    FROM public.sections
   WHERE exam_id = v_tahsili_exam_id
     AND (slug IN ('tahsili-chemistry', 'chemistry') OR title_ar = 'الكيمياء')
   ORDER BY sort_order ASC, created_at ASC
   LIMIT 1;

  IF v_sec_chemistry_id IS NULL THEN
    INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
    VALUES (v_tahsili_exam_id, 'tahsili-chemistry', 'الكيمياء', 68, 3, 0.25)
    RETURNING id INTO v_sec_chemistry_id;
  ELSE
    UPDATE public.sections
       SET title_ar = 'الكيمياء',
           default_question_sec = 68,
           sort_order = 3,
           weight = 0.25
     WHERE id = v_sec_chemistry_id;
  END IF;

  -- Biology (sort_order = 4)
  SELECT id INTO v_sec_biology_id
    FROM public.sections
   WHERE exam_id = v_tahsili_exam_id
     AND (slug IN ('tahsili-biology', 'biology') OR title_ar = 'الأحياء')
   ORDER BY sort_order ASC, created_at ASC
   LIMIT 1;

  IF v_sec_biology_id IS NULL THEN
    INSERT INTO public.sections (exam_id, slug, title_ar, default_question_sec, sort_order, weight)
    VALUES (v_tahsili_exam_id, 'tahsili-biology', 'الأحياء', 68, 4, 0.25)
    RETURNING id INTO v_sec_biology_id;
  ELSE
    UPDATE public.sections
       SET title_ar = 'الأحياء',
           default_question_sec = 68,
           sort_order = 4,
           weight = 0.25
     WHERE id = v_sec_biology_id;
  END IF;

  -- 2c) Sync all 130 active concepts from public.tahsili_concepts into public.skills
  INSERT INTO public.skills (
    exam_id,
    section_id,
    slug,
    title_ar,
    axis_ar,
    axis_order,
    sort_order,
    target_time_sec,
    lab_type,
    lab_config_json,
    video_url,
    video_duration_sec
  )
  SELECT
    v_tahsili_exam_id AS exam_id,
    CASE c.subject
      WHEN 'math'      THEN v_sec_math_id
      WHEN 'physics'   THEN v_sec_physics_id
      WHEN 'chemistry' THEN v_sec_chemistry_id
      WHEN 'biology'   THEN v_sec_biology_id
    END AS section_id,
    c.id AS slug,
    c.title_ar,
    CASE c.subject
      WHEN 'math'      THEN 'الرياضيات'
      WHEN 'physics'   THEN 'الفيزياء'
      WHEN 'chemistry' THEN 'الكيمياء'
      WHEN 'biology'   THEN 'الأحياء'
    END AS axis_ar,
    CASE c.subject
      WHEN 'math'      THEN 1
      WHEN 'physics'   THEN 2
      WHEN 'chemistry' THEN 3
      WHEN 'biology'   THEN 4
    END::SMALLINT AS axis_order,
    c.sort_order,
    68 AS target_time_sec,
    c.lab_type,
    COALESCE(c.lab_config_json, '{}'::jsonb),
    c.video_url,
    c.video_duration_sec
  FROM public.tahsili_concepts c
  WHERE c.is_active = TRUE
    AND c.subject IN ('math', 'physics', 'chemistry', 'biology')
  ORDER BY c.sort_order ASC
  ON CONFLICT (section_id, slug) DO UPDATE SET
    title_ar           = EXCLUDED.title_ar,
    axis_ar            = EXCLUDED.axis_ar,
    axis_order         = EXCLUDED.axis_order,
    sort_order         = EXCLUDED.sort_order,
    target_time_sec    = EXCLUDED.target_time_sec,
    lab_type           = COALESCE(EXCLUDED.lab_type, public.skills.lab_type),
    lab_config_json    = COALESCE(EXCLUDED.lab_config_json, public.skills.lab_config_json),
    video_url          = COALESCE(EXCLUDED.video_url, public.skills.video_url),
    video_duration_sec = COALESCE(EXCLUDED.video_duration_sec, public.skills.video_duration_sec);
END $$;

-- 3) Read-only SECURITY DEFINER RPC for real per-skill question counts (zero answer leak)
CREATE OR REPLACE FUNCTION public.get_exam_skill_question_counts(p_exam_id UUID)
RETURNS TABLE (
  skill_id UUID,
  question_count INTEGER
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    q.skill_id,
    COUNT(*)::INTEGER AS question_count
  FROM public.questions q
  WHERE q.exam_id = p_exam_id
    AND q.is_published = TRUE
    AND COALESCE(q.is_active, TRUE) = TRUE
    AND (q.lifecycle_status IS NULL OR q.lifecycle_status = 'active')
  GROUP BY q.skill_id;
$$;

REVOKE ALL ON FUNCTION public.get_exam_skill_question_counts(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_exam_skill_question_counts(UUID) TO anon, authenticated;

COMMIT;
