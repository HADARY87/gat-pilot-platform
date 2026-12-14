BEGIN;

-- 1. Columns on public.questions for internal audit & admin escalation (no auto-hide, no student display)
ALTER TABLE public.questions
  ADD COLUMN IF NOT EXISTS target_seconds INTEGER DEFAULT 60,
  ADD COLUMN IF NOT EXISTS open_report_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS needs_admin_review BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS internal_audit_note TEXT;

-- 2. Normalize text helper for duplicate-option check
CREATE OR REPLACE FUNCTION public.normalize_question_option_text(p_val TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT regexp_replace(
    regexp_replace(
      lower(
        translate(
          regexp_replace(COALESCE(p_val, ''), '[\u064B-\u065F\u0670]', '', 'g'),
          'أإآىة',
          'ااايه'
        )
      ),
      '[^[:alnum:]]+',
      ' ',
      'g'
    ),
    '\s+',
    ' ',
    'g'
  );
$$;

-- 3. Trigger function to block new/updated questions with duplicate normalized options or missing skill/difficulty/target_seconds
CREATE OR REPLACE FUNCTION public.validate_question_quality_guard()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_opts TEXT[];
  v_norm_opts TEXT[];
  v_raw_count INTEGER;
  v_distinct_count INTEGER;
  v_opt_json JSONB;
  v_item JSONB;
BEGIN
  IF NEW.skill_id IS NULL THEN
    RAISE EXCEPTION 'QUESTION_QUALITY_VIOLATION: skill_id is required';
  END IF;

  IF NEW.difficulty IS NULL OR NEW.difficulty NOT IN (1, 2, 3) THEN
    RAISE EXCEPTION 'QUESTION_QUALITY_VIOLATION: difficulty must be 1, 2, or 3';
  END IF;

  IF COALESCE(NEW.target_seconds, 0) <= 0 THEN
    RAISE EXCEPTION 'QUESTION_QUALITY_VIOLATION: target_seconds must be greater than 0';
  END IF;

  -- Extract option texts from JSONB/JSON/text[] safely without assuming one rigid schema
  v_opts := ARRAY[]::TEXT[];
  IF NEW.options IS NOT NULL THEN
    IF pg_typeof(NEW.options)::text = 'jsonb' THEN
      v_opt_json := NEW.options::jsonb;
      IF jsonb_typeof(v_opt_json) = 'array' THEN
        FOR v_item IN SELECT value FROM jsonb_array_elements(v_opt_json)
        LOOP
          IF jsonb_typeof(v_item) = 'object' THEN
            v_opts := array_append(v_opts, COALESCE(v_item->>'text', v_item->>'label', v_item->>'value', v_item::text));
          ELSE
            v_opts := array_append(v_opts, trim(both '"' from v_item::text));
          END IF;
        END LOOP;
      END IF;
    ELSE
      SELECT COALESCE(array_agg(trim(x)), ARRAY[]::TEXT[])
      INTO v_opts
      FROM unnest(string_to_array(trim(both '{}' from NEW.options::text), ',')) AS x;
    END IF;
  END IF;

  v_raw_count := COALESCE(array_length(v_opts, 1), 0);
  IF v_raw_count < 2 THEN
    RAISE EXCEPTION 'QUESTION_QUALITY_VIOLATION: at least 2 options are required';
  END IF;

  SELECT ARRAY_AGG(norm_txt)
  INTO v_norm_opts
  FROM (
    SELECT DISTINCT public.normalize_question_option_text(o) AS norm_txt
    FROM unnest(v_opts) AS o
    WHERE public.normalize_question_option_text(o) <> ''
  ) sub;

  v_distinct_count := COALESCE(array_length(v_norm_opts, 1), 0);
  IF v_distinct_count < v_raw_count THEN
    RAISE EXCEPTION 'QUESTION_QUALITY_VIOLATION: duplicate options detected after normalization';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_question_quality_guard ON public.questions;
CREATE TRIGGER trg_validate_question_quality_guard
  BEFORE INSERT OR UPDATE OF options, skill_id, difficulty, target_seconds
  ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_question_quality_guard();

-- 4. Escalate to Admin when >= 3 distinct reports hit a question (never auto-hide from students)
CREATE OR REPLACE FUNCTION public.escalate_question_reports_to_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_qid UUID;
  v_distinct_reporters INTEGER;
BEGIN
  v_qid := COALESCE(NEW.question_id, OLD.question_id);
  IF v_qid IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  SELECT COUNT(DISTINCT COALESCE(user_id::text, reporter_id::text, id::text))
  INTO v_distinct_reporters
  FROM public.question_reports
  WHERE question_id = v_qid;

  UPDATE public.questions
  SET
    open_report_count = v_distinct_reporters,
    needs_admin_review = CASE WHEN v_distinct_reporters >= 3 THEN TRUE ELSE needs_admin_review END,
    escalated_at = CASE WHEN v_distinct_reporters >= 3 AND escalated_at IS NULL THEN NOW() ELSE escalated_at END
  WHERE id = v_qid;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.question_reports') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_escalate_question_reports_to_admin ON public.question_reports;
    CREATE TRIGGER trg_escalate_question_reports_to_admin
      AFTER INSERT OR UPDATE OR DELETE
      ON public.question_reports
      FOR EACH ROW
      EXECUTE FUNCTION public.escalate_question_reports_to_admin();
  END IF;
END
$$;

COMMIT;
