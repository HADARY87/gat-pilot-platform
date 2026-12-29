-- ============================================================================
-- Migration: 20261229_restrict_questions_skill_fk_and_archive.sql
-- Purpose:
--   1. Replace any ON DELETE CASCADE FK from public.questions(skill_id) to
--      public.skills(id) with ON DELETE RESTRICT so deleting a skill can never
--      silently cascade-delete question bank rows.
--   2. Add additive is_active / archived_at columns on public.skills so skills
--      are archived instead of deleted.
-- Idempotent & non-destructive: zero existing rows are modified or deleted.
-- ============================================================================

DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT
      c.conname,
      c.confdeltype
    FROM pg_constraint c
    JOIN pg_class src ON src.oid = c.conrelid
    JOIN pg_namespace src_ns ON src_ns.oid = src.relnamespace
    JOIN pg_class tgt ON tgt.oid = c.confrelid
    JOIN pg_namespace tgt_ns ON tgt_ns.oid = tgt.relnamespace
    JOIN pg_attribute att ON att.attrelid = src.oid AND att.attnum = ANY(c.conkey)
    WHERE c.contype = 'f'
      AND src_ns.nspname = 'public'
      AND src.relname = 'questions'
      AND tgt_ns.nspname = 'public'
      AND tgt.relname = 'skills'
      AND att.attname = 'skill_id'
  LOOP
    IF v_con.confdeltype <> 'r' THEN
      EXECUTE format('ALTER TABLE public.questions DROP CONSTRAINT %I', v_con.conname);
      EXECUTE 'ALTER TABLE public.questions ADD CONSTRAINT questions_skill_id_fkey FOREIGN KEY (skill_id) REFERENCES public.skills(id) ON DELETE RESTRICT';
    END IF;
  END LOOP;
END $$;

-- Ensure additive archive flags exist on public.skills (archive instead of delete)
ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE public.skills
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ NULL;

-- Verification query (read-only) for migration confirmation:
-- SELECT conname, confdeltype FROM pg_constraint WHERE conname = 'questions_skill_id_fkey';
-- Expected confdeltype = 'r' (RESTRICT).
