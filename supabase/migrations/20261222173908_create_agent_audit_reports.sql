-- Agent audit reports for operational/content blockers & batch warnings
create table if not exists public.agent_audit_reports (
  id uuid primary key default gen_random_uuid(),
  agent_role text not null,
  severity text not null check (severity in ('blocker', 'warn')),
  batch_id text null,
  skill_id text null,
  concept_id text null,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz null,
  resolved_by uuid null references auth.users(id) on delete set null
);

create index if not exists idx_agent_audit_reports_open_created
  on public.agent_audit_reports (created_at desc)
  where status = 'open';

create index if not exists idx_agent_audit_reports_batch_skill
  on public.agent_audit_reports (batch_id, skill_id);

alter table public.agent_audit_reports enable row level security;

-- Adjust admin check to match your project's helper function/role claim if different
drop policy if exists agent_audit_reports_admin_all on public.agent_audit_reports;
create policy agent_audit_reports_admin_all
  on public.agent_audit_reports
  for all
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin', 'super_admin')
    )
  )
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = auth.uid()
        and p.role in ('admin', 'super_admin')
    )
  );

create or replace function public.resolve_agent_audit_report(p_report_id uuid)
returns public.agent_audit_reports
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_row public.agent_audit_reports;
begin
  update public.agent_audit_reports
  set
    status = 'resolved',
    resolved_at = now(),
    resolved_by = auth.uid()
  where id = p_report_id
    and status = 'open'
  returning * into v_row;

  return v_row;
end;
$$;