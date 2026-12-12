-- Optional cleanup migration: remove parent report tables
DROP TABLE IF EXISTS public.parent_report_logs CASCADE;
DROP TABLE IF EXISTS public.parent_report_subscriptions CASCADE;
