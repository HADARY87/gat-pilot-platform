import { supabase } from '../lib/supabaseClient';

export type AgentAuditSeverity = 'blocker' | 'warn';
export type AgentAuditStatus = 'open' | 'resolved';

export interface AgentAuditReport {
  id: string;
  agent_role: string;
  severity: AgentAuditSeverity;
  batch_id: string | null;
  skill_id: string | null;
  concept_id: string | null;
  summary: string;
  details: Record<string, unknown>;
  status: AgentAuditStatus;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
}

export async function listOpenAgentAuditReports(limit = 50): Promise<AgentAuditReport[]> {
  const { data, error } = await supabase
    .from('agent_audit_reports')
    .select(
      'id, agent_role, severity, batch_id, skill_id, concept_id, summary, details, status, created_at, resolved_at, resolved_by'
    )
    .eq('status', 'open')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    throw error;
  }

  return (data ?? []) as AgentAuditReport[];
}

export async function resolveAgentAuditReport(reportId: string): Promise<AgentAuditReport | null> {
  if (!reportId) return null;

  const { data, error } = await supabase.rpc('resolve_agent_audit_report', {
    p_report_id: reportId,
  });

  if (error) {
    throw error;
  }

  return (data as AgentAuditReport | null) ?? null;
}