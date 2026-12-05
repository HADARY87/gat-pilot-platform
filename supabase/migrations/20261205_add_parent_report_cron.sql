-- ============================================================================
-- Phase 6: Automated Daily Parent Report (9:00 AM KSA / 06:00 UTC)
-- Tables: parent_report_subscriptions & parent_report_logs
-- Guardrail 1: UUID PKs on all tables
-- Security: RLS prevents students from disabling or deleting active lock
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.parent_report_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_name TEXT NOT NULL DEFAULT '',
  parent_whatsapp TEXT,
  parent_email TEXT,
  is_locked_by_parent BOOLEAN NOT NULL DEFAULT true,
  daily_send_hour_ksa INT NOT NULL DEFAULT 9 CHECK (daily_send_hour_ksa BETWEEN 0 AND 23),
  last_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id)
);

CREATE TABLE IF NOT EXISTS public.parent_report_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID REFERENCES public.parent_report_subscriptions(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_slug TEXT NOT NULL DEFAULT 'gat',
  period_hours INT NOT NULL DEFAULT 24,
  questions_solved INT NOT NULL DEFAULT 0,
  accuracy_pct INT NOT NULL DEFAULT 0,
  study_minutes INT NOT NULL DEFAULT 0,
  predicted_score INT NOT NULL DEFAULT 0,
  message_body TEXT NOT NULL DEFAULT '',
  delivery_channel TEXT NOT NULL DEFAULT 'whatsapp',
  delivery_status TEXT NOT NULL DEFAULT 'queued',
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_parent_report_subs_user
  ON public.parent_report_subscriptions (user_id);

CREATE INDEX IF NOT EXISTS idx_parent_report_logs_user_sent
  ON public.parent_report_logs (user_id, sent_at DESC);

ALTER TABLE public.parent_report_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_report_logs ENABLE ROW LEVEL SECURITY;

-- Subscriptions RLS: student can read, insert, and update contact details,
-- but CANNOT unlock (is_locked_by_parent must remain true) and CANNOT delete.
DROP POLICY IF EXISTS "Students can view own parent subscription" ON public.parent_report_subscriptions;
CREATE POLICY "Students can view own parent subscription"
  ON public.parent_report_subscriptions
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Students can create own parent subscription" ON public.parent_report_subscriptions;
CREATE POLICY "Students can create own parent subscription"
  ON public.parent_report_subscriptions
  FOR INSERT
  WITH CHECK (
    auth.uid() = user_id
    AND is_locked_by_parent = true
  );

DROP POLICY IF EXISTS "Students can update own parent contact while locked" ON public.parent_report_subscriptions;
CREATE POLICY "Students can update own parent contact while locked"
  ON public.parent_report_subscriptions
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND is_locked_by_parent = true
  );

-- Logs RLS: students can read their own delivery history (writes come from service-role Cron Worker)
DROP POLICY IF EXISTS "Students can view own parent report logs" ON public.parent_report_logs;
CREATE POLICY "Students can view own parent report logs"
  ON public.parent_report_logs
  FOR SELECT
  USING (auth.uid() = user_id);
