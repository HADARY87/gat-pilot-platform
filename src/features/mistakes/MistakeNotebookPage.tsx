import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  buildFullPath,
  goBackOneStep,
  readNavScroll,
  readViewState,
  saveNavScroll,
  saveViewState,
  scheduleScrollRestore,
} from '../../lib/backNavigation';
import {
  BookOpen,
  BookOpenCheck,
  Brain,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Lightbulb,
  Loader2,
  Lock,
  Play,
  RefreshCw,
} from 'lucide-react';
import { analyticsService, errorReasonService, examService, practiceService } from '../../services';
import type { DetailedStudentMistake } from '../../services/practice.service';
import { isEnglishContent } from '../../lib/textDirection';
import { resolveTrackBadgeLabel } from '../../utils/textSanitizer';
import { buildMediaUrl } from '../../lib/media';
import { formatArabicPoints, formatArabicQuestions } from '../../lib/arabicPlural';
import { GAT_ARABIC_OPTION_LABELS } from '../../lib/arabicNotation';
import { deduplicateQuestionsByStem } from '../../lib/questionWeighting';
import type { OptionKey, PublicQuestion, Skill, StudentMistake, UUID } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { MathText, isNumericOrMathOption } from '../../components/math/MathText';
import { BiDiSafeText } from '../../components/math/BiDiSafeText';
import { ResilientMediaImage } from '../../components/quiz/ResilientMediaImage';
import {
  VideoExplanationModal,
  WatchVideoButton,
} from '../../components/quiz/VideoExplanationModal';
import { QuickTrickCard, SmartSolutionMediaBox } from '../../components/media/SmartSolutionMediaBox';
import { GuaranteeTrackerCard } from '../../components/GuaranteeTrackerCard';
import { useActiveExam } from '../../context/ActiveExamContext';
import { useAuth } from '../auth';
import {
  fetchMawhibaMistakes,
  formatArabicMistakesCount,
  formatMawhibaLevelLabel,
  formatMawhibaSkillLabel,
  normalizeOptionKey,
  type MawhibaMistakeWithQuestion,
} from '../../services/mawhiba.service';
import { ARABIC_OPTION_NAMES } from '../quiz-engine';
import { MistakeReviewSession } from './MistakeReviewSession';
import { ReportQuestionModal } from './ReportQuestionModal';
import { TrapRadarCard } from './TrapRadarCard';
import { SpeedAccuracyRadarCard } from './SpeedAccuracyRadarCard';

type MistakeFilter = 'due' | 'active' | 'mastered';

function formatReviewDate(isoString: string): { label: string; isDue: boolean } {
  const target = new Date(isoString);
  const now = new Date();
  if (Number.isNaN(target.getTime())) {
    return { label: isoString, isDue: false };
  }

  if (target.getTime() <= now.getTime()) {
    return { label: 'مستحق للمراجعة الآن', isDue: true };
  }

  const formatted = new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    month: 'short',
    day: 'numeric',
  }).format(target);
  return { label: `المراجعة القادمة: ${formatted}`, isDue: false };
}

function getSrsStageBadge(stage: number): { label: string; variant: 'danger' | 'warning' | 'info' | 'success' } {
  if (stage >= 3) return { label: 'متقن', variant: 'success' };
  if (stage === 2) return { label: 'المرحلة 2 (+7 أيام)', variant: 'info' };
  if (stage === 1) return { label: 'المرحلة 1 (+3 أيام)', variant: 'warning' };
  return { label: 'المرحلة 0 (+1 يوم)', variant: 'danger' };
}


function toArabicIndicDigitsNotebook(text: string): string {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return text.replace(/[0-9]/g, (d) => map[Number(d)] ?? d);
}

/**
 * Mawhiba mistakes live in their own table (text question ids, outside the
 * main bank). This section is isolated: it renders regardless of the active
 * exam and hides itself when there are no Mawhiba mistakes or the query
 * fails, leaving the existing notebook untouched.
 */
function MawhibaMistakesSection({ userId }: { userId: string | null }) {
  const navigate = useNavigate();
  const mawhibaQuery = useQuery({
    queryKey: ['mawhiba-student-mistakes', userId],
    queryFn: () => fetchMawhibaMistakes(userId as string),
    enabled: Boolean(userId),
  });
  const mistakes: MawhibaMistakeWithQuestion[] = mawhibaQuery.data ?? [];
  if (!userId || mistakes.length === 0) return null;

  return (
    <section
      data-testid="mawhiba-mistakes-section"
      className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <h2 className="text-base font-black text-slate-900">
        أخطاء موهبة ({formatArabicMistakesCount(mistakes.length)})
      </h2>
      <div className="space-y-3">
        {mistakes.map((m) => {
          const chosenKey = normalizeOptionKey(m.chosen_option);
          const correctKey = normalizeOptionKey(m.correct_option);
          const chosenText = chosenKey && m.options ? m.options[chosenKey] ?? '' : '';
          const correctText = correctKey && m.options ? m.options[correctKey] ?? '' : '';
          return (
          <article
            key={m.id}
            data-testid={`mawhiba-mistake-${m.question_id}`}
            className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
          >
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-700">
              {m.level_id ? (
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-indigo-900">
                  {formatMawhibaLevelLabel(m.level_id)}
                </span>
              ) : null}
              {m.sub_skill ? (
                <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-slate-900">
                  {formatMawhibaSkillLabel(m.sub_skill)}
                </span>
              ) : null}
              <span>
                المحاولات: {toArabicIndicDigitsNotebook(String(m.attempts))}
              </span>
            </div>
            {m.stem ? (
              <p className="text-sm font-black leading-relaxed text-slate-900">
                {toArabicIndicDigitsNotebook(m.stem)}
              </p>
            ) : null}
            <p className="text-xs font-bold text-slate-700">
              إجابتك: {chosenKey ?? m.chosen_option ?? '—'}
              {chosenText ? ` (${toArabicIndicDigitsNotebook(chosenText)})` : ''}{' '}
              · الإجابة الصحيحة: {correctKey ?? m.correct_option ?? '—'}
              {correctText ? ` (${toArabicIndicDigitsNotebook(correctText)})` : ''}
            </p>
            {m.discovery_explanation ? (
              <p className="text-xs font-semibold leading-relaxed text-slate-900">
                <strong className="text-slate-950">اكتشاف الفكرة:</strong>{' '}
                {toArabicIndicDigitsNotebook(m.discovery_explanation)}
              </p>
            ) : null}
            <button
              type="button"
              onClick={() =>
                navigate(
                  `/practice?track=mawhiba&level=${encodeURIComponent(m.level_id ?? 'L1')}&mode=sprint&questionId=${encodeURIComponent(m.question_id)}`
                )
              }
              className="inline-flex min-h-[40px] items-center rounded-xl bg-[#4F46E5] px-4 text-xs font-extrabold text-white hover:bg-indigo-700"
            >
              إعادة المحاولة في مسار موهبة
            </button>
          </article>
          );
        })}
      </div>
    </section>
  );
}

export function MistakeNotebookPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, hasActiveSubscription } = useAuth();
  const { activeExam, isLoading: examsLoading } = useActiveExam();

  const examSlugKey = (activeExam?.slug ?? 'default').toLowerCase();
  const notebookViewKey = `mistakes_view:${examSlugKey}`;
  const notebookScrollKey = `mistakes_scroll:${examSlugKey}`;

  const [activeTab, setActiveTab] = useState<'recovery' | 'analytics'>(() => {
    const saved = readViewState<{ activeTab?: 'recovery' | 'analytics' }>(notebookViewKey);
    return saved?.activeTab === 'analytics' ? 'analytics' : 'recovery';
  });
  const [filter, setFilter] = useState<MistakeFilter>(() => {
    const saved = readViewState<{ filter?: MistakeFilter }>(notebookViewKey);
    return saved?.filter === 'active' || saved?.filter === 'mastered' ? saved.filter : 'due';
  });
  const isReviewing = searchParams.get('review') === '1';
  const reviewFocusQuestionId = (searchParams.get('q') as UUID | null) || null;
  const reviewLimit = useMemo(() => {
    const raw = Number.parseInt(searchParams.get('limit') || '20', 10);
    return Number.isFinite(raw) && raw > 0 ? raw : 20;
  }, [searchParams]);
  const [reportingQuestionId, setReportingQuestionId] = useState<UUID | null>(null);
  const [expandedQuestionIds, setExpandedQuestionIds] = useState<Set<UUID>>(() => {
    const saved = readViewState<{ expandedQuestionIds?: UUID[] }>(notebookViewKey);
    return new Set(Array.isArray(saved?.expandedQuestionIds) ? saved.expandedQuestionIds : []);
  });

  function persistNotebookState(customScrollY?: number) {
    saveNavScroll(notebookScrollKey, customScrollY);
    saveViewState(notebookViewKey, {
      activeTab,
      filter,
      expandedQuestionIds: [...expandedQuestionIds],
    });
  }

  // Continuously save notebook filter/tab/expanded cards state
  useEffect(() => {
    if (isReviewing) return;
    saveViewState(notebookViewKey, {
      activeTab,
      filter,
      expandedQuestionIds: [...expandedQuestionIds],
    });
  }, [activeTab, filter, expandedQuestionIds, isReviewing, notebookViewKey]);

  // Restore scroll position whenever returning from review question, skill view, or lab
  useEffect(() => {
    if (isReviewing) return;
    scheduleScrollRestore(readNavScroll(notebookScrollKey));
  }, [isReviewing, notebookScrollKey]);
  const [focusReasonQuestionIds, setFocusReasonQuestionIds] = useState<Set<string>>(() => new Set());
  const [loadingSolutionIds, setLoadingSolutionIds] = useState<Set<UUID>>(() => new Set());
  const [solutionsByQuestionId, setSolutionsByQuestionId] = useState<
    Record<
      UUID,
      { correct_option: OptionKey; explanation_ar: string; video_url: string | null } | null
    >
  >({});
  const [activeVideo, setActiveVideo] = useState<{ url: string; title: string } | null>(null);

  async function handleToggleRevealSolution(questionId: UUID) {
    if (expandedQuestionIds.has(questionId)) {
      setExpandedQuestionIds((prev) => {
        const next = new Set(prev);
        next.delete(questionId);
        return next;
      });
      return;
    }

    setExpandedQuestionIds((prev) => {
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });

    if (Object.prototype.hasOwnProperty.call(solutionsByQuestionId, questionId)) {
      return;
    }

    setLoadingSolutionIds((prev) => {
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });

    try {
      const solution = await practiceService.getMistakeQuestionSolution(questionId);
      setSolutionsByQuestionId((prev) => ({ ...prev, [questionId]: solution }));
    } catch (err) {
      console.error('[MistakeNotebook] Failed to load question solution:', err);
      setSolutionsByQuestionId((prev) => ({ ...prev, [questionId]: null }));
    } finally {
      setLoadingSolutionIds((prev) => {
        const next = new Set(prev);
        next.delete(questionId);
        return next;
      });
    }
  }

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));

  const skillsQuery = useQuery({
    queryKey: ['exam-skills', activeExam?.id],
    queryFn: () => examService.getSkillsByExam(activeExam!.id),
    enabled: hasResolvedExamId,
  });

  const mistakesQuery = useQuery({
    queryKey: ['student-mistakes-detailed', activeExam?.id],
    queryFn: () =>
      practiceService.getStudentMistakesWithDetails({
        examId: hasResolvedExamId ? activeExam!.id : null,
        includeMastered: true,
      }),
  });

  const attemptsQuery = useQuery({
    queryKey: ['student-attempts-radar', activeExam?.id],
    queryFn: () => analyticsService.getUserAttempts({ limit: 500 }),
  });

  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
  });

  const allMistakes: DetailedStudentMistake[] = mistakesQuery.data ?? [];
  const activeMistakes = useMemo(
    () => allMistakes.filter((m) => !m.is_mastered),
    [allMistakes]
  );
  const masteredMistakes = useMemo(
    () => allMistakes.filter((m) => m.is_mastered),
    [allMistakes]
  );
  const masteredCount = masteredMistakes.length;

  const dueMistakes = useMemo(() => {
    const nowMs = Date.now();
    return activeMistakes.filter((m) => new Date(m.next_review_at).getTime() <= nowMs);
  }, [activeMistakes]);

  // Auto-launch 5-question Morning SRS Review when arriving from Dashboard ("ابدأ جولة الصباح")
  useEffect(() => {
    const morningParam = searchParams.get('morning');
    if (
      morningParam === '5' &&
      !isReviewing &&
      hasActiveSubscription &&
      activeExam &&
      !mistakesQuery.isLoading &&
      dueMistakes.length > 0
    ) {
      persistNotebookState();
      setSearchParams({ review: '1', limit: '5' }, { replace: true });
    }
  }, [
    activeExam,
    dueMistakes.length,
    hasActiveSubscription,
    isReviewing,
    mistakesQuery.isLoading,
    searchParams,
    setSearchParams,
  ]);

  const topErrorReason = useMemo(
    () => errorReasonService.getTopErrorReasonSummary(activeExam?.slug),
    [activeExam?.slug, isReviewing]
  );

  const displayedMistakes =
    filter === 'due' ? dueMistakes : filter === 'mastered' ? masteredMistakes : activeMistakes;

  const skillsById = useMemo(() => {
    const map: Record<UUID, Skill> = {};
    for (const sk of skillsQuery.data ?? []) {
      map[sk.id] = sk;
    }
    return map;
  }, [skillsQuery.data]);

  const mistakesByQuestionId = useMemo(() => {
    const map: Record<UUID, StudentMistake> = {};
    for (const m of activeMistakes) {
      map[m.question_id] = m;
    }
    return map;
  }, [activeMistakes]);

  const preloadedActiveQuestions: PublicQuestion[] = useMemo(
    () =>
      deduplicateQuestionsByStem(
        activeMistakes
          .filter((m) => Boolean(m.stem_ar && m.option_a && m.option_b && m.option_c && m.option_d))
          .map((m) => ({
            id: m.question_id,
            exam_id: m.exam_id || activeExam?.id || '',
            section_id: m.section_id || '',
            skill_id: m.skill_id,
            question_type: 'mcq' as const,
            stem_ar: m.stem_ar || '',
            media_rel_path: m.media_rel_path ?? null,
            option_a: m.option_a || '',
            option_b: m.option_b || '',
            option_c: m.option_c || '',
            option_d: m.option_d || '',
            target_time_sec: 45,
            difficulty_level: 2 as const,
            passage_text: m.passage_text ?? null,
            audio_url: m.audio_url ?? null,
            video_url: m.video_url ?? null,
          }))
      ),
    [activeMistakes, activeExam?.id]
  );

  function handleStartRetest(focusQuestionId: UUID | null = null, limit = 20) {
    persistNotebookState();
    const params = new URLSearchParams();
    params.set('review', '1');
    params.set('limit', String(limit));
    if (focusQuestionId) {
      params.set('q', focusQuestionId);
    }
    navigate({ pathname: location.pathname, search: `?${params.toString()}` });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function handleExitReviewToNotebook() {
    void mistakesQuery.refetch();
    goBackOneStep(navigate, location, location.pathname);
  }

  const isLoading = examsLoading || mistakesQuery.isLoading;
  const recoverableCount = activeMistakes.length;
  const estimatedGain = recoverableCount > 0 ? Math.max(1, Math.round(recoverableCount * 0.5)) : 0;

  return (
    <div className="min-h-dvh pb-8">
      <main className="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {isReviewing && activeExam ? (
          <MistakeReviewSession
            exam={activeExam}
            skillsById={skillsById}
            mistakesByQuestionId={mistakesByQuestionId}
            focusQuestionId={reviewFocusQuestionId}
            preloadedQuestions={preloadedActiveQuestions}
            maxQuestions={reviewLimit}
            onExitToNotebook={handleExitReviewToNotebook}
          />
        ) : (
          <>
            {/* Top Segmented Pills: 2 Focused Sections */}
            <div
              role="tablist"
              aria-label="أقسام تطويري"
              className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-xs"
            >
              {(
                [
                  { id: 'recovery', label: 'تقدير تدريبي للاستعادة' },
                  { id: 'analytics', label: 'تحليل الأداء' },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActiveTab(tab.id)}
                    className={[
                      'min-h-[42px] rounded-xl px-2 py-2 text-xs font-extrabold transition-all sm:text-sm',
                      selected
                        ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-[#FAF8F5] hover:text-[#090D16]',
                    ].join(' ')}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {activeExam?.slug?.toLowerCase() === 'mawhiba' ? (
              <MawhibaMistakesSection userId={user?.id ?? null} />
            ) : null}

            {activeTab === 'recovery' ? (
              <>
                {/* Score Recovery Hero Card */}
                <Card
                  padding="md"
                  className="border-emerald-200 bg-gradient-to-b from-emerald-50/55 to-white"
                >
                  <CardHeader>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <BookOpenCheck className="h-5 w-5 text-emerald-700" aria-hidden="true" />
                        <h1 className="text-base font-extrabold text-[#090D16] sm:text-lg">
                          تقدير تدريبي جاهز للاستعادة
                        </h1>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                        {isLoading
  ? 'جارٍ تحميل سجل الأخطاء والمراجعات...'
  : mistakesQuery.isError
    ? 'تعذّر تحميل سجل الأخطاء حالياً؛ يُرجى إعادة المحاولة.'
    : recoverableCount > 0
      ? `تقدير تدريبي: +${formatArabicPoints(estimatedGain)} من مراجعة ${formatArabicQuestions(recoverableCount)} — تحسّن تدريبي تقديري عند الحل الصحيح، ولا يُعدّ زيادة مضمونة للدرجة.`
      : 'ممتاز! لا توجد أخطاء نشطة بانتظار المراجعة حالياً (تقدير تدريبي).'}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="تحديث"
                      onClick={() => void mistakesQuery.refetch()}
                      startIcon={
                        <RefreshCw
                          className={`h-4 w-4 ${mistakesQuery.isFetching ? 'animate-spin' : ''}`}
                        />
                      }
                    >
                      <span className="hidden sm:inline">تحديث</span>
                    </Button>
                  </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-amber-200 bg-white ps-3 pe-3 py-3 text-center">
                    <p className="text-xs text-slate-500">مستحق اليوم</p>
                    <p className="mt-1 text-xl font-bold text-amber-700">{isLoading ? '—' : dueMistakes.length}</p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white ps-3 pe-3 py-3 text-center">
                    <p className="text-xs text-slate-500">نشط قيد التثبيت</p>
                    <p className="mt-1 text-xl font-bold text-slate-900">{isLoading ? '—' : activeMistakes.length}</p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-white ps-3 pe-3 py-3 text-center">
                    <p className="text-xs text-slate-500">تم إتقانها</p>
                    <p className="mt-1 text-xl font-bold text-emerald-700">{isLoading ? '—' : masteredCount}</p>
                  </div>
                </div>

                {hasActiveSubscription ? (
                  <div className="space-y-2.5">
                    <Button
                      variant="primary"
                      size="md"
                      fullWidth
                      disabled={isLoading || dueMistakes.length === 0 || !activeExam}
                      startIcon={<Play className="h-4 w-4" />}
                      onClick={() => handleStartRetest(null)}
                    >
                      {isLoading ? 'جاري تحميل الأخطاء المستحقة...' : dueMistakes.length > 0
                        ? `ابدأ مراجعة اليوم (${formatArabicQuestions(dueMistakes.length)})`
                        : 'لا توجد أسئلة مستحقة للمراجعة اليوم'}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 ps-4 pe-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-2 text-xs text-amber-950 sm:text-sm">
                      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                      <span>مراجعة دفتر الأخطاء تتطلب اشتراكاً نشطاً؛ فعّل كودك من لوحة الطالب.</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
                      تفعيل الكود
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 3-Tab Filter: Due Today | All Active | Mastered */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilter('due')}
                className={[
                  'min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm',
                  filter === 'due'
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                مستحق للمراجعة اليوم ({isLoading ? '—' : dueMistakes.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('active')}
                className={[
                  'min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm',
                  filter === 'active'
                    ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                كل الأخطاء النشطة ({isLoading ? '—' : activeMistakes.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('mastered')}
                className={[
                  'min-h-[44px] rounded-xl px-4 text-xs font-bold transition-colors sm:text-sm',
                  filter === 'mastered'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100',
                ].join(' ')}
              >
                تم إتقانها ✅ ({isLoading ? '—' : masteredCount})
              </button>
            </div>

            {/* Mistake Items List */}
            {isLoading ? (
              <div className="space-y-3 animate-pulse">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-32 rounded-2xl border border-slate-200 bg-white" />
                ))}
              </div>
            ) : mistakesQuery.isError ? (
              <Card padding="lg" className="space-y-3 border-rose-200 bg-white text-center py-8">
                <p className="text-sm font-bold text-rose-800">
                  تعذّر تحميل سجل الأخطاء حالياً؛ يرجى المحاولة مجدداً.
                </p>
                <div>
                  <Button variant="outline" size="sm" onClick={() => void mistakesQuery.refetch()}>
                    إعادة المحاولة
                  </Button>
                </div>
              </Card>
            ) : displayedMistakes.length === 0 ? (
              <Card padding="lg" className="text-center space-y-2 py-10">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" aria-hidden="true" />
                <h3 className="text-base font-bold text-slate-900">
                  {filter === 'due'
                    ? 'رائع! لا توجد أخطاء مستحقة للمراجعة اليوم'
                    : filter === 'mastered'
                      ? 'لم تُغلق أخطاء كمتقَنة بعد'
                      : 'دفتر أخطائك نظيف تماماً'}
                </h3>
                <p className="text-xs text-slate-600 sm:text-sm">
                  {filter === 'due' && activeMistakes.length > 0
                    ? 'لديك أخطاء قيد التثبيت مجدولة لأيام قادمة، يمكنك عرضها من تبويب «جميع الأخطاء النشطة».'
                    : 'كل خطأ تقع فيه أثناء التدريب سيُحفظ هنا تلقائياً لمساعدتك على إتقانه.'}
                </p>
              </Card>
            ) : (
              <div className="space-y-3">
                {displayedMistakes.map((mistake) => {
                  const skill = skillsById[mistake.skill_id];
                  const isGatExam = (activeExam?.slug ?? '').toLowerCase() === 'gat';
                  const skillTitle = resolveTrackBadgeLabel({
                    skillTitleAr: mistake.skill_title_ar || skill?.title_ar,
                    examSlug: activeExam?.slug,
                  });
                  const hasOptions = Boolean(
                    mistake.option_a || mistake.option_b || mistake.option_c || mistake.option_d
                  );
                  const isEnglish = isEnglishContent(mistake.stem_ar ?? undefined, activeExam?.slug);
                  const useGatNotation = isGatExam && !isEnglish;
                  const reviewInfo = formatReviewDate(mistake.next_review_at);
                  const stageBadge = getSrsStageBadge(mistake.srs_stage);

                  return (
                    <Card key={mistake.id} padding="md">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="primary">{skillTitle}</Badge>
                          {mistake.section_title_ar ? (
                            <Badge variant="neutral">{mistake.section_title_ar}</Badge>
                          ) : null}
                          <Badge variant={stageBadge.variant}>{stageBadge.label}</Badge>
                        </div>

                        <button
                          type="button"
                          onClick={() => setReportingQuestionId(mistake.question_id)}
                          aria-label="أبلغ عن خطأ في هذا السؤال"
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>أبلغ عن خطأ</span>
                        </button>
                      </div>

                      <div
                        dir={isEnglish ? 'ltr' : 'rtl'}
                        className={`mt-3 ${isEnglish ? 'font-en text-left' : 'text-start'}`}
                      >
                        {mistake.stem_ar ? (
                          <MathText
                            as="div"
                            className="text-sm font-semibold leading-relaxed text-slate-900 sm:text-base"
                            text={mistake.stem_ar}
                            arabicNotation={useGatNotation}
                          />
                        ) : (
                          <p className="text-sm font-medium text-slate-700">
                            سؤال محفوظ في دفتر أخطائك (اضغط «أعد اختباري فيها» لعرضه فوراً)
                          </p>
                        )}
                      </div>

                      {mistake.media_rel_path ? (
                        <div className="mt-3">
                          <ResilientMediaImage
                            src={buildMediaUrl(mistake.media_rel_path) ?? ''}
                            alt="شكل هندسي أو توضيحي للسؤال"
                            className="mx-auto max-h-60 rounded-xl border border-[#E2E8F0] bg-white object-contain"
                          />
                        </div>
                      ) : null}

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
                        <div className="flex flex-wrap items-center gap-3">
                          <span>
                            عدد الأخطاء:{' '}
                            <strong className="text-slate-900">
                              {String(mistake.wrong_count)}
                            </strong>
                          </span>
                          {mistake.last_selected_option ? (
                            <span>
                              آخر خيار خاطئ:{' '}
                              <strong className="text-rose-700">
                                ({isGatExam
                                  ? GAT_ARABIC_OPTION_LABELS[mistake.last_selected_option]
                                  : ARABIC_OPTION_NAMES[mistake.last_selected_option]})
                              </strong>
                            </span>
                          ) : null}
                        </div>

                        <span
                          className={[
                            'inline-flex items-center gap-1 font-semibold',
                            reviewInfo.isDue ? 'text-amber-700' : 'text-slate-500',
                          ].join(' ')}
                        >
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {reviewInfo.label}
                        </span>
                      </div>

                      {/* Action Row: Reveal Answer & Explanation + Active Retest */}
                      <div className="mt-3 flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void handleToggleRevealSolution(mistake.question_id)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/70 px-3.5 text-xs font-bold text-[var(--brand-text)] transition-colors hover:bg-[var(--brand-soft)] sm:text-sm"
                        >
                          {expandedQuestionIds.has(mistake.question_id) ? (
                            <>
                              <EyeOff className="h-4 w-4" aria-hidden="true" />
                              <span>إخفاء الإجابة</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-4 w-4" aria-hidden="true" />
                              <span>إظهار الإجابة والشرح</span>
                            </>
                          )}
                        </button>

                        {hasActiveSubscription && !mistake.is_mastered && activeExam ? (
                          <button
                            type="button"
                            onClick={() => handleStartRetest(mistake.question_id)}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
                          >
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>أعد اختباري فيها</span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => {
                            setFocusReasonQuestionIds((prev) => {
                              const next = new Set(prev);
                              next.add(mistake.question_id);
                              return next;
                            });
                            if (!expandedQuestionIds.has(mistake.question_id)) {
                              void handleToggleRevealSolution(mistake.question_id);
                            }
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 text-xs font-bold text-amber-900 transition-colors hover:bg-amber-100 sm:text-sm"
                        >
                          <span>لماذا فشل اختياري؟</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            persistNotebookState();
                            navigate('/practice/daily-plan', {
                              state: {
                                focusSkillIds: [mistake.skill_id],
                                focusSectionTitleAr: skillTitle,
                                examSlug: activeExam?.slug,
                                returnTo: buildFullPath(location),
                                returnLabel: 'العودة لدفتر الأخطاء',
                                fromInApp: true,
                              },
                            });
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
                        >
                          <span>تدرب على فخ مشابه</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            persistNotebookState();
                            navigate(`/dashboard?skill=${encodeURIComponent(mistake.skill_id)}&stage=foundation`, {
                              state: {
                                openFoundationSkillId: mistake.skill_id,
                                returnTo: buildFullPath(location),
                                returnLabel: 'العودة لدفتر الأخطاء',
                                fromInApp: true,
                              },
                            });
                          }}
                          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 sm:text-sm"
                        >
                          <BookOpen className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                          <span>راجع الشرح الكامل</span>
                        </button>
                      </div>

                      {/* Expandable Answer & Explanation Panel */}
                      {expandedQuestionIds.has(mistake.question_id) ? (
                        <div className="mt-4 space-y-3 rounded-2xl border border-slate-200/90 bg-[#F8FAFC] p-4 text-start">
                          {focusReasonQuestionIds.has(mistake.question_id) ? (
                            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-950">
                              <span>اختيارك السابق: </span>
                              <code dir="ltr">{mistake.last_selected_option ?? 'غير مسجل'}</code>
                              <span> — راجع تشريح المشتتات والقاعدة أدناه لتفادي تكرار الفخ على نفس المهارة.</span>
                            </div>
                          ) : null}
                          {loadingSolutionIds.has(mistake.question_id) && !mistake.correct_option ? (
                            <div className="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-slate-600">
                              <Loader2 className="h-4 w-4 animate-spin text-[var(--brand-primary)]" />
                              <span>جارٍ تحميل الإجابة الصحيحة والشرح...</span>
                            </div>
                          ) : hasOptions ? (
                            (() => {
                              const fetchedSolution = solutionsByQuestionId[mistake.question_id];
                              const correctOpt =
                                mistake.correct_option ?? fetchedSolution?.correct_option ?? null;
                              const explanationText =
                                mistake.explanation_ar || fetchedSolution?.explanation_ar || '';
                              const videoUrl =
                                mistake.video_url ||
                                fetchedSolution?.video_url ||
                                mistake.skill_video_url ||
                                skill?.video_url ||
                                null;
                              const optionKeys: OptionKey[] = ['A', 'B', 'C', 'D'];
                              const optionTexts: Record<OptionKey, string> = {
                                A: mistake.option_a ?? '',
                                B: mistake.option_b ?? '',
                                C: mistake.option_c ?? '',
                                D: mistake.option_d ?? '',
                              };

                              return (
                                <>
                                  <div className="space-y-2">
                                    {optionKeys.map((key) => {
                                      const isCorrectOpt = correctOpt === key;
                                      const isPrevWrongOpt =
                                        mistake.last_selected_option === key && !isCorrectOpt;

                                      let rowClass = 'border-slate-200 bg-white text-slate-800';
                                      let letterClass = 'border-slate-300 bg-slate-50 text-slate-700';

                                      if (isCorrectOpt) {
                                        rowClass =
                                          'border-[#059669] bg-emerald-50/90 text-emerald-950 font-semibold';
                                        letterClass = 'border-[#059669] bg-[#059669] text-white';
                                      } else if (isPrevWrongOpt) {
                                        rowClass =
                                          'border-[#E11D48] bg-rose-50/90 text-rose-950 font-semibold';
                                        letterClass = 'border-[#E11D48] bg-[#E11D48] text-white';
                                      }

                                      return (
                                        <div
                                          key={key}
                                          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm ${rowClass}`}
                                        >
                                          <div
                                            dir={isEnglish ? 'ltr' : 'rtl'}
                                            className={`flex min-w-0 flex-1 items-center gap-2.5 ${
                                              isEnglish ? 'font-en text-left' : 'text-start'
                                            }`}
                                          >
                                            <span
                                              dir={useGatNotation ? 'rtl' : 'ltr'}
                                              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                                                useGatNotation ? '' : 'font-en '
                                              }text-xs font-extrabold ${letterClass}`}
                                            >
                                              {useGatNotation ? GAT_ARABIC_OPTION_LABELS[key] : key}
                                            </span>
                                            <span
                                              dir={
                                                isEnglish ||
                                                (!useGatNotation && isNumericOrMathOption(optionTexts[key]))
                                                  ? 'ltr'
                                                  : 'auto'
                                              }
                                              style={{ unicodeBidi: 'isolate' }}
                                              className={
                                                isEnglish ||
                                                (!useGatNotation && isNumericOrMathOption(optionTexts[key]))
                                                  ? 'min-w-0 flex-1 leading-relaxed tabular-nums'
                                                  : 'min-w-0 flex-1 leading-relaxed'
                                              }
                                            >
                                              <BiDiSafeText
                                                as="span"
                                                text={optionTexts[key]}
                                                forceLtr={isEnglish || (!useGatNotation && isNumericOrMathOption(optionTexts[key]))}
                                                arabicNotation={
                                                  useGatNotation &&
                                                  !isEnglish &&
                                                  !isNumericOrMathOption(optionTexts[key])
                                                }
                                              />
                                            </span>
                                          </div>

                                          <div className="flex shrink-0 items-center gap-1.5">
                                            {isPrevWrongOpt ? (
                                              <span className="rounded-full bg-[#E11D48] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                                إجابتك السابقة
                                              </span>
                                            ) : null}
                                            {isCorrectOpt ? (
                                              <span className="rounded-full bg-[#059669] px-2.5 py-0.5 text-[11px] font-bold text-white">
                                                الإجابة الصحيحة
                                              </span>
                                            ) : null}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>

                                  <QuickTrickCard
                                    questionId={mistake.question_id}
                                    arabicNotation={useGatNotation}
                                  />

                                  {explanationText.trim().length > 0 ? (
                                    <div
                                      dir="rtl"
                                      style={{ unicodeBidi: 'isolate' }}
                                      className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-3.5 text-start text-xs leading-7 text-slate-800 sm:text-sm"
                                    >
                                      <Lightbulb
                                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                                        aria-hidden="true"
                                      />
                                      <div className="min-w-0 flex-1 space-y-1.5">
                                        <p className="font-extrabold text-slate-900">الشرح التفصيلي:</p>
                                        <div dir="rtl" style={{ unicodeBidi: 'isolate' }}>
                                          <MathText
                                            as="div"
                                            className="leading-7 text-slate-800"
                                            text={explanationText}
                                            arabicNotation={useGatNotation}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  ) : correctOpt ? (
                                    <div
                                      dir="rtl"
                                      style={{ unicodeBidi: 'isolate' }}
                                      className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-white p-3.5 text-xs leading-7 text-slate-800 sm:text-sm"
                                    >
                                      <Lightbulb
                                        className="mt-0.5 h-4 w-4 shrink-0 text-amber-500"
                                        aria-hidden="true"
                                      />
                                      <p className="font-semibold text-slate-800">
                                        الإجابة الصحيحة هي ({useGatNotation ? GAT_ARABIC_OPTION_LABELS[correctOpt] : correctOpt}) — لم يُضف شرح نصي لهذا
                                        السؤال بعد.
                                      </p>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between sm:text-sm">
                                      <span>
                                        اضغط على «أعد اختباري فيها» لإعادة حل السؤال وعرض الإجابة
                                        الصحيحة والشرح الكامل مباشرة من الخادم.
                                      </span>
                                      {hasActiveSubscription && !mistake.is_mastered && activeExam ? (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          className="min-h-[44px] shrink-0"
                                          onClick={() => handleStartRetest(mistake.question_id)}
                                        >
                                          أعد اختباري فيها
                                        </Button>
                                      ) : null}
                                    </div>
                                  )}

                                  <SmartSolutionMediaBox
                                    questionId={mistake.question_id}
                                    fallbackVideoUrl={videoUrl}
                                    hideQuickTrick
                                    arabicNotation={useGatNotation}
                                  />

                                  {videoUrl ? (
                                    <div className="pt-1">
                                      <WatchVideoButton
                                        onClick={() =>
                                          setActiveVideo({
                                            url: videoUrl,
                                            title: `شرح فيديو: ${skillTitle}`,
                                          })
                                        }
                                      />
                                    </div>
                                  ) : null}
                                </>
                              );
                            })()
                          ) : (
                            <div
                              dir={isEnglish ? 'ltr' : 'rtl'}
                              style={{ unicodeBidi: 'isolate' }}
                              className="space-y-2.5 rounded-xl border border-amber-200 bg-white p-3.5 text-xs leading-relaxed text-slate-800 sm:text-sm"
                            >
                              {(() => {
                                const fallbackCorrect =
                                  mistake.correct_option ??
                                  solutionsByQuestionId[mistake.question_id]?.correct_option ??
                                  null;
                                const fallbackExplanation =
                                  mistake.explanation_ar ||
                                  solutionsByQuestionId[mistake.question_id]?.explanation_ar ||
                                  '';
                                const fallbackOptionLabel = fallbackCorrect
                                  ? useGatNotation
                                    ? GAT_ARABIC_OPTION_LABELS[fallbackCorrect]
                                    : fallbackCorrect
                                  : null;

                                return fallbackOptionLabel ? (
                                  <div className="space-y-1.5">
                                    <p className="font-bold text-emerald-800">
                                      الإجابة الصحيحة هي ({fallbackOptionLabel})
                                      {!fallbackExplanation ? ' — لم يُضف شرح نصي لهذا السؤال بعد.' : ':'}
                                    </p>
                                    {fallbackExplanation ? (
                                      <MathText
                                        as="div"
                                        className="font-medium leading-7 text-slate-800"
                                        text={fallbackExplanation}
                                        arabicNotation={useGatNotation}
                                      />
                                    ) : null}
                                  </div>
                                ) : (
                                  <p className="font-semibold text-slate-800">
                                    جارٍ تجهيز تفاصيل السؤال — اضغط «تحديث» بالأعلى أو «أعد اختباري
                                    فيها» للمتابعة.
                                  </p>
                                );
                              })()}
                              {mistake.last_selected_option ? (
                                <p className="text-xs text-rose-700">
                                  إجابتك السابقة كانت: (
                                  {useGatNotation
                                    ? GAT_ARABIC_OPTION_LABELS[mistake.last_selected_option]
                                    : ARABIC_OPTION_NAMES[mistake.last_selected_option] ??
                                      mistake.last_selected_option}
                                  )
                                </p>
                              ) : null}
                              {hasActiveSubscription && !mistake.is_mastered && activeExam ? (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  className="min-h-[44px]"
                                  onClick={() => handleStartRetest(mistake.question_id)}
                                >
                                  أعد اختباري فيها
                                </Button>
                              ) : null}
                            </div>
                          )}
                        </div>
                      ) : null}
                    </Card>
                  );
                })}
                </div>
              )}
              </>
            ) : null}

            {/* Tab 2: Performance Analytics (Radars & Error Reason Insight) */}
            {activeTab === 'analytics' ? (
              <div className="space-y-5">
                {topErrorReason ? (
                  <Card
                    padding="md"
                    className="border-amber-200 bg-gradient-to-l from-amber-50/80 via-white to-white"
                  >
                    <div className="flex items-start gap-3 text-start">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                        <Brain className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-sm font-extrabold text-slate-900 sm:text-base">
                            تشخيص نمط أخطائك
                          </h2>
                          <Badge variant="warning" size="sm">
                            {topErrorReason.topReason.labelAr} ({topErrorReason.topPct}% من{' '}
                            {topErrorReason.totalTagged} خطأ)
                          </Badge>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-700 sm:text-sm">
                          {topErrorReason.topReason.tipAr}
                        </p>
                      </div>
                    </div>
                  </Card>
                ) : null}

                <TrapRadarCard mistakes={allMistakes} />

                <SpeedAccuracyRadarCard
                  examTitleAr={activeExam?.title_ar ?? 'الاختبار النشط'}
                  attempts={attemptsQuery.data ?? []}
                  skillsById={skillsById}
                  overview={analyticsQuery.data}
                />

                <details className="group rounded-2xl border border-[#E2E8F0] bg-white">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-xs font-extrabold text-slate-700 hover:text-[#090D16] sm:text-sm">
                    <span>متابعة شروط الضمان (اختياري)</span>
                    <span className="text-xs font-semibold text-[var(--brand-primary)] group-open:hidden">
                      عرض التفاصيل ▾
                    </span>
                    <span className="hidden text-xs font-semibold text-slate-500 group-open:inline">
                      إخفاء ▴
                    </span>
                  </summary>
                  <div className="border-t border-[#E2E8F0] p-4">
                    <GuaranteeTrackerCard />
                  </div>
                </details>
              </div>
            ) : null}
          </>
        )}
      </main>

      <ReportQuestionModal
        questionId={reportingQuestionId}
        isOpen={Boolean(reportingQuestionId)}
        onClose={() => setReportingQuestionId(null)}
      />

      <VideoExplanationModal
        videoUrl={activeVideo?.url ?? null}
        title={activeVideo?.title}
        isOpen={Boolean(activeVideo)}
        onClose={() => setActiveVideo(null)}
      />
    </div>
  );
}