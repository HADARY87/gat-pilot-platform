-- 1) Audit concept_id values before enforcing foreign key to tahsili_concepts(slug)
SELECT q.concept_id, COUNT(*) AS rows_count
FROM public.questions q
LEFT JOIN public.tahsili_concepts c ON c.slug = q.concept_id
WHERE q.concept_id IS NOT NULL
  AND q.concept_id <> ''
  AND c.slug IS NULL
GROUP BY q.concept_id
ORDER BY rows_count DESC;

-- 2) Verify production trigger trg_01_questions_normalize_and_guard '$' balance check on option_a..d
SELECT tgname, tgenabled, pg_get_triggerdef(oid) AS trigger_def
FROM pg_trigger
WHERE tgrelid = 'public.questions'::regclass
  AND tgname = 'trg_01_questions_normalize_and_guard';

SELECT prosrc
FROM pg_proc
WHERE proname = 'trg_01_questions_normalize_and_guard';

SELECT id, option_a, option_b, option_c, option_d
FROM public.questions
WHERE retired_at IS NULL
  AND (
    ((length(coalesce(option_a, '')) - length(replace(coalesce(option_a, ''), '$', ''))) % 2 <> 0) OR
    ((length(coalesce(option_b, '')) - length(replace(coalesce(option_b, ''), '$', ''))) % 2 <> 0) OR
    ((length(coalesce(option_c, '')) - length(replace(coalesce(option_c, ''), '$', ''))) % 2 <> 0) OR
    ((length(coalesce(option_d, '')) - length(replace(coalesce(option_d, ''), '$', ''))) % 2 <> 0)
  );