import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Exam, UUID } from '../../types/domain';
import { examService } from '../../services';
import {
  grantManualSubscriptionForAdmin,
  isShortExplanationAuditFinding,
  listAdminUsersAndRoles,
  listSubscriptionPlansForAdmin,
  listUnresolvedAuditFindings,
  runQuestionQualityAuditNow,
  setAdminUserRole,
} from '../../services/adminSuite.service';
import {
  analyzeQuestionFaults,
  ISSUE_LABELS,
  isStepExamRecord,
  normalizeStemForDuplicateCheck,
  readQuestionFields,
  type QuestionIssueType,
} from './QuestionIssuesWorkbench';

interface AuditSuiteProps {
  activeExam: Exam | null;
  onOpenQuestionForManualFix: (questionId: UUID, findingId: UUID | null) => void;
}

interface AuditDisplayItem {
  key: string;
  question_id: UUID;
  finding_id: UUID | null;
  issue_type: string;
  issue_detail: string;
  stem_preview?: string;
}

const AUDIT_CORE_ISSUE_TYPES = new Set<Exclude<QuestionIssueType, 'all'>>([
  'missing_explanation',
  'missing_passage',
  'wrong_solution',
  'illogical_question',
  'duplicate_question',
  'step_non_english_or_quant',
  'incomplete_question_or_options',
  'invalid_correct_option',
]);

export function AuditAndAdminSuitePanel({ activeExam, onOpenQuestionForManualFix }: AuditSuiteProps) {
  const queryClient = useQueryClient();
  const [runningAudit, setRunningAudit] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [grantDays, setGrantDays] = useState<number>(30);
  const [grantNote, setGrantNote] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const hasRealExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const activeExamId = hasRealExamId ? activeExam!.id : null;

  const findingsQuery = useQuery({
    queryKey: ['admin-question-audit-findings', activeExamId ?? 'none'],
    queryFn: () => listUnresolvedAuditFindings(activeExamId),
    enabled: Boolean(activeExamId),
  });

  const examQuestionsQuery = useQuery({
    queryKey: ['admin-questions', activeExamId],
    queryFn: () => examService.listAdminQuestions(activeExamId!),
    enabled: Boolean(activeExamId),
  });

  const usersQuery = useQuery({
    queryKey: ['admin-users-roles', userSearch],
    queryFn: () => listAdminUsersAndRoles(userSearch),
  });

  const plansQuery = useQuery({
    queryKey: ['admin-subscription-plans'],
    queryFn: listSubscriptionPlansForAdmin,
  });

  async function handleRunAuditNow() {
    setRunningAudit(true);
    setActionMsg(null);
    try {
      await runQuestionQualityAuditNow('manual_admin_trigger');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-question-audit-findings'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-questions'] }),
      ]);
      await Promise.all([findingsQuery.refetch(), examQuestionsQuery.refetch()]);
      const examLabel = activeExam?.title_ar ? ` (${activeExam.title_ar})` : '';
      setActionMsg(`تم تشغيل فحص جودة الأسئلة وتحديث قائمة الأخطاء${examLabel} بنجاح.`);
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'تعذر تشغيل الفحص.');
    } finally {
      setRunningAudit(false);
    }
  }

  async function handleRoleChange(targetUserId: UUID, newRole: string) {
    setActionMsg(null);
    try {
      await setAdminUserRole(targetUserId, newRole);
      await queryClient.invalidateQueries({ queryKey: ['admin-users-roles'] });
      setActionMsg('تم تحديث دور المستخدم وتسجيل الإجراء في سجل التدقيق.');
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'تعذر تحديث الدور.');
    }
  }

  async function handleGrantSubscription() {
    if (!selectedUserId || !selectedPlanId) {
      setActionMsg('اختر المستخدم والباقة أولاً.');
      return;
    }
    setActionMsg(null);
    try {
      await grantManualSubscriptionForAdmin({
        userId: selectedUserId as UUID,
        planId: selectedPlanId as UUID,
        days: grantDays,
        note: grantNote,
      });
      setActionMsg('تم منح / تمديد الاشتراك يدوياً بنجاح.');
    } catch (e) {
      setActionMsg(e instanceof Error ? e.message : 'تعذر منح الاشتراك.');
    }
  }

  const auditItems = useMemo<AuditDisplayItem[]>(() => {
    if (!activeExamId) return [];

    const examQuestions = examQuestionsQuery.data ?? [];
    const questionById = new Map(examQuestions.map((q) => [q.id, q]));
    const dbFindings = (findingsQuery.data ?? []).filter((f) => {
      if (isShortExplanationAuditFinding(f)) return false;
      if (examQuestions.length > 0 && !questionById.has(f.question_id)) return false;
      return true;
    });

    const items: AuditDisplayItem[] = [];
    const dbQuestionIds = new Set<UUID>();

    for (const f of dbFindings) {
      dbQuestionIds.add(f.question_id);
      const q = questionById.get(f.question_id);
      const stemPreview = q ? readQuestionFields(q).stem.trim().slice(0, 120) : undefined;
      items.push({
        key: `db:${f.id}`,
        question_id: f.question_id,
        finding_id: f.id,
        issue_type: f.issue_type,
        issue_detail: f.issue_detail,
        stem_preview: stemPreview,
      });
    }

    const isStep = isStepExamRecord(activeExam);
    const duplicateStemCounts = new Map<string, number>();
    for (const q of examQuestions) {
      const norm = normalizeStemForDuplicateCheck(readQuestionFields(q).stem);
      if (norm) {
        duplicateStemCounts.set(norm, (duplicateStemCounts.get(norm) ?? 0) + 1);
      }
    }

    for (const q of examQuestions) {
      if (dbQuestionIds.has(q.id)) continue;
      const analysis = analyzeQuestionFaults(q, duplicateStemCounts, isStep);
      const coreIssues = analysis.issues.filter((issue) => AUDIT_CORE_ISSUE_TYPES.has(issue));
      if (coreIssues.length === 0) continue;

      const primaryIssue = coreIssues[0];
      const relevantTargets = analysis.fieldTargets.filter(
        (t) => t.field !== 'quick_trick' && t.field !== 'distractors'
      );
      const detailText =
        relevantTargets.map((t) => t.reason).join(' • ') || ISSUE_LABELS[primaryIssue];
      const stemPreview = readQuestionFields(q).stem.trim().slice(0, 120);

      items.push({
        key: `live:${q.id}`,
        question_id: q.id,
        finding_id: null,
        issue_type: coreIssues.map((issue) => ISSUE_LABELS[issue] ?? issue).join('، '),
        issue_detail: detailText,
        stem_preview: stemPreview,
      });
    }

    return items;
  }, [activeExam, activeExamId, examQuestionsQuery.data, findingsQuery.data]);

  const isLoadingFindings =
    Boolean(activeExamId) && (findingsQuery.isLoading || examQuestionsQuery.isLoading);

  return (
    <div className="space-y-6" dir="rtl">
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-amber-950">الفحص التلقائي لأخطاء الأسئلة (كل 3 أيام — الساعة 15:24 بتوقيت السعودية / 12:24 UTC)</h3>
          <p className="text-sm text-amber-900">
            الاختبار المحدد: <strong>{activeExam?.title_ar ?? '—'}</strong> — الأخطاء غير المعالجة حالياً:{' '}
            <strong>{auditItems.length}</strong> — أول فحص مجدول اليوم 14 ديسمبر 2026 الساعة 15:24 بتوقيت السعودية.
          </p>
        </div>
        <button type="button" onClick={handleRunAuditNow} disabled={runningAudit || !activeExamId} className="px-4 py-2 rounded-lg bg-amber-700 text-white text-sm font-medium disabled:opacity-50">
          {runningAudit ? 'جارٍ الفحص...' : 'تشغيل فحص فوري الآن'}
        </button>
      </div>
      {actionMsg && <div className="rounded-lg border border-slate-300 bg-white p-3 text-sm text-slate-900">{actionMsg}</div>}
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-bold text-slate-900">الأسئلة المكتشفة بها أخطاء (تعديل يدوي ورفع مباشر)</h4>
          {activeExam?.title_ar && (
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {activeExam.title_ar}
            </span>
          )}
        </div>
        {isLoadingFindings ? (
          <p className="text-sm text-slate-600">جارٍ تحميل نتائج الفحص للاختبار المحدد...</p>
        ) : auditItems.length === 0 ? (
          <p className="text-sm text-slate-600">لا توجد أخطاء غير محلولة حالياً في سجل الفحص لهذا الاختبار.</p>
        ) : (
          <div className="space-y-2">
            {auditItems.map((f) => (
              <div key={f.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm">
                <div className="space-y-1">
                  <div>
                    <span className="font-semibold text-rose-700">[{f.issue_type}]</span>{' '}
                    <span>{f.issue_detail}</span>
                  </div>
                  {f.stem_preview && (
                    <div className="text-xs text-slate-600 line-clamp-1">{f.stem_preview}</div>
                  )}
                  <div className="text-xs text-slate-500">Question ID: {f.question_id}</div>
                </div>
                <button type="button" onClick={() => onOpenQuestionForManualFix(f.question_id, f.finding_id)} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-medium">
                  تعديل ورفع السؤال
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <h4 className="font-bold text-slate-900">إدارة المستخدمين والأدوار والصلاحيات</h4>
        <input type="text" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="ابحث بالاسم أو الدور أو المعرّف..." className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {(usersQuery.data ?? []).map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 p-2.5 text-sm">
              <div>
                <span className="font-semibold">{u.full_name || 'بدون اسم'}</span> <span className="text-xs text-slate-500">({u.id})</span>
              </div>
              <select value={u.role} onChange={(e) => void handleRoleChange(u.id, e.target.value)} className="rounded border border-slate-300 px-2 py-1 text-xs">
                <option value="student">student</option>
                <option value="content_editor">content_editor</option>
                <option value="moderator">moderator</option>
                <option value="admin">admin</option>
              </select>
            </div>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
        <h4 className="font-bold text-slate-900">منح أو تمديد اشتراك يدوياً</h4>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <input type="text" value={selectedUserId} onChange={(e) => setSelectedUserId(e.target.value)} placeholder="معرّف المستخدم (UUID)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <select value={selectedPlanId} onChange={(e) => setSelectedPlanId(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm">
            <option value="">اختر الباقة</option>
            {(plansQuery.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.title_ar} ({p.duration_days} يوم)</option>
            ))}
          </select>
          <input type="number" min={1} value={grantDays} onChange={(e) => setGrantDays(Number(e.target.value) || 30)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button type="button" onClick={() => void handleGrantSubscription()} className="rounded-lg bg-slate-900 text-white px-4 py-2 text-sm font-medium">منح / تمديد الاشتراك</button>
        </div>
        <input type="text" value={grantNote} onChange={(e) => setGrantNote(e.target.value)} placeholder="ملاحظة / مرجع العملية (اختياري)" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
      </div>
    </div>
  );
}
