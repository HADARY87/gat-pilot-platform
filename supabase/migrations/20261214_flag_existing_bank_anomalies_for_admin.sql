BEGIN;

-- Safe non-destructive flagging of existing bank anomalies for Admin review
-- Never deletes questions or student attempts; never exposes review info to students.
DO $$
DECLARE
  v_has_skill_id BOOLEAN;
  v_has_exam_id BOOLEAN;
  v_has_section BOOLEAN;
  v_has_lang BOOLEAN;
  v_has_active BOOLEAN;
BEGIN
  IF to_regclass('public.questions') IS NULL THEN
    RETURN;
  END IF;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'questions' AND column_name = 'skill_id'
  ) INTO v_has_skill_id;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'questions' AND column_name = 'exam_id'
  ) INTO v_has_exam_id;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'questions' AND column_name = 'section'
  ) INTO v_has_section;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'questions' AND column_name = 'language'
  ) INTO v_has_lang;

  SELECT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'questions' AND column_name = 'is_active'
  ) INTO v_has_active;

  -- Flag questions with duplicate normalized options
  WITH norm_per_q AS (
    SELECT
      q.id,
      elem.opt_norm,
      COUNT(*) AS cnt
    FROM public.questions q
    CROSS JOIN LATERAL (
      SELECT public.normalize_question_option_text(
        CASE
          WHEN jsonb_typeof(to_jsonb(q.options)) = 'array' THEN
            COALESCE(
              val.value->>'text',
              val.value->>'label',
              val.value->>'value',
              trim(both '"' from val.value::text)
            )
          ELSE trim(both '{}' from to_jsonb(q.options)::text)
        END
      ) AS opt_norm
      FROM jsonb_array_elements(
        CASE
          WHEN jsonb_typeof(to_jsonb(q.options)) = 'array' THEN to_jsonb(q.options)
          ELSE '[]'::jsonb
        END
      ) AS val(value)
    ) AS elem
    WHERE elem.opt_norm <> ''
    GROUP BY q.id, elem.opt_norm
    HAVING COUNT(*) > 1
  ),
  flagged_opts AS (
    SELECT DISTINCT id FROM norm_per_q
  )
  UPDATE public.questions q
  SET
    needs_admin_review = TRUE,
    escalated_at = COALESCE(q.escalated_at, NOW()),
    internal_audit_note = CASE
      WHEN COALESCE(q.internal_audit_note, '') = '' THEN 'DUPLICATE_OPTION: duplicate normalized option detected in audit'
      WHEN q.internal_audit_note NOT LIKE '%DUPLICATE_OPTION%' THEN q.internal_audit_note || ' | DUPLICATE_OPTION'
      ELSE q.internal_audit_note
    END
  FROM flagged_opts f
  WHERE q.id = f.id;

  -- Flag duplicate normalized question stem + options hash (keeps earliest created_at/id as primary)
  WITH ranked_dups AS (
    SELECT
      q.id,
      public.normalize_question_option_text(
        COALESCE(
          to_jsonb(q)->>'stem_ar',
          to_jsonb(q)->>'question_ar',
          to_jsonb(q)->>'prompt_ar',
          to_jsonb(q)->>'body_ar',
          to_jsonb(q)->>'question_text',
          ''
        )
      ) AS norm_stem,
      ROW_NUMBER() OVER (
        PARTITION BY public.normalize_question_option_text(
          COALESCE(
            to_jsonb(q)->>'stem_ar',
            to_jsonb(q)->>'question_ar',
            to_jsonb(q)->>'prompt_ar',
            to_jsonb(q)->>'body_ar',
            to_jsonb(q)->>'question_text',
            ''
          )
        )
        ORDER BY q.created_at NULLS LAST, q.id
      ) AS rn
    FROM public.questions q
  ),
  dup_targets AS (
    SELECT id
    FROM ranked_dups
    WHERE norm_stem <> '' AND rn > 1
  )
  UPDATE public.questions q
  SET
    needs_admin_review = TRUE,
    escalated_at = COALESCE(q.escalated_at, NOW()),
    internal_audit_note = CASE
      WHEN COALESCE(q.internal_audit_note, '') = '' THEN 'DUPLICATE_QUESTION: duplicate normalized question stem detected'
      WHEN q.internal_audit_note NOT LIKE '%DUPLICATE_QUESTION%' THEN q.internal_audit_note || ' | DUPLICATE_QUESTION'
      ELSE q.internal_audit_note
    END
  FROM dup_targets d
  WHERE q.id = d.id;

  -- Flag STEP questions containing Arabic script in stem/options when language/skill indicates STEP
  IF v_has_skill_id AND to_regclass('public.skills') IS NOT NULL THEN
    WITH step_ar AS (
      SELECT q.id
      FROM public.questions q
      JOIN public.skills s ON s.id = q.skill_id
      WHERE (s.slug ILIKE 'step-%' OR COALESCE(to_jsonb(q)->>'exam_code', '') ILIKE '%STEP%')
        AND COALESCE(
          to_jsonb(q)->>'stem_ar',
          to_jsonb(q)->>'question_ar',
          to_jsonb(q)->>'prompt_ar',
          to_jsonb(q)->>'question_text',
          ''
        ) ~ '[\u0600-\u06FF]'
    )
    UPDATE public.questions q
    SET
      needs_admin_review = TRUE,
      escalated_at = COALESCE(q.escalated_at, NOW()),
      internal_audit_note = CASE
        WHEN COALESCE(q.internal_audit_note, '') = '' THEN 'CROSS_EXAM_MISMATCH: Arabic text in STEP question'
        WHEN q.internal_audit_note NOT LIKE '%CROSS_EXAM_MISMATCH%' THEN q.internal_audit_note || ' | CROSS_EXAM_MISMATCH'
        ELSE q.internal_audit_note
      END
    FROM step_ar sa
    WHERE q.id = sa.id;
  END IF;
END
$$;

COMMIT;
