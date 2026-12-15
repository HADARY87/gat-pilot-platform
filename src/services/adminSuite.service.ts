import { supabase } from '../lib/supabaseClient';
import type { UUID } from '../types/domain';

export interface AuditFindingRecord {
  id: UUID;
  run_id: UUID;
  question_id: UUID;
  issue_type: string;
  severity: string;
  issue_detail: string;
  is_resolved: boolean;
  created_at: string;
}

export interface UserRoleRecord {
  id: UUID;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface SubscriptionPlanRecord {
  id: UUID;
  title_ar: string;
  duration_days: number;
}

export function isShortExplanationAuditFinding(finding: {
  issue_type?: string | null;
  issue_detail?: string | null;
}): boolean {
  const typeNorm = String(finding.issue_type ?? '').trim().toLowerCase();
  const detailNorm = String(finding.issue_detail ?? '').trim();
  if (typeNorm === 'short_explanation' || typeNorm.includes('short_exp')) {
    return true;
  }
  return /قصير\s*جد[ااً]|شرح\s*قصير/i.test(detailNorm);
}

export async function listUnresolvedAuditFindings(examId?: UUID | null): Promise<AuditFindingRecord[]> {
  const hasRealExamId = Boolean(examId && !examId.startsWith('fallback-'));
  let query = supabase
    .from('question_audit_findings')
    .select(
      hasRealExamId
        ? 'id, run_id, question_id, issue_type, severity, issue_detail, is_resolved, created_at, questions!inner(exam_id)'
        : 'id, run_id, question_id, issue_type, severity, issue_detail, is_resolved, created_at'
    )
    .eq('is_resolved', false)
    .order('created_at', { ascending: false })
    .limit(200);

  if (hasRealExamId && examId) {
    query = query.eq('questions.exam_id', examId);
  }

  const { data, error } = await query;
  if (error) throw error;
  return ((data ?? []) as unknown as AuditFindingRecord[]).filter(
    (item) => !isShortExplanationAuditFinding(item)
  );
}

export async function runQuestionQualityAuditNow(triggerSource = 'manual_admin_trigger'): Promise<void> {
  const { error } = await supabase.rpc('run_question_quality_audit', {
    p_trigger_source: triggerSource,
  });
  if (error) throw error;
}

export async function resolveAuditFindingById(findingId: UUID): Promise<void> {
  const { error } = await supabase.rpc('admin_resolve_audit_finding', {
    p_finding_id: findingId,
  });
  if (error) throw error;
}

export async function listAdminUsersAndRoles(search?: string): Promise<UserRoleRecord[]> {
  const { data, error } = await supabase.rpc('admin_list_users_and_roles', {
    p_search: search?.trim() || null,
  });
  if (error) return [];
  return (data ?? []) as UserRoleRecord[];
}

export async function setAdminUserRole(targetUserId: UUID, newRole: string): Promise<void> {
  const { error } = await supabase.rpc('admin_set_user_role', {
    p_target_user_id: targetUserId,
    p_new_role: newRole,
  });
  if (error) throw error;
}

export async function listSubscriptionPlansForAdmin(): Promise<SubscriptionPlanRecord[]> {
  const { data, error } = await supabase
    .from('plans')
    .select('id, title_ar, duration_days')
    .order('created_at', { ascending: false });
  if (error) return [];
  return (data ?? []) as SubscriptionPlanRecord[];
}

export async function grantManualSubscriptionForAdmin(params: {
  userId: UUID;
  planId: UUID;
  days: number;
  note?: string;
}): Promise<void> {
  const { error } = await supabase.rpc('admin_grant_or_extend_subscription', {
    p_user_id: params.userId,
    p_plan_id: params.planId,
    p_days: params.days,
    p_note: params.note?.trim() || 'MANUAL_ADMIN_GRANT',
  });
  if (error) throw error;
}

export async function getQuestionByIdForAdminEdit(questionId: UUID): Promise<Record<string, unknown> | null> {
  const cleanId = String(questionId ?? '').trim();
  if (!cleanId) {
    throw new Error('معرّف السؤال فارغ.');
  }
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData?.session) {
    throw new Error('انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول بحساب المشرف ثم إعادة المحاولة.');
  }
  const { data, error } = await supabase
    .from('questions')
    .select('*')
    .eq('id', cleanId)
    .maybeSingle();
  if (error) {
    throw new Error(error.message || 'تعذّر قراءة السؤال من قاعدة البيانات.');
  }
  return (data as Record<string, unknown> | null) ?? null;
}
