import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getDeepLinkParent, goBackOneStep } from '../../lib/backNavigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  PlusCircle,
  KeyRound,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Pencil,
  Search,
  Upload,
  Check,
  AlertTriangle,
  Copy,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { examService, subscriptionService } from '../../services';
import { translateDbErrorToArabic } from '../../lib/dbErrors';
import {
  listQuestionReportsForAdmin,
  subscribeToQuestionReportsInsert,
  verifyQuestionReportAndReward,
} from '../../services/practice.service';
import type {
  AdminQuestion,
  DifficultyLevel,
  DistractorExplanations,
  OptionKey,
  QuestionType,
  UUID,
} from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { ExamSwitcher } from '../../components/ExamSwitcher';
import { MathText } from '../../components/math/MathText';
import { useActiveExam } from '../../context/ActiveExamContext';
import { getQuestionByIdForAdminEdit, resolveAuditFindingById } from '../../services/adminSuite.service';
import { listOpenAgentAuditReports, resolveAgentAuditReport, type AgentAuditReport } from '../../services/agentAudit.service';

const QuickQuestionImporter = lazy(() =>
  import('./QuickQuestionImporter').then((m) => ({ default: m.QuickQuestionImporter }))
);
const AiContentStudioTab = lazy(() =>
  import('./AiContentStudioTab').then((m) => ({ default: m.AiContentStudioTab }))
);
const AuditAndAdminSuitePanel = lazy(() =>
  import('./AuditAndAdminSuitePanel').then((m) => ({ default: m.AuditAndAdminSuitePanel }))
);
const AdminPermissionsPanel = lazy(() =>
  import('./AdminPermissionsPanel').then((m) => ({ default: m.AdminPermissionsPanel }))
);
const QuestionIssuesWorkbench = lazy(() =>
  import('./QuestionIssuesWorkbench').then((m) => ({ default: m.QuestionIssuesWorkbench }))
);
type AdminTab = 'questions' | 'import' | 'ai_studio' | 'codes' | 'reports' | 'audit_suite' | 'issues_workbench' | 'permissions';
type PublishFilter = 'all' | 'published' | 'draft';

let pilotCodeFallbackState = 0x9e3779b9;

function nextPilotRandomByte(): number {
  if (
    typeof globalThis.crypto !== 'undefined' &&
    typeof globalThis.crypto.getRandomValues === 'function'
  ) {
    const buf = new Uint8Array(1);
    do {
      globalThis.crypto.getRandomValues(buf);
    } while (buf[0] >= 224);
    return buf[0];
  }
  pilotCodeFallbackState ^= pilotCodeFallbackState << 13;
  pilotCodeFallbackState ^= pilotCodeFallbackState >>> 17;
  pilotCodeFallbackState ^= pilotCodeFallbackState << 5;
  return (pilotCodeFallbackState >>> 0) & 0xff;
}

function generateRandomPilotCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const part = (len: number) =>
    Array.from({ length: len }, () => chars[nextPilotRandomByte() % chars.length]).join('');
  return `GAT-${part(4)}-${part(4)}`;
}

export function AdminPanelPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { activeExam: contextExam, setActiveExam } = useActiveExam();
  const [activeTab, setActiveTab] = useState<AdminTab>('questions');

  const [agentAuditReports, setAgentAuditReports] = useState<AgentAuditReport[]>([]);
  const [loadingAgentAudit, setLoadingAgentAudit] = useState(false);
  const [resolvingAuditId, setResolvingAuditId] = useState<string | null>(null);

  const loadAgentAuditReports = async () => {
    setLoadingAgentAudit(true);
    try {
      const rows = await listOpenAgentAuditReports(25);
      setAgentAuditReports(rows);
    } catch {
      // Keep panel usable if table or RLS is not yet applied
    } finally {
      setLoadingAgentAudit(false);
    }
  };

  const handleResolveAgentAudit = async (reportId: string) => {
    if (!reportId || resolvingAuditId) return;
    setResolvingAuditId(reportId);
    try {
      await resolveAgentAuditReport(reportId);
      setAgentAuditReports((prev) => prev.filter((r) => r.id !== reportId));
    } finally {
      setResolvingAuditId(null);
    }
  };

  useEffect(() => {
    void loadAgentAuditReports();
  }, []);
  const [publishFilter, setPublishFilter] = useState<PublishFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSkillId, setFilterSkillId] = useState<string>('all');
  const [visibleCount, setVisibleCount] = useState(40);
  const [publishingId, setPublishingId] = useState<UUID | null>(null);
  const [activeFindingId, setActiveFindingId] = useState<UUID | null>(null);
  const [workbenchFocusQuestionId, setWorkbenchFocusQuestionId] = useState<UUID | null>(null);
  const [workbenchFocusExamId, setWorkbenchFocusExamId] = useState<UUID | null>(null);


  // Exam & Catalog
  const examsQuery = useQuery({
    queryKey: ['admin-exams'],
    queryFn: () => examService.getActiveExams(),
  });
  const activeExam = useMemo(() => {
    const list = examsQuery.data ?? [];
    if (contextExam && !contextExam.id.startsWith('fallback-')) {
      const matched = list.find((e) => e.id === contextExam.id || e.slug === contextExam.slug);
      if (matched) return matched;
    }
    if (contextExam?.slug) {
      const bySlug = list.find((e) => e.slug === contextExam.slug);
      if (bySlug) return bySlug;
    }
    return list[0] ?? null;
  }, [examsQuery.data, contextExam]);

  const resolvedExam = activeExam ?? contextExam ?? null;

  const catalogQuery = useQuery({
    queryKey: ['admin-catalog', activeExam?.slug],
    queryFn: () => examService.getExamCatalog(activeExam!.slug),
    enabled: Boolean(activeExam?.slug),
  });

  const questionsQuery = useQuery({
    queryKey: ['admin-questions', activeExam?.id],
    queryFn: () => examService.listAdminQuestions(activeExam!.id),
    enabled: Boolean(activeExam?.id),
  });

  const plansQuery = useQuery({
    queryKey: ['admin-plans', activeExam?.id],
    queryFn: async () => {
      if (activeExam?.id) {
        const examPlans = await subscriptionService.getActivePlans(activeExam.id);
        if (examPlans.length > 0) {
          return examPlans;
        }
      }
      return subscriptionService.getActivePlans();
    },
  });

  const accessCodesQuery = useQuery({
    queryKey: ['admin-access-codes'],
    queryFn: () => subscriptionService.listAccessCodes(),
    enabled: activeTab === 'codes',
  });

  const [liveReportToast, setLiveReportToast] = useState<string | null>(null);
  const [verifyingReportId, setVerifyingReportId] = useState<string | null>(null);
  const [rewardDaysInput, setRewardDaysInput] = useState<number>(3);
  const [reportActionFeedback, setReportActionFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  async function handleVerifyAndGrantDays(reportId: string) {
    if (!reportId || verifyingReportId) return;
    const rewardDays =
      Number.isFinite(rewardDaysInput) && rewardDaysInput >= 1
        ? Math.round(rewardDaysInput)
        : 3;

    setReportActionFeedback(null);
    setVerifyingReportId(reportId);
    try {
      await verifyQuestionReportAndReward(reportId, rewardDays);

      setReportActionFeedback({
        type: 'success',
        text: `تم توثيق البلاغ #${reportId.slice(0, 8)} ومنح الطالب ${rewardDays} أيام مجانية بنجاح.`,
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-question-reports'] });
    } catch (err) {
      setReportActionFeedback({
        type: 'error',
        text: translateDbErrorToArabic(
          err instanceof Error ? err.message : '',
          'تعذّر توثيق البلاغ ومنح الأيام المجانية؛ يرجى المحاولة مرة أخرى.'
        ),
      });
    } finally {
      setVerifyingReportId(null);
    }
  }

  const reportsQuery = useQuery({
    queryKey: ['admin-question-reports'],
    queryFn: () => listQuestionReportsForAdmin(100),
  });

  useEffect(() => {
    return subscribeToQuestionReportsInsert((payload) => {
      const rec = (payload?.new ?? {}) as Record<string, unknown>;
      const qid = String(rec.question_id ?? '').slice(0, 8);
      const reason = String(rec.reason ?? rec.category ?? rec.details ?? 'بلاغ جديد من طالب');
      setLiveReportToast(
        qid
          ? "بلاغ جديد على السؤال #" + qid + " — " + reason
          : "وصل بلاغ جديد: " + reason
      );
      void queryClient.invalidateQueries({ queryKey: ['admin-question-reports'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
    });
  }, [queryClient]);

  // Question Form State
  const [editingQuestionId, setEditingQuestionId] = useState<UUID | null>(null);
  const [skillId, setSkillId] = useState<string>('');
  const [questionType, setQuestionType] = useState<QuestionType>('mcq');
  const [stemAr, setStemAr] = useState('');
  const [mediaRelPath, setMediaRelPath] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctOption, setCorrectOption] = useState<OptionKey>('A');
  const [targetTimeSec, setTargetTimeSec] = useState(45);
  const [difficultyLevel, setDifficultyLevel] = useState<DifficultyLevel>(2);
  const [explanationAr, setExplanationAr] = useState('');
  const [quickTrick, setQuickTrick] = useState('');
  const [distractorA, setDistractorA] = useState('');
  const [distractorB, setDistractorB] = useState('');
  const [distractorC, setDistractorC] = useState('');
  const [distractorD, setDistractorD] = useState('');
  const [qStatus, setQStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingQuestion, setIsSavingQuestion] = useState(false);

  // Access Code Form State
  const [codeValue, setCodeValue] = useState(() => generateRandomPilotCode());
  const [planId, setPlanId] = useState('');
  const [maxUses, setMaxUses] = useState(1);
  const [codeStatus, setCodeStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [isSavingCode, setIsSavingCode] = useState(false);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);

  const skills = catalogQuery.data?.skills ?? [];
  const selectedSkill = useMemo(
    () => skills.find((s) => s.id === skillId) ?? skills[0] ?? null,
    [skills, skillId]
  );

  function resetQuestionForm() {
    setEditingQuestionId(null);
    setStemAr('');
    setMediaRelPath('');
    setVideoUrl('');
    setOptionA('');
    setOptionB('');
    setOptionC('');
    setOptionD('');
    setCorrectOption('A');
    setTargetTimeSec(45);
    setDifficultyLevel(2);
    setExplanationAr('');
    setQuickTrick('');
    setDistractorA('');
    setDistractorB('');
    setDistractorC('');
    setDistractorD('');
  }

  function loadQuestionForEdit(q: AdminQuestion) {
    setEditingQuestionId(q.id);
    setSkillId(q.skill_id);
    setQuestionType(q.question_type);
    setStemAr(q.stem_ar);
    setMediaRelPath(q.media_rel_path ?? '');
    setVideoUrl(q.video_url ?? '');
    setOptionA(q.option_a);
    setOptionB(q.option_b);
    setOptionC(q.option_c);
    setOptionD(q.option_d);
    setCorrectOption(q.correct_option);
    setTargetTimeSec(q.target_time_sec);
    setDifficultyLevel(q.difficulty_level);
    setExplanationAr(q.explanation_ar);
    setQuickTrick(q.quick_trick ?? '');
    setDistractorA(q.distractor_explanations.A ?? '');
    setDistractorB(q.distractor_explanations.B ?? '');
    setDistractorC(q.distractor_explanations.C ?? '');
    setDistractorD(q.distractor_explanations.D ?? '');
    setQStatus(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeExam || !selectedSkill) return;

    setQStatus(null);
    setIsSavingQuestion(true);
    try {
      const distractors: DistractorExplanations = {};
      if (distractorA.trim()) distractors.A = distractorA.trim();
      if (distractorB.trim()) distractors.B = distractorB.trim();
      if (distractorC.trim()) distractors.C = distractorC.trim();
      if (distractorD.trim()) distractors.D = distractorD.trim();

      const payload = {
        exam_id: activeExam.id,
        section_id: selectedSkill.section_id,
        skill_id: selectedSkill.id,
        question_type: questionType,
        stem_ar: stemAr.trim(),
        media_rel_path: mediaRelPath.trim() || null,
        video_url: videoUrl.trim() || null,
        option_a: optionA.trim(),
        option_b: optionB.trim(),
        option_c: optionC.trim(),
        option_d: optionD.trim(),
        correct_option: correctOption,
        target_time_sec: targetTimeSec,
        difficulty_level: difficultyLevel,
        explanation_ar: explanationAr.trim(),
        quick_trick: quickTrick.trim() || null,
        distractor_explanations: distractors,
        is_diagnostic_eligible: true,
        is_published: true,
      };

      if (editingQuestionId) {
        await examService.updateAdminQuestion(editingQuestionId, payload);
        setQStatus({ type: 'success', text: 'تم تحديث السؤال بنجاح.' });
      } else {
        await examService.createAdminQuestion(payload);
        setQStatus({ type: 'success', text: 'تمت إضافة السؤال ونشره بنجاح.' });
      }

      if (activeFindingId) {
        await resolveAuditFindingById(activeFindingId);
        setActiveFindingId(null);
        await queryClient.invalidateQueries({ queryKey: ['admin-question-audit-findings'] });
      }
      resetQuestionForm();
      await queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
    } catch (err) {
      setQStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر حفظ السؤال.',
      });
    } finally {
      setIsSavingQuestion(false);
    }
  }

  async function handleCopyAccessCode(id: string, code: string) {
    try {
      if (!navigator?.clipboard?.writeText) {
        throw new Error('Clipboard unavailable');
      }
      await navigator.clipboard.writeText(code);
      setCopiedCodeId(id);
      window.setTimeout(() => {
        setCopiedCodeId((prev) => (prev === id ? null : prev));
      }, 2000);
    } catch {
      setCodeStatus({
        type: 'error',
        text: `تعذّر النسخ التلقائي؛ يمكنك نسخ الكود يدوياً: ${code}`,
      });
    }
  }

  async function handleCreateAccessCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const availablePlans = plansQuery.data ?? [];
    const targetPlanId = planId || availablePlans[0]?.id || '';
    if (!targetPlanId) {
      setCodeStatus({
        type: 'error',
        text: plansQuery.isError
          ? `تعذّر تحميل الباقات المتاحة: ${plansQuery.error instanceof Error ? plansQuery.error.message : 'خطأ في الاتصال بقاعدة البيانات.'}`
          : 'لا توجد باقة اشتراك نشطة لربط كود التفعيل بها حالياً؛ يرجى التحقق من جدول الباقات أو تحديث القائمة.',
      });
      return;
    }

    setCodeStatus(null);
    setIsSavingCode(true);
    try {
      const created = await subscriptionService.createAccessCode({
        code: codeValue.trim().toUpperCase(),
        plan_id: targetPlanId,
        max_uses: Math.max(1, maxUses),
      });
      setCodeStatus({
        type: 'success',
        text: `تم إنشاء كود التفعيل (${created.code}) بنجاح.`,
      });
      setCodeValue(generateRandomPilotCode());
      await queryClient.invalidateQueries({ queryKey: ['admin-access-codes'] });
    } catch (err) {
      setCodeStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر إنشاء رمز التفعيل.',
      });
    } finally {
      setIsSavingCode(false);
    }
  }

  async function handlePublishDraft(questionId: UUID) {
    setPublishingId(questionId);
    setQStatus(null);
    try {
      await examService.publishAdminQuestion(questionId);
      await queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
      setQStatus({ type: 'success', text: 'تم اعتماد السؤال ونشره للطلاب بنجاح.' });
    } catch (err) {
      setQStatus({
        type: 'error',
        text: err instanceof Error ? err.message : 'تعذّر نشر المسودة.',
      });
    } finally {
      setPublishingId(null);
    }
  }

  // Reset exam-specific form & filters when switching exams
  useEffect(() => {
    resetQuestionForm();
    setSkillId('');
    setFilterSkillId('all');
    setSearchQuery('');
    setVisibleCount(40);
    setPlanId('');
    setQStatus(null);
  }, [activeExam?.id]);

  const skillTitleById = useMemo(() => {
    const map: Record<string, string> = {};
    for (const sk of skills) {
      map[sk.id] = sk.title_ar;
    }
    return map;
  }, [skills]);

  const allQuestions = questionsQuery.data ?? [];
  const publishedCount = allQuestions.filter((q) => q.is_published).length;
  const draftCount = allQuestions.length - publishedCount;
  const filteredQuestions = useMemo(() => {
    const qNorm = searchQuery.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (publishFilter === 'published' && !q.is_published) return false;
      if (publishFilter === 'draft' && q.is_published) return false;
      if (filterSkillId !== 'all' && q.skill_id !== filterSkillId) return false;
      if (qNorm) {
        const hay = `${q.stem_ar} ${q.explanation_ar} ${q.quick_trick ?? ''} ${
          skillTitleById[q.skill_id] ?? ''
        }`.toLowerCase();
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });
  }, [allQuestions, publishFilter, filterSkillId, searchQuery, skillTitleById]);

  const visibleQuestions = useMemo(
    () => filteredQuestions.slice(0, visibleCount),
    [filteredQuestions, visibleCount]
  );

  return (
    <div className="min-h-dvh overflow-x-hidden bg-slate-50 text-slate-900">
      <section className="mb-6 rounded-2xl border border-amber-200/80 bg-amber-50/50 p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">بلاغات الوكلاء التشغيلية (المفتوحة)</h2>
            <p className="text-xs text-slate-600">يقرأ من <code dir="ltr">agent_audit_reports</code> ويعرض <code dir="ltr">status = 'open'</code> فقط.</p>
          </div>
          <button
            type="button"
            onClick={() => void loadAgentAuditReports()}
            disabled={loadingAgentAudit}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loadingAgentAudit ? 'جاري التحديث...' : 'تحديث'}
          </button>
        </div>
        {agentAuditReports.length === 0 ? (
          <p className="text-xs text-slate-500">لا توجد بلاغات تشغيلية مفتوحة حالياً.</p>
        ) : (
          <div className="space-y-2">
            {agentAuditReports.map((rep) => (
              <div key={rep.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className={rep.severity === 'blocker' ? 'rounded bg-rose-100 px-2 py-0.5 font-bold text-rose-800' : 'rounded bg-amber-100 px-2 py-0.5 font-bold text-amber-800'}>
                      {rep.severity}
                    </span>
                    <code dir="ltr" className="text-slate-700">{rep.agent_role}</code>
                    {rep.batch_id ? <code dir="ltr" className="text-slate-500">batch:{rep.batch_id}</code> : null}
                    {rep.skill_id ? <code dir="ltr" className="text-slate-500">skill:{rep.skill_id}</code> : null}
                  </div>
                  <p className="text-xs font-semibold text-slate-900">{rep.summary}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleResolveAgentAudit(rep.id)}
                  disabled={resolvingAuditId === rep.id}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  {resolvingAuditId === rep.id ? 'جاري الإغلاق...' : 'إغلاق البلاغ'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="ghost"
              size="sm"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => goBackOneStep(navigate, location, getDeepLinkParent(location.pathname))}
            >
              العودة
            </Button>
            <h1 className="text-sm font-bold text-slate-900 sm:text-base">لوحة إدارة المنصة</h1>
            <Badge variant="primary">مشرف</Badge>
            <ExamSwitcher
              selectedExamId={activeExam?.id}
              selectedExamSlug={activeExam?.slug}
              onSelectExam={setActiveExam}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('questions')}
              className={[
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'questions'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <BookOpen className="h-4 w-4" />
              <span>الأسئلة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className={[
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'import'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <Upload className="h-4 w-4" />
              <span>الاستيراد السريع (JSON / CSV)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ai_studio'}
              onClick={(e) => {
                e.stopPropagation();
                setActiveTab('ai_studio');
              }}
              className={[
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'ai_studio'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <Sparkles className="h-4 w-4" />
              <span>مصنع المحتوى والشروحات الذكية</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('codes')}
              className={[
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'codes'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <KeyRound className="h-4 w-4" />
              <span>أكواد التفعيل</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('audit_suite')}
              className={[
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'audit_suite'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <span>فحص الأسئلة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('issues_workbench')}
              className={[
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'issues_workbench'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <span>مصلح أخطاء ونواقص الأسئلة</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('permissions')}
              className={[
                'inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors',
                activeTab === 'permissions'
                  ? 'bg-[var(--brand-primary)] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
              ].join(' ')}
            >
              <span>الصلاحيات والاشتراكات</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {activeTab !== 'audit_suite' && activeTab !== 'issues_workbench' && activeTab !== 'permissions' && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-amber-950">
              أداة الفحص التلقائي لأخطاء الأسئلة (كل 3 أيام — أول فحص اليوم 14 ديسمبر 2026 الساعة 15:24 بتوقيت السعودية / 12:24 UTC)
            </span>
            <button
              type="button"
              onClick={() => setActiveTab('audit_suite')}
              className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white"
            >
              فتح لوحة الفحص والتعديل اليدوي
            </button>
          </div>
        )}
        <Suspense
          fallback={
            <Card padding="md">
              <CardContent className="flex items-center justify-center gap-2 py-8 text-sm text-slate-600">
                <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-primary)]" aria-hidden="true" />
                <span>جارٍ تحميل الأداة...</span>
              </CardContent>
            </Card>
          }
        >
        {activeTab === 'permissions' ? (
          <AdminPermissionsPanel />
        ) : activeTab === 'audit_suite' ? (
          <AuditAndAdminSuitePanel
            activeExam={resolvedExam}
            onOpenWorkbench={() => {
              setActiveFindingId(null);
              setWorkbenchFocusQuestionId(null);
              setWorkbenchFocusExamId(
                resolvedExam && !resolvedExam.id.startsWith('fallback-') ? resolvedExam.id : null
              );
              setActiveTab('issues_workbench');
            }}
            onOpenQuestionForManualFix={(questionId, findingId) => {
              setActiveFindingId(findingId);
              setWorkbenchFocusQuestionId(questionId);
              const localTarget = allQuestions.find((item) => item.id === questionId);
              if (localTarget) {
                setWorkbenchFocusExamId(localTarget.exam_id);
                setActiveTab('issues_workbench');
                return;
              }
              void getQuestionByIdForAdminEdit(questionId)
                .then((row) => {
                  const targetExamId =
                    row && typeof row.exam_id === 'string'
                      ? row.exam_id
                      : resolvedExam && !resolvedExam.id.startsWith('fallback-')
                        ? resolvedExam.id
                        : null;
                  setWorkbenchFocusExamId(targetExamId);
                  setActiveTab('issues_workbench');
                })
                .catch(() => {
                  setActiveTab('issues_workbench');
                });
            }}
          />
        ) : activeTab === 'issues_workbench' ? (
          <QuestionIssuesWorkbench
            key="question-issues-workbench"
            exams={examsQuery.data ?? (resolvedExam ? [resolvedExam] : [])}
            activeExam={resolvedExam}
            focusedQuestionId={workbenchFocusQuestionId}
            focusedExamId={workbenchFocusExamId}
            activeFindingId={activeFindingId}
            onResolveFinding={async (findingId) => {
              await resolveAuditFindingById(findingId);
              setActiveFindingId(null);
            }}
            onBackToAuditSuite={
              activeFindingId
                ? () => {
                    setActiveFindingId(null);
                    setWorkbenchFocusQuestionId(null);
                    setActiveTab('audit_suite');
                  }
                : undefined
            }
            onQuestionsChanged={async () => {
              await Promise.all([
                queryClient.invalidateQueries({ queryKey: ['admin-questions'] }),
                queryClient.invalidateQueries({ queryKey: ['admin-question-audit-findings'] }),
              ]);
            }}
          />
        ) : activeTab === 'ai_studio' ? (
          resolvedExam ? (
            <AiContentStudioTab key={resolvedExam.id} exam={resolvedExam} />
          ) : (
            <Card padding="md">
              <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-slate-600">
                <span>
                  {examsQuery.isLoading
                    ? 'جارٍ تحميل بيانات الاختبار لمصنع المحتوى والشروحات الذكية...'
                    : 'تعذّر تحديد الاختبار النشط لمصنع المحتوى.'}
                </span>
                {!examsQuery.isLoading ? (
                  <Button variant="outline" size="sm" onClick={() => void examsQuery.refetch()}>
                    إعادة المحاولة
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          )
        ) : activeTab === 'import' ? (
          resolvedExam ? (
          <QuickQuestionImporter
            exam={resolvedExam}
            sections={catalogQuery.data?.sections ?? []}
            skills={skills}
            onImportSuccess={async () => {
              await queryClient.invalidateQueries({ queryKey: ['admin-questions'] });
            }}
          />
          ) : (
            <Card padding="md">
              <CardContent className="py-6 text-sm text-slate-600">
                جارٍ تحميل بيانات الاختبار لأداة الاستيراد السريع...
              </CardContent>
            </Card>
          )
        ) : activeTab === 'questions' ? (
          <>
            <Card padding="md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <PlusCircle className="h-5 w-5 text-teal-700" />
                  <h2 className="text-base font-bold text-slate-900">
                    {editingQuestionId ? 'تعديل سؤال موجود' : 'إضافة سؤال جديد (مع KaTeX والمشتتات)'}
                  </h2>
                </div>
                {editingQuestionId ? (
                  <Button variant="ghost" size="sm" onClick={resetQuestionForm}>
                    إلغاء التعديل
                  </Button>
                ) : null}
              </CardHeader>

              <CardContent>
                <form onSubmit={handleSaveQuestion} className="space-y-4">
                  {qStatus ? (
                    <div
                      className={[
                        'flex items-center gap-2 rounded-xl border ps-3.5 pe-3.5 py-3 text-xs font-semibold sm:text-sm',
                        qStatus.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-rose-200 bg-rose-50 text-rose-900',
                      ].join(' ')}
                    >
                      {qStatus.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0" />
                      )}
                      <span>{qStatus.text}</span>
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">المهارة</label>
                      <select
                        value={selectedSkill?.id ?? ''}
                        onChange={(e) => setSkillId(e.target.value)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        {skills.map((sk) => (
                          <option key={sk.id} value={sk.id}>
                            {sk.title_ar}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">نوع السؤال</label>
                      <select
                        value={questionType}
                        onChange={(e) => setQuestionType(e.target.value as QuestionType)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="mcq">اختيار من متعدد (MCQ)</option>
                        <option value="comparison">مقارنة (Comparison)</option>
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الإجابة الصحيحة</label>
                      <select
                        value={correctOption}
                        onChange={(e) => setCorrectOption(e.target.value as OptionKey)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="A">A</option>
                        <option value="B">B</option>
                        <option value="C">C</option>
                        <option value="D">D</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      نص السؤال (يدعم $...$ و $$...$$ عبر KaTeX)
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={stemAr}
                      onChange={(e) => setStemAr(e.target.value)}
                      placeholder="مثال: إذا كان $\frac{2x + 4}{2} = 7$ فأوجد قيمة $x$؟"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
                    />
                    {stemAr.trim() ? (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm">
                        <span className="mb-1 block text-[11px] font-bold text-teal-700">
                          معاينة KaTeX:
                        </span>
                        <MathText text={stemAr} />
                      </div>
                    ) : null}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">
                        مسار الصورة النسبي على R2 (اختياري)
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        value={mediaRelPath}
                        onChange={(e) => setMediaRelPath(e.target.value)}
                        placeholder="gat/quant/geo-001.webp"
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الزمن المعياري (ثانية)</label>
                      <input
                        type="number"
                        min={10}
                        max={240}
                        value={targetTimeSec}
                        onChange={(e) => setTargetTimeSec(Number(e.target.value) || 45)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الصعوبة (1–5)</label>
                      <input
                        type="number"
                        min={1}
                        max={5}
                        value={difficultyLevel}
                        onChange={(e) =>
                          setDifficultyLevel(
                            Math.min(5, Math.max(1, Number(e.target.value) || 2)) as DifficultyLevel
                          )
                        }
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      required
                      value={optionA}
                      onChange={(e) => setOptionA(e.target.value)}
                      placeholder="الخيار A"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      value={optionB}
                      onChange={(e) => setOptionB(e.target.value)}
                      placeholder="الخيار B"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      value={optionC}
                      onChange={(e) => setOptionC(e.target.value)}
                      placeholder="الخيار C"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                    <input
                      required
                      value={optionD}
                      onChange={(e) => setOptionD(e.target.value)}
                      placeholder="الخيار D"
                      className="min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      مسار فيديو الشرح المرفوع للمنصة (video_url — اختياري)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://.../videos/skills/quant-powers.mp4"
                      className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">الشرح الكامل للسؤال</label>
                    <textarea
                      required
                      rows={2}
                      value={explanationAr}
                      onChange={(e) => setExplanationAr(e.target.value)}
                      placeholder="اشرح خطوات الحل الأسرع..."
                      className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">
                      مفتاح الحل السريع (اختياري)
                    </label>
                    <input
                      value={quickTrick}
                      onChange={(e) => setQuickTrick(e.target.value)}
                      placeholder="سطر مختصر يبرز القاعدة أو أسلوب الاستبعاد السريع"
                      className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm"
                    />
                  </div>

                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs font-bold text-slate-700">
                      تفسير المشتتات (لماذا كل خيار خاطئ فخ؟ — JSONB)
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        value={distractorA}
                        onChange={(e) => setDistractorA(e.target.value)}
                        placeholder="فخ الخيار A (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                      <input
                        value={distractorB}
                        onChange={(e) => setDistractorB(e.target.value)}
                        placeholder="فخ الخيار B (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                      <input
                        value={distractorC}
                        onChange={(e) => setDistractorC(e.target.value)}
                        placeholder="فخ الخيار C (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                      <input
                        value={distractorD}
                        onChange={(e) => setDistractorD(e.target.value)}
                        placeholder="فخ الخيار D (اختياري)"
                        className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 text-xs"
                      />
                    </div>
                  </div>

                  <Button type="submit" variant="primary" fullWidth isLoading={isSavingQuestion}>
                    {editingQuestionId ? 'حفظ التعديلات' : 'حفظ ونشر السؤال'}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* Questions List with Draft / Published Filter & 1-Click Publish */}
            <Card padding="md">
              <CardHeader className="flex-wrap gap-3">
                <h2 className="text-base font-bold text-slate-900">
                  الأسئلة المسجّلة ({allQuestions.length})
                </h2>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPublishFilter('all')}
                    className={[
                      'min-h-[40px] rounded-xl px-3 text-xs font-bold transition-colors',
                      publishFilter === 'all'
                        ? 'bg-[var(--brand-primary)] text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                    ].join(' ')}
                  >
                    الكل ({allQuestions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishFilter('published')}
                    className={[
                      'min-h-[40px] rounded-xl px-3 text-xs font-bold transition-colors',
                      publishFilter === 'published'
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                    ].join(' ')}
                  >
                    المنشورة ({publishedCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPublishFilter('draft')}
                    className={[
                      'min-h-[40px] rounded-xl px-3 text-xs font-bold transition-colors',
                      publishFilter === 'draft'
                        ? 'bg-amber-500 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                    ].join(' ')}
                  >
                    المسودات ({draftCount})
                  </button>
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {/* Search & Skill Filter */}
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <div className="relative sm:col-span-2">
                    <Search
                      className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setVisibleCount(40);
                      }}
                      placeholder="ابحث في نص السؤال أو الشرح أو المهارة..."
                      className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white ps-9 pe-3 text-xs sm:text-sm"
                    />
                  </div>
                  <select
                    aria-label="تصفية حسب المهارة"
                    value={filterSkillId}
                    onChange={(e) => {
                      setFilterSkillId(e.target.value);
                      setVisibleCount(40);
                    }}
                    className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm"
                  >
                    <option value="all">جميع المهارات ({skills.length})</option>
                    {skills.map((sk) => (
                      <option key={sk.id} value={sk.id}>
                        {sk.title_ar}
                      </option>
                    ))}
                  </select>
                </div>

                {questionsQuery.isLoading ? (
                  <div className="space-y-2 animate-pulse">
                    {[1, 2, 3].map((n) => (
                      <div key={n} className="h-16 rounded-xl border border-slate-200 bg-slate-100" />
                    ))}
                  </div>
                ) : questionsQuery.isError ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center space-y-2">
                    <p className="text-xs font-bold text-rose-800 sm:text-sm">
                      تعذّر تحميل الأسئلة حالياً؛ يرجى المحاولة مرة أخرى.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void questionsQuery.refetch()}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                ) : filteredQuestions.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 py-6 text-center text-xs text-slate-500 sm:text-sm">
                    لا توجد أسئلة ضمن هذا الفلتر حالياً.
                  </p>
                ) : (
                  <>
                    {visibleQuestions.map((q) => (
                      <div
                        key={q.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-3 py-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={q.is_published ? 'success' : 'warning'}>
                              {q.is_published ? 'منشور' : 'مسودة'}
                            </Badge>
                            {skillTitleById[q.skill_id] ? (
                              <Badge variant="neutral">{skillTitleById[q.skill_id]}</Badge>
                            ) : null}
                            <span className="text-xs text-slate-500">
                              الصحيح: {q.correct_option} • الزمن: {q.target_time_sec}ث • الصعوبة:{' '}
                              {q.difficulty_level}/5
                            </span>
                          </div>
                          <MathText as="div" className="truncate text-sm font-medium" text={q.stem_ar} />
                        </div>

                        <div className="flex items-center gap-2">
                          {!q.is_published ? (
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={publishingId === q.id}
                              startIcon={<Check className="h-3.5 w-3.5" />}
                              onClick={() => void handlePublishDraft(q.id)}
                            >
                              اعتماد ونشر
                            </Button>
                          ) : null}

                          <Button
                            variant="outline"
                            size="sm"
                            startIcon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => loadQuestionForEdit(q)}
                          >
                            تعديل
                          </Button>
                        </div>
                      </div>
                    ))}

                    {filteredQuestions.length > visibleQuestions.length ? (
                      <div className="pt-2 text-center">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setVisibleCount((c) => c + 40)}
                        >
                          عرض المزيد ({filteredQuestions.length - visibleQuestions.length} متبقٍ)
                        </Button>
                      </div>
                    ) : null}
                  </>
                )}
              </CardContent>
            </Card>
          </>
        ) : activeTab === 'codes' ? (
          <>
            <Card padding="md">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-teal-700" />
                  <h2 className="text-base font-bold text-slate-900">توليد كود تفعيل اشتراك</h2>
                </div>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateAccessCode} className="space-y-4">
                  {codeStatus ? (
                    <div
                      role="status"
                      className={[
                        'flex items-center gap-2 rounded-xl border ps-3.5 pe-3.5 py-3 text-xs font-semibold sm:text-sm',
                        codeStatus.type === 'success'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-rose-200 bg-rose-50 text-rose-900',
                      ].join(' ')}
                    >
                      {codeStatus.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                      ) : (
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                      )}
                      <span>{codeStatus.text}</span>
                    </div>
                  ) : null}

                  {plansQuery.isError || (!plansQuery.isLoading && (plansQuery.data ?? []).length === 0) ? (
                    <div
                      role="alert"
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 ps-3.5 pe-3.5 py-2.5 text-xs font-semibold text-amber-950"
                    >
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                        <span>
                          {plansQuery.isError
                            ? `تعذّر جلب الباقات النشطة: ${plansQuery.error instanceof Error ? plansQuery.error.message : 'خطأ غير معروف.'}`
                            : 'تنبيه: لا توجد أي باقات اشتراك نشطة حالياً في قاعدة البيانات لربط الكود بها.'}
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void plansQuery.refetch()}
                      >
                        إعادة تحميل الباقات
                      </Button>
                    </div>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">رمز التفعيل</label>
                      <div className="flex gap-1.5">
                        <input
                          required
                          dir="ltr"
                          value={codeValue}
                          onChange={(e) => setCodeValue(e.target.value.toUpperCase())}
                          className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm uppercase"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setCodeValue(generateRandomPilotCode())}
                          aria-label="توليد كود عشوائي"
                        >
                          <Sparkles className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الباقة</label>
                      <select
                        value={planId || plansQuery.data?.[0]?.id || ''}
                        onChange={(e) => setPlanId(e.target.value)}
                        disabled={plansQuery.isLoading || (plansQuery.data ?? []).length === 0}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm disabled:bg-slate-100 disabled:text-slate-500"
                      >
                        {plansQuery.isLoading ? (
                          <option value="">جارٍ تحميل الباقات...</option>
                        ) : plansQuery.isError ? (
                          <option value="">تعذّر تحميل الباقات — أعد المحاولة</option>
                        ) : (plansQuery.data ?? []).length === 0 ? (
                          <option value="">لا توجد باقات نشطة متاحة</option>
                        ) : (
                          (plansQuery.data ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.title_ar} ({p.duration_days} يوم)
                            </option>
                          ))
                        )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700">الحد الأقصى للاستخدام</label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        value={maxUses}
                        onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    isLoading={isSavingCode}
                    disabled={plansQuery.isLoading}
                  >
                    إنشاء وحفظ كود التفعيل
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card padding="md">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2 w-full">
                  <h2 className="text-base font-bold text-slate-900">
                    الأكواد المُنشأة ({accessCodesQuery.data?.length ?? 0})
                  </h2>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void accessCodesQuery.refetch()}
                    disabled={accessCodesQuery.isFetching}
                    startIcon={
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${accessCodesQuery.isFetching ? 'animate-spin' : ''}`}
                      />
                    }
                  >
                    تحديث القائمة
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {accessCodesQuery.isLoading ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 py-8 text-xs font-semibold text-slate-600 sm:text-sm">
                    <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
                    <span>جارٍ تحميل أكواد التفعيل...</span>
                  </div>
                ) : accessCodesQuery.isError ? (
                  <div
                    role="alert"
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 ps-3.5 pe-3.5 py-3 text-xs font-semibold text-rose-900 sm:text-sm"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
                      <span>
                        تعذّر تحميل الأكواد:{' '}
                        {accessCodesQuery.error instanceof Error
                          ? accessCodesQuery.error.message
                          : 'خطأ في جلب قائمة الأكواد.'}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void accessCodesQuery.refetch()}
                    >
                      إعادة المحاولة
                    </Button>
                  </div>
                ) : (accessCodesQuery.data ?? []).length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-8 text-center text-xs font-semibold text-slate-500 sm:text-sm">
                    لا توجد أكواد تفعيل مُنشأة بعد. يمكنك توليد كود جديد من النموذج أعلاه.
                  </div>
                ) : (
                  (accessCodesQuery.data ?? []).map((ac) => {
                    const matchedPlan = (plansQuery.data ?? []).find((p) => p.id === ac.plan_id);
                    const resolvedPlanTitle =
                      ac.plan_title_ar || matchedPlan?.title_ar || 'باقة اشتراك';
                    const resolvedDurationDays =
                      ac.duration_days ?? matchedPlan?.duration_days ?? null;
                    const isCopied = copiedCodeId === ac.id;

                    return (
                      <div
                        key={ac.id}
                        className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 ps-4 pe-4 py-3 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <span dir="ltr" className="font-mono font-bold text-slate-900">
                            {ac.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyAccessCode(ac.id, ac.code)}
                            aria-label={`نسخ الكود ${ac.code}`}
                            className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50 hover:text-teal-900"
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                <span className="text-emerald-700">تم النسخ</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5 text-slate-500" />
                                <span>نسخ</span>
                              </>
                            )}
                          </button>
                          <span className="text-xs font-semibold text-slate-600">
                            {resolvedPlanTitle}
                            {resolvedDurationDays !== null ? ` (${resolvedDurationDays} يوم)` : ''}
                          </span>
                        </div>

                        <Badge variant={ac.used_count >= ac.max_uses ? 'neutral' : 'success'}>
                          الاستخدام: {ac.used_count} / {ac.max_uses}
                        </Badge>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
              {liveReportToast ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-bold text-amber-950">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>{liveReportToast}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveTab('reports');
                  setLiveReportToast(null);
                }}
                className="rounded-lg bg-amber-600 px-2.5 py-1 text-white hover:bg-amber-700"
              >
                عرض البلاغات
              </button>
              <button
                type="button"
                onClick={() => setLiveReportToast(null)}
                className="text-amber-800 hover:underline"
              >
                إغلاق
              </button>
            </div>
          </div>
        ) : null}

        {activeTab === 'reports' ? (
          <Card padding="md">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    بلاغات الطلاب والمراجعة الإدارية ({reportsQuery.data?.length ?? 0})
                  </h2>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void reportsQuery.refetch()}
                >
                  تحديث القائمة
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-emerald-950">
                <label htmlFor="report-reward-days" className="font-bold">
                  أيام المكافأة عند التوثيق:
                </label>
                <input
                  id="report-reward-days"
                  type="number"
                  min={1}
                  max={90}
                  value={rewardDaysInput}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    setRewardDaysInput(Number.isFinite(parsed) && parsed >= 1 ? parsed : 3);
                  }}
                  dir="ltr"
                  className="w-20 rounded-lg border border-emerald-300 bg-white px-2 py-1 text-center font-mono text-xs font-bold text-slate-900"
                />
              </div>

              {reportActionFeedback ? (
                <div
                  role={reportActionFeedback.type === 'error' ? 'alert' : 'status'}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold ${
                    reportActionFeedback.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  <span>{reportActionFeedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setReportActionFeedback(null)}
                    className="underline"
                  >
                    إغلاق
                  </button>
                </div>
              ) : null}

              {reportsQuery.isLoading ? (
                <p className="text-xs text-slate-500">جاري تحميل البلاغات...</p>
              ) : (reportsQuery.data?.length ?? 0) === 0 ? (
                <p className="text-xs text-slate-500">لا توجد بلاغات مسجلة حالياً.</p>
              ) : (
                (reportsQuery.data ?? []).map((rep, idx) => {
                  const repId = String(rep.id ?? idx);
                  const repStatus = String(rep.status ?? 'open').toLowerCase();
                  const isResolved = repStatus === 'resolved';
                  const qId = String(rep.question_id ?? '');
                  const matchedQ = (questionsQuery.data ?? []).find((q) => q.id === qId);
                  const reasonText = String(
                    rep.reason ?? rep.category ?? rep.details ?? rep.comment ?? 'بلاغ على السؤال'
                  );
                  const notesText = rep.notes ? String(rep.notes) : '';
                  const createdText = rep.created_at ? String(rep.created_at) : '';
                  return (
                    <div
                      key={repId}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1 text-xs">
                        <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                          <span>بلاغ #{repId.slice(0, 8)}</span>
                          <Badge
                            variant={isResolved ? 'success' : repStatus === 'reviewed' ? 'info' : 'warning'}
                            size="sm"
                          >
                            {isResolved ? 'تم التوثيق' : repStatus === 'reviewed' ? 'قيد المراجعة' : 'مفتوح'}
                          </Badge>
                          {qId ? (
                            <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                              Q:{qId.slice(0, 8)}
                            </span>
                          ) : null}
                          {createdText ? (
                            <span className="text-[11px] font-normal text-slate-500">
                              {createdText}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-slate-700">{reasonText}</p>
                        {notesText ? (
                          <p className="text-[11px] text-slate-600">ملاحظة الطالب: {notesText}</p>
                        ) : null}
                        {matchedQ ? (
                          <p className="line-clamp-1 text-[11px] text-slate-500">
                            السؤال: {matchedQ.stem_ar}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          variant={isResolved ? 'outline' : 'primary'}
                          size="sm"
                          disabled={isResolved || verifyingReportId === repId}
                          isLoading={verifyingReportId === repId}
                          onClick={() => void handleVerifyAndGrantDays(repId)}
                        >
                          <CheckCircle2 className="ml-1.5 h-3.5 w-3.5" />
                          {isResolved ? 'تمت المكافأة' : 'Verify & Grant Days'}
                        </Button>
                        {matchedQ ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setWorkbenchFocusExamId(matchedQ.exam_id);
                              setWorkbenchFocusQuestionId(matchedQ.id);
                              setActiveTab('issues_workbench');
                            }}
                          >
                            <Pencil className="ml-1.5 h-3.5 w-3.5" />
                            تعديل السؤال وإعادة رفعه
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        ) : null}
        </Suspense>
      </main>
    </div>
  );
}







