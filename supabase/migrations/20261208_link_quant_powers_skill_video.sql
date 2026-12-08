-- ============================================================================
-- Migration: Link video-factory skill video «quant-powers» (Cloudflare R2 MP4)
-- Idempotent: safe to re-run. Paste into Supabase SQL Editor and click Run.
--
-- Source : video-factory/out/quant-powers.mp4 (720x720, 59.25s, H.264/AAC, 1.74 MB)
-- R2 key : videos/skills/quant-powers.mp4  (Cache-Control: public, max-age=31536000, immutable)
-- ============================================================================

BEGIN;

-- 1) Ensure the GAT quant skill «الأسس والقوى» exists (slug: quant-powers)
INSERT INTO public.skills (exam_id, section_id, slug, title_ar, target_time_sec)
SELECT s.exam_id, s.id, 'quant-powers', 'الأسس والقوى', 45
FROM public.sections s
JOIN public.exams e ON e.id = s.exam_id
WHERE e.slug = 'gat' AND s.slug = 'quant'
ON CONFLICT (section_id, slug) DO NOTHING;

-- 2) Attach the R2 MP4 to the skill (all questions of this skill inherit it automatically)
UPDATE public.skills sk
SET video_url          = 'https://pub-e5a38e70269e406893e6500fa83a298e.r2.dev/videos/skills/quant-powers.mp4',
    video_start_sec    = 0,
    video_end_sec      = NULL,
    video_duration_sec = 59,
    is_video_ready     = TRUE
FROM public.sections s
JOIN public.exams e ON e.id = s.exam_id
WHERE sk.section_id = s.id
  AND e.slug = 'gat'
  AND s.slug = 'quant'
  AND sk.slug = 'quant-powers';

COMMIT;

-- 3) Verify (expect exactly 1 row with is_video_ready = true)
SELECT sk.slug, sk.title_ar, sk.video_url, sk.video_duration_sec, sk.is_video_ready
FROM public.skills sk
WHERE sk.slug = 'quant-powers';
