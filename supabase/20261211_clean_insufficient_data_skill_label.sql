-- Clean any "(د)" answer-hint suffix from skill/lesson titles in Supabase
-- while keeping sufficiency judgment logic intact.

DO $$
BEGIN
  IF to_regclass('public.skills') IS NOT NULL THEN
    UPDATE public.skills
    SET title_ar = regexp_replace(
      regexp_replace(title_ar, '\s*[\(\（]\s*د\s*[\)\）]\s*', ' ', 'g'),
      '\s+', ' ', 'g'
    )
    WHERE title_ar ~ '[\(\（]\s*د\s*[\)\）]';
  END IF;

  IF to_regclass('public.lessons') IS NOT NULL THEN
    UPDATE public.lessons
    SET title_ar = regexp_replace(
      regexp_replace(title_ar, '\s*[\(\（]\s*د\s*[\)\）]\s*', ' ', 'g'),
      '\s+', ' ', 'g'
    )
    WHERE title_ar ~ '[\(\（]\s*د\s*[\)\）]';
  END IF;
END $$;

SELECT id, title_ar
FROM public.skills
WHERE title_ar ILIKE '%معطيات%' OR title_ar ILIKE '%كفاية%';