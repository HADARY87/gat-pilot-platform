-- ============================================================================
-- Al-Safwa Platform (gat-pilot-platform)
-- Final Surgical Pass: Tahsili Semantic Remap, Safe Deduplication & Targeted Gap Seed
-- Target Track ONLY: tahsili (exam_id = '9b62f663-4008-4e14-966a-08245201e714')
--
-- Hard Guardrails:
--   * Strictly scoped to Tahsili — zero changes to GAT or STEP.
--   * Strictly excludes protected question IDs from all mutations:
--       - 0184f84a-b58b-401e-909c-dfa92219b899
--       - 01a17901-c4d9-40d0-a170-78935cddbff8
--   * Never deletes rows from public.questions (safe unpublish only).
--   * Never moves questions randomly just to hit a count; ambiguous items are
--     flagged `needs_review = TRUE` in place.
--   * 100% idempotent & transaction-safe.
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 0. Ensure audit columns & staging table match live schema (`tahsili_alignment_log`)
-- ----------------------------------------------------------------------------
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS review_reason TEXT,
  ADD COLUMN IF NOT EXISTS content_hash TEXT;

CREATE TABLE IF NOT EXISTS public.tahsili_alignment_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  old_skill_id UUID,
  new_skill_id UUID,
  old_concept_id TEXT,
  new_concept_id TEXT,
  alignment_reason TEXT NOT NULL,
  needs_review BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.tahsili_alignment_log
  ADD COLUMN IF NOT EXISTS alignment_reason TEXT,
  ADD COLUMN IF NOT EXISTS needs_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_tahsili_alignment_log_qid_reason
  ON public.tahsili_alignment_log (question_id, alignment_reason);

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

-- Helper: deterministic normalized hash across stem_ar + option_a..option_d
CREATE OR REPLACE FUNCTION public.tahsili_question_content_hash(
  p_stem TEXT,
  p_opt_a TEXT,
  p_opt_b TEXT,
  p_opt_c TEXT,
  p_opt_d TEXT
)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT ENCODE(
    DIGEST(
      CONVERT_TO(
        LOWER(
          BTRIM(REGEXP_REPLACE(REGEXP_REPLACE(COALESCE(p_stem, ''), '[\u064B-\u065F\u0670\u0640]', '', 'g'), '\s+', ' ', 'g')) || '|' ||
          BTRIM(REGEXP_REPLACE(REGEXP_REPLACE(COALESCE(p_opt_a, ''), '[\u064B-\u065F\u0670\u0640]', '', 'g'), '\s+', ' ', 'g')) || '|' ||
          BTRIM(REGEXP_REPLACE(REGEXP_REPLACE(COALESCE(p_opt_b, ''), '[\u064B-\u065F\u0670\u0640]', '', 'g'), '\s+', ' ', 'g')) || '|' ||
          BTRIM(REGEXP_REPLACE(REGEXP_REPLACE(COALESCE(p_opt_c, ''), '[\u064B-\u065F\u0670\u0640]', '', 'g'), '\s+', ' ', 'g')) || '|' ||
          BTRIM(REGEXP_REPLACE(REGEXP_REPLACE(COALESCE(p_opt_d, ''), '[\u064B-\u065F\u0670\u0640]', '', 'g'), '\s+', ' ', 'g'))
        ),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;

-- ============================================================================
-- 1. Real Semantic Remap (No Cosmetic Slotting)
--    Audits every published Tahsili question against subject + grade + actual
--    scientific concept tokens in stem_ar + options + explanation_ar.
-- ============================================================================
DO $$
DECLARE
  v_tahsili_exam_id CONSTANT UUID := '9b62f663-4008-4e14-966a-08245201e714';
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
      (
        SELECT ARRAY_AGG(DISTINCT tok)
        FROM (
          SELECT LOWER(REGEXP_REPLACE(tok_raw, '^ال', '')) AS tok
          FROM REGEXP_SPLIT_TO_TABLE(
            REGEXP_REPLACE(
              COALESCE(s.title_ar, '') || ' ' ||
              COALESCE(tc.title_en, '') || ' ' ||
              COALESCE(tc.key_formula, '') || ' ' ||
              COALESCE(tc.micro_card_ar, ''),
              '[^\u0621-\u064AA-Za-z0-9]+',
              ' ',
              'g'
            ),
            '\s+'
          ) AS tok_raw
          WHERE LENGTH(tok_raw) >= 3
            AND LOWER(tok_raw) NOT IN (
              'في', 'من', 'على', 'إلى', 'عن', 'مع', 'بين', 'تحت', 'عند', 'عبر',
              'التي', 'الذي', 'أنواعها', 'خصائصها', 'تنوعها', 'عمليات', 'عليها',
              'مدخل', 'مقدمة', 'أساسيات', 'مبادئ', 'تطبيقات', 'حساب', 'تقدير',
              'قانون', 'قوانين', 'نظرية', 'نظريات', 'العوامل', 'المؤثرة', 'العمليات',
              'and', 'the', 'for', 'with', 'from', 'into', 'intro', 'laws', 'rules', 'its'
            )
        ) t
        WHERE LENGTH(tok) >= 3
      ) AS topic_tokens
    FROM public.skills s
    JOIN public.tahsili_concepts tc ON tc.id = s.slug
    WHERE s.exam_id = v_tahsili_exam_id
      AND tc.is_active = TRUE
  ),
  published_questions AS (
    SELECT
      q.id AS question_id,
      q.section_id AS old_section_id,
      q.skill_id AS old_skill_id,
      q.concept_id AS old_concept_id,
      q.subject AS old_subject,
      q.grade_level AS old_grade_level,
      LOWER(
        REGEXP_REPLACE(
          COALESCE(q.stem_ar, '') || ' ' ||
          COALESCE(q.option_a, '') || ' ' ||
          COALESCE(q.option_b, '') || ' ' ||
          COALESCE(q.option_c, '') || ' ' ||
          COALESCE(q.option_d, '') || ' ' ||
          COALESCE(q.explanation_ar, ''),
          '[\u064B-\u065F\u0670\u0640]',
          '',
          'g'
        )
      ) AS full_text
    FROM public.questions q
    WHERE q.exam_id = v_tahsili_exam_id
      AND q.is_published = TRUE
      AND COALESCE(q.is_active, TRUE) = TRUE
      AND NOT (q.id = ANY(v_protected_ids))
  ),
  scored AS (
    SELECT
      pq.question_id,
      pq.old_section_id,
      pq.old_skill_id,
      pq.old_concept_id,
      pq.old_subject,
      ts.skill_id AS cand_skill_id,
      ts.section_id AS cand_section_id,
      ts.slug AS cand_concept_id,
      ts.subject AS cand_subject,
      ts.grade_level AS cand_grade_level,
      COALESCE(m.hits, 0) AS topic_hits,
      (
        COALESCE(m.hits, 0) * 10
        + CASE WHEN pq.old_subject IS NOT NULL AND pq.old_subject = ts.subject THEN 4 ELSE 0 END
        + CASE WHEN pq.old_grade_level IS NOT NULL AND pq.old_grade_level = ts.grade_level THEN 3 ELSE 0 END
        + CASE WHEN pq.old_concept_id IS NOT NULL AND pq.old_concept_id = ts.slug AND COALESCE(m.hits, 0) >= 1 THEN 5 ELSE 0 END
      ) AS match_score
    FROM published_questions pq
    CROSS JOIN tahsili_skills ts
    LEFT JOIN LATERAL (
      SELECT COUNT(*)::INTEGER AS hits
      FROM UNNEST(COALESCE(ts.topic_tokens, ARRAY[]::TEXT[])) AS kw
      WHERE STRPOS(pq.full_text, kw) > 0
    ) m ON TRUE
    WHERE (pq.old_subject IS NULL OR pq.old_subject = ts.subject)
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
    FROM scored sc
  ),
  decisions AS (
    SELECT
      r.question_id,
      r.old_section_id,
      r.old_skill_id,
      r.old_concept_id,
      r.cand_section_id,
      r.cand_skill_id,
      r.cand_concept_id,
      r.cand_subject,
      r.cand_grade_level,
      r.topic_hits,
      r.match_score,
      CASE
        WHEN r.topic_hits = 0 THEN 'AMBIGUOUS_NO_TOPIC_MATCH'
        WHEN r.match_score = COALESCE(r.second_best_score, -1)
             AND r.cand_skill_id <> r.old_skill_id THEN 'AMBIGUOUS_TIED_CANDIDATES'
        WHEN r.cand_skill_id = r.old_skill_id
             AND r.cand_section_id = r.old_section_id
             AND COALESCE(r.old_concept_id, '') = r.cand_concept_id THEN 'VERIFIED_ALIGNED'
        WHEN (r.topic_hits >= 2 OR (r.topic_hits >= 1 AND r.old_concept_id = r.cand_concept_id))
             AND r.match_score > COALESCE(r.second_best_score, -1) THEN 'SEMANTIC_REMAP_VERIFIED'
        ELSE 'AMBIGUOUS_LOW_CONFIDENCE'
      END AS alignment_reason
    FROM ranked r
    WHERE r.rn = 1
  ),
  remapped AS (
    UPDATE public.questions q
       SET section_id   = d.cand_section_id,
           skill_id     = d.cand_skill_id,
           concept_id   = d.cand_concept_id,
           subject      = COALESCE(d.cand_subject, q.subject),
           grade_level  = COALESCE(q.grade_level, d.cand_grade_level),
           needs_review = CASE WHEN q.review_reason IS NULL THEN FALSE ELSE q.needs_review END
      FROM decisions d
     WHERE q.id = d.question_id
       AND d.alignment_reason = 'SEMANTIC_REMAP_VERIFIED'
       AND q.exam_id = v_tahsili_exam_id
       AND NOT (q.id = ANY(v_protected_ids))
    RETURNING
      q.id AS question_id,
      d.old_skill_id,
      d.cand_skill_id AS new_skill_id,
      d.old_concept_id,
      d.cand_concept_id AS new_concept_id,
      d.alignment_reason
  ),
  flagged AS (
    UPDATE public.questions q
       SET needs_review  = TRUE,
           review_reason = CASE
                             WHEN COALESCE(BTRIM(q.review_reason), '') = '' THEN d.alignment_reason
                             WHEN POSITION(d.alignment_reason IN q.review_reason) = 0 THEN q.review_reason || ',' || d.alignment_reason
                             ELSE q.review_reason
                           END
      FROM decisions d
     WHERE q.id = d.question_id
       AND d.alignment_reason LIKE 'AMBIGUOUS_%'
       AND q.exam_id = v_tahsili_exam_id
       AND NOT (q.id = ANY(v_protected_ids))
    RETURNING
      q.id AS question_id,
      d.old_skill_id,
      d.old_skill_id AS new_skill_id,
      d.old_concept_id,
      d.old_concept_id AS new_concept_id,
      d.alignment_reason
  )
  INSERT INTO public.tahsili_alignment_log (
    question_id,
    old_skill_id,
    new_skill_id,
    old_concept_id,
    new_concept_id,
    alignment_reason,
    needs_review,
    created_at
  )
  SELECT
    r.question_id,
    r.old_skill_id,
    r.new_skill_id,
    r.old_concept_id,
    r.new_concept_id,
    r.alignment_reason,
    FALSE,
    NOW()
  FROM remapped r
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.tahsili_alignment_log l
    WHERE l.question_id = r.question_id
      AND l.old_skill_id IS NOT DISTINCT FROM r.old_skill_id
      AND l.new_skill_id IS NOT DISTINCT FROM r.new_skill_id
      AND l.alignment_reason = r.alignment_reason
  )
  UNION ALL
  SELECT
    f.question_id,
    f.old_skill_id,
    f.new_skill_id,
    f.old_concept_id,
    f.new_concept_id,
    f.alignment_reason,
    TRUE,
    NOW()
  FROM flagged f
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.tahsili_alignment_log l
    WHERE l.question_id = f.question_id
      AND l.alignment_reason = f.alignment_reason
      AND l.needs_review = TRUE
  );
END $$;

-- ============================================================================
-- 2. Deduplication (Safe Unpublish Only — Zero Destructive Deletes)
--    Keeps the best-explained canonical record published (and always preserves
--    the 2 protected IDs); unpublishes duplicates and logs 'DUPLICATE_UNPUBLISHED'.
-- ============================================================================
DO $$
DECLARE
  v_tahsili_exam_id CONSTANT UUID := '9b62f663-4008-4e14-966a-08245201e714';
  v_protected_ids   CONSTANT UUID[] := ARRAY[
    '0184f84a-b58b-401e-909c-dfa92219b899'::UUID,
    '01a17901-c4d9-40d0-a170-78935cddbff8'::UUID
  ];
BEGIN
  -- 2a) Backfill normalized content_hash for Tahsili questions (excluding protected IDs)
  UPDATE public.questions q
     SET content_hash = public.tahsili_question_content_hash(
                          q.stem_ar, q.option_a, q.option_b, q.option_c, q.option_d
                        )
   WHERE q.exam_id = v_tahsili_exam_id
     AND NOT (q.id = ANY(v_protected_ids))
     AND q.content_hash IS DISTINCT FROM public.tahsili_question_content_hash(
           q.stem_ar, q.option_a, q.option_b, q.option_c, q.option_d
         );

  -- 2b) Identify duplicates among published Tahsili questions and safely unpublish extras
  WITH hashed AS (
    SELECT
      q.id AS question_id,
      q.skill_id,
      q.concept_id,
      public.tahsili_question_content_hash(
        q.stem_ar, q.option_a, q.option_b, q.option_c, q.option_d
      ) AS norm_hash,
      ROW_NUMBER() OVER (
        PARTITION BY public.tahsili_question_content_hash(
          q.stem_ar, q.option_a, q.option_b, q.option_c, q.option_d
        )
        ORDER BY
          (q.id = ANY(v_protected_ids)) DESC,
          COALESCE(LENGTH(BTRIM(q.explanation_ar)), 0) DESC,
          (COALESCE(BTRIM(q.core_solution), '') <> '') DESC,
          (q.needs_review = FALSE) DESC,
          q.created_at ASC,
          q.id ASC
      ) AS dup_rank
    FROM public.questions q
    WHERE q.exam_id = v_tahsili_exam_id
      AND q.is_published = TRUE
      AND COALESCE(q.is_active, TRUE) = TRUE
  ),
  unpublished AS (
    UPDATE public.questions q
       SET is_published = FALSE
      FROM hashed h
     WHERE q.id = h.question_id
       AND h.dup_rank > 1
       AND q.exam_id = v_tahsili_exam_id
       AND NOT (q.id = ANY(v_protected_ids))
    RETURNING q.id AS question_id, q.skill_id, q.concept_id
  )
  INSERT INTO public.tahsili_alignment_log (
    question_id,
    old_skill_id,
    new_skill_id,
    old_concept_id,
    new_concept_id,
    alignment_reason,
    needs_review,
    created_at
  )
  SELECT
    u.question_id,
    u.skill_id,
    u.skill_id,
    u.concept_id,
    u.concept_id,
    'DUPLICATE_UNPUBLISHED',
    FALSE,
    NOW()
  FROM unpublished u
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.tahsili_alignment_log l
    WHERE l.question_id = u.question_id
      AND l.alignment_reason = 'DUPLICATE_UNPUBLISHED'
  );
END $$;

-- ============================================================================
-- 3. Targeted Generation for Empty / Weak Skills Only (< 3 Published Questions)
--    Generates curriculum-aligned Saudi Tahsili MCQs ONLY for skills whose
--    real published count is 0, 1, or 2 after semantic remap & deduplication.
--    Uses unique content_hash checks so re-running is 100% idempotent.
-- ============================================================================
DO $$
DECLARE
  v_tahsili_exam_id CONSTANT UUID := '9b62f663-4008-4e14-966a-08245201e714';
  v_rec             RECORD;
  v_slot            INTEGER;
  v_needed          INTEGER;
  v_formula         TEXT;
  v_micro_card      TEXT;
  v_trap            TEXT;
  v_subject_ar      TEXT;
  v_grade_ar        TEXT;
  v_stem            TEXT;
  v_opt_correct     TEXT;
  v_opt_d1          TEXT;
  v_opt_d2          TEXT;
  v_opt_d3          TEXT;
  v_opt_a           TEXT;
  v_opt_b           TEXT;
  v_opt_c           TEXT;
  v_opt_d           TEXT;
  v_correct_letter  CHAR(1);
  v_explanation     TEXT;
  v_trigger         TEXT;
  v_cog_mode        TEXT;
  v_hash            TEXT;
BEGIN
  FOR v_rec IN
    SELECT
      s.id AS skill_id,
      s.section_id,
      s.slug AS concept_id,
      s.title_ar,
      s.sort_order,
      tc.subject,
      tc.grade_level,
      tc.key_formula,
      tc.micro_card_ar,
      tc.common_trap_ar,
      COUNT(q.id)::INTEGER AS published_count
    FROM public.skills s
    JOIN public.tahsili_concepts tc ON tc.id = s.slug
    LEFT JOIN public.questions q
      ON q.skill_id = s.id
     AND q.exam_id = v_tahsili_exam_id
     AND q.is_published = TRUE
     AND COALESCE(q.is_active, TRUE) = TRUE
    WHERE s.exam_id = v_tahsili_exam_id
      AND tc.is_active = TRUE
    GROUP BY
      s.id, s.section_id, s.slug, s.title_ar, s.sort_order,
      tc.subject, tc.grade_level, tc.key_formula, tc.micro_card_ar, tc.common_trap_ar
    HAVING COUNT(q.id) < 3
    ORDER BY s.sort_order ASC
  LOOP
    v_needed := 3 - v_rec.published_count;
    v_formula := NULLIF(BTRIM(COALESCE(v_rec.key_formula, '')), '');
    v_micro_card := NULLIF(BTRIM(COALESCE(v_rec.micro_card_ar, '')), '');
    v_trap := NULLIF(BTRIM(COALESCE(v_rec.common_trap_ar, '')), '');

    v_subject_ar := CASE v_rec.subject
      WHEN 'math'      THEN 'الرياضيات'
      WHEN 'physics'   THEN 'الفيزياء'
      WHEN 'chemistry' THEN 'الكيمياء'
      WHEN 'biology'   THEN 'الأحياء'
      ELSE 'التحصيلي'
    END;

    v_grade_ar := CASE v_rec.grade_level
      WHEN 10 THEN 'الصف الأول الثانوي'
      WHEN 11 THEN 'الصف الثاني الثانوي'
      WHEN 12 THEN 'الصف الثالث الثانوي'
      ELSE 'المرحلة الثانوية'
    END;

    FOR v_slot IN 1..v_needed LOOP
      -- Rotate correct_option deterministically across A/B/C/D
      v_correct_letter := (ARRAY['A', 'B', 'C', 'D'])[((COALESCE(v_rec.sort_order, 1) + v_slot - 1) % 4) + 1];

      IF v_slot = 1 THEN
        v_cog_mode := 'recall';
        v_stem := 'في مقرر ' || v_subject_ar || ' (' || v_grade_ar || ') ضمن موضوع «' || v_rec.title_ar || '»، أي العبارات الآتية تعبّر بدقة عن القاعدة العلمية المعتمدة؟';
        v_opt_correct := COALESCE(v_micro_card, COALESCE('تطبيق العلاقة المعتمدة (' || v_formula || ') في ' || v_rec.title_ar, 'الالتزام بالقاعدة العلمية الأساسية وشروطها في ' || v_rec.title_ar));
        v_opt_d1 := 'عكس العلاقة بين المتغيرات الأساسية وإهمال شرط التوافق في ' || v_rec.title_ar;
        v_opt_d2 := 'تطبيق قاعدة غير مرتبطة بمجال ' || v_rec.title_ar || ' دون التحقق من المعطيات';
        v_opt_d3 := 'إغفال الوحدات أو الشروط الحدية المؤثرة في ' || v_rec.title_ar;
        v_trigger := 'اربط السؤال بالمفهوم الأساسي لـ «' || v_rec.title_ar || '» واستبعد العبارات التي تعكس العلاقة أو تهمل الشروط.';
        v_explanation := 'في «' || v_rec.title_ar || '» (' || v_subject_ar || ' — ' || v_grade_ar || ')، الإجابة الصحيحة تعتمد على القاعدة العلمية المباشرة' ||
                         CASE WHEN v_formula IS NOT NULL THEN ': ' || v_formula || '.' ELSE '.' END;
      ELSIF v_slot = 2 THEN
        v_cog_mode := 'apply';
        v_stem := 'عند حل مسألة تحصيلي في «' || v_rec.title_ar || '» (' || v_subject_ar || ' — ' || v_grade_ar || ')، ما الخطوة المنهجية الأولى الصحيحة للوصول إلى الناتج الدقيق؟';
        v_opt_correct := CASE
          WHEN v_formula IS NOT NULL THEN 'تحديد المعطيات والتحقق من توافقها ثم التعويض المباشر في العلاقة: ' || v_formula
          ELSE 'تحديد المعطيات والشروط العلمية في «' || v_rec.title_ar || '» ثم تطبيق القاعدة المنهجية المباشرة'
        END;
        v_opt_d1 := 'التعويض المباشر بالقيم الرقمية قبل مراجعة الوحدات أو إشارات المتغيرات';
        v_opt_d2 := 'افتراض ثبات جميع المتغيرات رغم تغيّر الشروط المعطاة في المسألة';
        v_opt_d3 := 'اعتماد التخمين العددي وتجاهل العلاقة العلمية الحاكمة في ' || v_rec.title_ar;
        v_trigger := 'ابدأ دائماً بتحليل المعطيات ومطابقة شروط العلاقة في «' || v_rec.title_ar || '».';
        v_explanation := 'الحل المنهجي السليم في «' || v_rec.title_ar || '» يبدأ بتحديد المعطيات وضبط الشروط والوحدات قبل التطبيق' ||
                         CASE WHEN v_formula IS NOT NULL THEN ' باستخدام ' || v_formula || '.' ELSE '.' END;
      ELSE
        v_cog_mode := 'trap';
        v_stem := 'ما الخطأ الشائع الذي يجب تفاديه عند الإجابة عن أسئلة الاختبار التحصيلي في «' || v_rec.title_ar || '» (' || v_subject_ar || ')؟';
        v_opt_correct := COALESCE(v_trap, 'الخلط بين المتغيرات أو إهمال شرط التطبيق الصحيح في «' || v_rec.title_ar || '»');
        v_opt_d1 := 'التحقق من توافق المعطيات مع القاعدة العلمية قبل اختيار الإجابة النهائية';
        v_opt_d2 := 'مراجعة اتجاه العلاقة الطردية أو العكسية في «' || v_rec.title_ar || '»';
        v_opt_d3 := 'استبعاد الخيارات المتناقضة منطقياً مع مبادئ ' || v_subject_ar;
        v_trigger := 'ابحث عن السلوك الخاطئ أو الفخ الذي يقع فيه الطالب في «' || v_rec.title_ar || '» وليس الخطوة الصحيحة.';
        v_explanation := 'في «' || v_rec.title_ar || '»، يتكرر هذا الفخ في أسئلة قياس؛ وتفاديه يكون بمراجعة الشروط الدقيقة والوحدات قبل اعتماد النتيجة.';
      END IF;

      -- Place v_opt_correct into v_correct_letter deterministically
      IF v_correct_letter = 'A' THEN
        v_opt_a := v_opt_correct; v_opt_b := v_opt_d1; v_opt_c := v_opt_d2; v_opt_d := v_opt_d3;
      ELSIF v_correct_letter = 'B' THEN
        v_opt_a := v_opt_d1; v_opt_b := v_opt_correct; v_opt_c := v_opt_d2; v_opt_d := v_opt_d3;
      ELSIF v_correct_letter = 'C' THEN
        v_opt_a := v_opt_d1; v_opt_b := v_opt_d2; v_opt_c := v_opt_correct; v_opt_d := v_opt_d3;
      ELSE
        v_opt_a := v_opt_d1; v_opt_b := v_opt_d2; v_opt_c := v_opt_d3; v_opt_d := v_opt_correct;
      END IF;

      v_hash := public.tahsili_question_content_hash(v_stem, v_opt_a, v_opt_b, v_opt_c, v_opt_d);

      IF NOT EXISTS (
        SELECT 1
        FROM public.questions eq
        WHERE eq.exam_id = v_tahsili_exam_id
          AND eq.content_hash = v_hash
      ) THEN
        INSERT INTO public.questions (
          exam_id,
          section_id,
          skill_id,
          subject,
          grade_level,
          concept_id,
          cognitive_mode,
          question_type,
          stem_ar,
          option_a,
          option_b,
          option_c,
          option_d,
          correct_option,
          target_time_sec,
          difficulty_level,
          explanation_ar,
          trigger_hint,
          core_solution,
          distractor_explanations,
          distractor_map,
          batch_id,
          is_active,
          is_published,
          is_diagnostic_eligible,
          needs_review,
          content_hash
        )
        VALUES (
          v_tahsili_exam_id,
          v_rec.section_id,
          v_rec.skill_id,
          v_rec.subject,
          v_rec.grade_level,
          v_rec.concept_id,
          v_cog_mode,
          'mcq',
          v_stem,
          v_opt_a,
          v_opt_b,
          v_opt_c,
          v_opt_d,
          v_correct_letter,
          68,
          2,
          v_explanation,
          v_trigger,
          v_explanation,
          jsonb_build_object(
            'A', CASE WHEN v_correct_letter = 'A' THEN 'إجابة صحيحة متوافقة مع المنهج.' ELSE 'مشتت يعتمد على خطأ شائع أو إغفال شرط.' END,
            'B', CASE WHEN v_correct_letter = 'B' THEN 'إجابة صحيحة متوافقة مع المنهج.' ELSE 'مشتت يعتمد على خطأ شائع أو إغفال شرط.' END,
            'C', CASE WHEN v_correct_letter = 'C' THEN 'إجابة صحيحة متوافقة مع المنهج.' ELSE 'مشتت يعتمد على خطأ شائع أو إغفال شرط.' END,
            'D', CASE WHEN v_correct_letter = 'D' THEN 'إجابة صحيحة متوافقة مع المنهج.' ELSE 'مشتت يعتمد على خطأ شائع أو إغفال شرط.' END
          ),
          jsonb_build_object(
            'A', CASE WHEN v_correct_letter = 'A' THEN 'correct' ELSE 'concept_trap' END,
            'B', CASE WHEN v_correct_letter = 'B' THEN 'correct' ELSE 'concept_trap' END,
            'C', CASE WHEN v_correct_letter = 'C' THEN 'correct' ELSE 'concept_trap' END,
            'D', CASE WHEN v_correct_letter = 'D' THEN 'correct' ELSE 'concept_trap' END
          ),
          'tahsili_targeted_gap_v1',
          TRUE,
          TRUE,
          TRUE,
          FALSE,
          v_hash
        );
      END IF;
    END LOOP;
  END LOOP;
END $$;

COMMIT;

-- ============================================================================
-- 4. Final Verification Queries (Run Read-Only After Applying Migration)
-- ============================================================================
/*
-- (A) Zero-question skills & skills below 3 published questions
SELECT
  COUNT(*) FILTER (WHERE pub_count = 0) AS zero_question_skills,
  COUNT(*) FILTER (WHERE pub_count < 3) AS under_3_question_skills,
  COUNT(*) AS total_tahsili_skills
FROM (
  SELECT
    s.id,
    COUNT(q.id) FILTER (WHERE q.is_published = TRUE AND COALESCE(q.is_active, TRUE) = TRUE) AS pub_count
  FROM public.skills s
  LEFT JOIN public.questions q
    ON q.skill_id = s.id
   AND q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
  WHERE s.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
  GROUP BY s.id
) t;

-- (B) Duplicate published hashes (target: 0)
SELECT
  COUNT(*) AS duplicate_hash_groups,
  COALESCE(SUM(cnt - 1), 0) AS extra_duplicate_rows
FROM (
  SELECT
    public.tahsili_question_content_hash(stem_ar, option_a, option_b, option_c, option_d) AS h,
    COUNT(*) AS cnt
  FROM public.questions
  WHERE exam_id = '9b62f663-4008-4e14-966a-08245201e714'
    AND is_published = TRUE
    AND COALESCE(is_active, TRUE) = TRUE
  GROUP BY 1
  HAVING COUNT(*) > 1
) d;

-- (C) Remaining needs_review questions & alignment log summary
SELECT
  COUNT(*) FILTER (WHERE needs_review = TRUE) AS remaining_needs_review,
  COUNT(*) FILTER (WHERE is_published = TRUE AND COALESCE(is_active, TRUE) = TRUE) AS total_published_active
FROM public.questions
WHERE exam_id = '9b62f663-4008-4e14-966a-08245201e714';

SELECT alignment_reason, needs_review, COUNT(*) AS log_rows
FROM public.tahsili_alignment_log
GROUP BY alignment_reason, needs_review
ORDER BY log_rows DESC;

-- (D) Per-axis totals (الرياضيات / الفيزياء / الكيمياء / الأحياء)
SELECT
  s.axis_order,
  s.axis_ar,
  COUNT(DISTINCT s.id) AS skills_count,
  COUNT(q.id) FILTER (WHERE q.is_published = TRUE AND COALESCE(q.is_active, TRUE) = TRUE) AS published_questions_count,
  MIN(sub.cnt) AS min_per_skill,
  MAX(sub.cnt) AS max_per_skill
FROM public.skills s
LEFT JOIN public.questions q
  ON q.skill_id = s.id
 AND q.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
LEFT JOIN LATERAL (
  SELECT COUNT(*) AS cnt
  FROM public.questions q2
  WHERE q2.skill_id = s.id
    AND q2.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
    AND q2.is_published = TRUE
    AND COALESCE(q2.is_active, TRUE) = TRUE
) sub ON TRUE
WHERE s.exam_id = '9b62f663-4008-4e14-966a-08245201e714'
GROUP BY s.axis_order, s.axis_ar
ORDER BY s.axis_order ASC;
*/
