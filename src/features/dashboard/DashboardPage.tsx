import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  BellRing,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  Compass,
  ExternalLink,
  Flame,
  Gauge,
  KeyRound,
  Loader2,
  LogOut,
  Play,
  Radar,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { analyticsService, examService, reportService } from '../../services';
import type { QuizMode, SkillPerformanceMetric } from '../../types/domain';
import { Badge, Button, Card, SmartHubModal, ThemeToggle } from '../../components/ui';
import { ExamSwitcher } from '../../components/ExamSwitcher';
import { useActiveExam } from '../../context/ActiveExamContext';
import { AccessCodeRedemptionCard, useAuth } from '../auth';
import { ParentReportViewCard } from '../parent-portal';
import { generateDailyPracticePlan } from './dailyPlanGenerator';
import { computePredictedScoreSummary } from './predictedScore';
import { PredictedScoreGaugeCard } from './PredictedScoreGaugeCard';
import { TargetScoreGpsCard } from './TargetScoreGpsCard';
import type { GpsRouteStep } from './targetScoreGps';
import { WeakestSkillsCard } from './WeakestSkillsCard';

type HubSheetId = 'plan' | 'training' | 'exams' | 'mistakes' | 'parent' | 'redeem' | null;

const MODE_ROUTES: Record<QuizMode, string> = {
  diagnostic: '/practice/diagnostic',
  daily_plan: '/practice/daily-plan',
  mistake_review: '/mistakes',
  cbt_sim: '/practice/cbt',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, profile, subscription, hasActiveSubscription, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [activeSheet, setActiveSheet] = useState<HubSheetId>(null);
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);

  // Guardrail 5: Resolve active exam dynamically via ActiveExamContext (supports GAT, STEP, Tahsili)
  const { activeExam, setActiveExam, isLoading: examsLoading } = useActiveExam();

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
  const isStepExam = (activeExam?.slug ?? '').toLowerCase() === 'step';
  const examTitleAr = activeExam?.title_ar ?? 'اختبار القدرات العامة';

  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
  });

  const activityQuery = useQuery({
    queryKey: ['student-recent-activity', user?.id],
    queryFn: () => analyticsService.getRecentActivitySummary(user?.id),
    enabled: Boolean(user?.id),
    staleTime: 30_000,
  });

  // Lazy-loaded when Training & Foundation sheet opens
  const sectionsQuery = useQuery({
    queryKey: ['hub-exam-sections', activeExam?.id],
    queryFn: () => examService.getSectionsByExam(activeExam!.id),
    enabled: Boolean(activeSheet === 'training' && hasResolvedExamId),
    staleTime: 120_000,
  });

  const skillsQuery = useQuery({
    queryKey: ['hub-exam-skills', activeExam?.id],
    queryFn: () => examService.getSkillsByExam(activeExam!.id),
    enabled: Boolean(activeSheet === 'training' && hasResolvedExamId),
    staleTime: 120_000,
  });

  // Lazy-loaded when Parent Follow-up sheet opens
  const shareToken = profile?.parent_share_token ?? '';
  const parentReportQuery = useQuery({
    queryKey: ['hub-parent-report', shareToken],
    queryFn: () => reportService.getParentReport(shareToken),
    enabled: Boolean(activeSheet === 'parent' && shareToken),
    staleTime: 60_000,
  });

  const overview = analyticsQuery.data;
  const predictedSummary = useMemo(() => computePredictedScoreSummary(overview), [overview]);

  const dailyPlan = useMemo(
    () =>
      generateDailyPracticePlan({
        targetExamDate: profile?.target_exam_date ?? null,
        dueMistakesCount: overview?.due_mistakes_count ?? 0,
        skillMetrics: overview?.skill_metrics ?? [],
        defaultDailyQuestions: 15,
      }),
    [profile?.target_exam_date, overview?.due_mistakes_count, overview?.skill_metrics]
  );

  // Map skill metrics by skill_id for instant mastery lookup inside Training sheet
  const metricsBySkillId = useMemo(() => {
    const map: Record<string, SkillPerformanceMetric> = {};
    for (const metric of overview?.skill_metrics ?? []) {
      map[metric.skill_id] = metric;
    }
    return map;
  }, [overview?.skill_metrics]);

  // Commitment streak label derived from recent activity
  const commitmentDaysCount = useMemo(() => {
    const today = activityQuery.data?.todayAttempts ?? 0;
    const yesterday = activityQuery.data?.yesterdayAttempts ?? 0;
    if (today > 0 && yesterday > 0) return 2;
    if (today > 0 || yesterday > 0) return 1;
    return 0;
  }, [activityQuery.data]);

  function handleLaunchMode(mode: QuizMode) {
    setActiveSheet(null);
    const route = MODE_ROUTES[mode];
    navigate(route, {
      state: {
        mode,
        examId: activeExam?.id ?? null,
        examSlug: activeExam?.slug ?? 'gat',
        examTitleAr,
        dailyPlan: mode === 'daily_plan' ? dailyPlan : undefined,
      },
    });
  }

  function handleNavigateGpsStep(step: GpsRouteStep) {
    setActiveSheet(null);
    if (step.id === 'mistakes') {
      handleLaunchMode('mistake_review');
      return;
    }
    if (step.id === 'weak_skill') {
      handleLaunchMode('daily_plan');
      return;
    }
    navigate('/practice/sprint');
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  const dueMistakesCount = overview?.due_mistakes_count ?? 0;
  const totalSkillsCount = overview?.skill_metrics.length ?? 0;
  const isLoading = examsLoading || analyticsQuery.isLoading;
  const loadError = analyticsQuery.error;

  const shareUrl = shareToken ? reportService.buildParentReportUrl(shareToken) : '';
  const whatsappUrl = shareToken
    ? reportService.buildWhatsAppShareUrl({
        shareToken,
        studentName: profile?.full_name || parentReportQuery.data?.student_name,
        parentPhone: profile?.parent_phone,
      })
    : '';

  const hubCards = [
    {
      id: 'plan' as const,
      title: 'خطتي للدرجة',
      description: 'مسارك اليومي والدرجة المتوقعة',
      badge: '3 مهام اليوم',
      badgeVariant: 'primary' as const,
      icon: Compass,
      iconBg: 'bg-[var(--brand-soft)] text-[var(--brand-primary)] ring-[var(--brand-border)]',
    },
    {
      id: 'training' as const,
      title: 'التدريب والتأسيس',
      description: 'أقسام ومهارات الاختبار النشط',
      badge: totalSkillsCount > 0 ? `${totalSkillsCount} مهارة متاحة` : 'خطة تكيّفية',
      badgeVariant: 'info' as const,
      icon: BookOpen,
      iconBg: 'bg-blue-50 text-blue-600 ring-blue-200',
    },
    {
      id: 'exams' as const,
      title: 'الاختبارات والسبرنت',
      description: 'سبرنت 3 دقائق ومحاكاة قياس',
      badge: 'سبرنت سريع ⚡',
      badgeVariant: 'warning' as const,
      icon: Zap,
      iconBg: 'bg-amber-50 text-amber-600 ring-amber-200',
    },
    {
      id: 'mistakes' as const,
      title: 'أخطائي ورادار الفخاخ',
      description: 'مراجعة الأخطاء وكشف الفخاخ',
      badge: dueMistakesCount > 0 ? `${dueMistakesCount} مستحق اليوم` : 'خزنة نظيفة ✓',
      badgeVariant: dueMistakesCount > 0 ? ('danger' as const) : ('success' as const),
      icon: ShieldAlert,
      iconBg: 'bg-rose-50 text-rose-600 ring-rose-200',
    },
    {
      id: 'parent' as const,
      title: 'متابعة ولي الأمر',
      description: 'تقرير 9:00 صباحاً وواتساب',
      badge: 'يومياً 9:00 ص',
      badgeVariant: 'success' as const,
      icon: BellRing,
      iconBg: 'bg-emerald-50 text-emerald-600 ring-emerald-200',
    },
  ];

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      {/* Light, Minimal Top Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-sm transition-colors">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 text-start">
              <h1 className="truncate text-sm font-extrabold text-slate-900 sm:text-base">
                مرحباً، {profile?.full_name || 'طالبنا'}
              </h1>
              <p className="truncate text-[11px] font-medium text-slate-500">
                {examTitleAr}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ExamSwitcher
              selectedExamId={activeExam?.id}
              selectedExamSlug={activeExam?.slug}
              onSelectExam={setActiveExam}
            />

            <ThemeToggle />

            <Button
              variant="ghost"
              size="sm"
              className="min-h-[44px] min-w-[44px]"
              aria-label="تحديث البيانات"
              onClick={() => {
                void analyticsQuery.refetch();
                void activityQuery.refetch();
              }}
              startIcon={
                <RefreshCw
                  className={`h-4 w-4 ${analyticsQuery.isFetching ? 'animate-spin' : ''}`}
                />
              }
            >
              <span className="hidden sm:inline">تحديث</span>
            </Button>

            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px]"
              isLoading={isSigningOut}
              startIcon={<LogOut className="h-4 w-4" />}
              onClick={() => void handleSignOut()}
            >
              خروج
            </Button>
          </div>
        </div>
      </header>

      {/* Main Calm Hub Content */}
      <main className="mx-auto max-w-5xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        {loadError ? (
          <Card padding="md" className="border-rose-200 bg-rose-50/70">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-rose-900">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
                <div>
                  <p className="font-bold">تعذّر تحميل بيانات لوحة الطالب</p>
                  <p className="mt-0.5 text-xs text-rose-800">
                    {loadError instanceof Error ? loadError.message : 'يرجى المحاولة مرة أخرى.'}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="min-h-[44px]"
                onClick={() => void analyticsQuery.refetch()}
              >
                إعادة المحاولة
              </Button>
            </div>
          </Card>
        ) : null}

        {/* Bright Minimal Welcome Strip with 2 Clean Indicators */}
        <section
          aria-label="ملخص سريع"
          className="rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-start">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-xs font-bold text-[var(--brand-text)]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                اختر وجهتك اليوم بهدوء
              </span>
              <h2 className="mt-2 text-lg font-extrabold text-slate-900 sm:text-xl">
                لوحة {examTitleAr}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                اضغط على أي بطاقة أدناه لفتح أدواتها التفاعلية مباشرة دون تشتيت.
              </p>
            </div>

            {/* Only 2 Refined Indicators: Predicted Score + Commitment Days */}
            <div className="grid grid-cols-2 gap-3 sm:shrink-0">
              <button
                type="button"
                onClick={() => setActiveSheet('plan')}
                className="flex min-h-[68px] items-center gap-3 rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/50 px-4 py-2.5 text-start transition-colors hover:bg-[var(--brand-soft)]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[var(--brand-primary)] shadow-xs">
                  <Target className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-600">الدرجة المتوقعة</p>
                  <p className="text-lg font-extrabold text-slate-900">
                    {predictedSummary.hasData ? `${predictedSummary.predictedScore} / 100` : '—'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSheet('exams')}
                className="flex min-h-[68px] items-center gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-2.5 text-start transition-colors hover:bg-amber-50"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-500 shadow-xs">
                  <Flame className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-600">أيام الالتزام</p>
                  <p className="text-lg font-extrabold text-slate-900">
                    {commitmentDaysCount > 0 ? `${commitmentDaysCount} يوم` : 'ابدأ اليوم'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        </section>

        {/* Clean 5-Card Hub Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 animate-pulse">
            {[1, 2, 3, 4, 5].map((item) => (
              <div key={item} className="h-44 rounded-3xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : (
          <section
            aria-label="الأقسام الرئيسية"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {hubCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveSheet(card.id)}
                  className="group relative flex min-h-[168px] w-full flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 text-start shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-border)] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ring-1 transition-transform duration-200 group-hover:scale-105 ${card.iconBg}`}
                    >
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <Badge variant={card.badgeVariant} size="sm">
                      {card.badge}
                    </Badge>
                  </div>

                  <div className="mt-4 space-y-1">
                    <h3 className="text-base font-extrabold text-slate-900 group-hover:text-[var(--brand-primary)] transition-colors sm:text-lg">
                      {card.title}
                    </h3>
                    <p className="text-xs font-medium text-slate-500 sm:text-sm">
                      {card.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-[var(--brand-text)]">
                    <span>افتح القائمة</span>
                    <ChevronLeft
                      className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              );
            })}
          </section>
        )}

        {/* Subtle Non-Cluttering Subscription Redemption Trigger for Free Users */}
        {!hasActiveSubscription ? (
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/80 px-4 py-3.5 text-start sm:flex-row">
            <div className="flex items-center gap-2.5 text-xs text-slate-600 sm:text-sm">
              <KeyRound className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>لديك كود تفعيل للباقة الكاملة؟ فعّله بضغطة واحدة لفتح جميع المحاكيات.</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] w-full shrink-0 sm:w-auto"
              onClick={() => setActiveSheet('redeem')}
            >
              تفعيل كود الاشتراك
            </Button>
          </div>
        ) : null}

        {/* Visual Version Confirmation Footer */}
        <footer className="flex items-center justify-center pb-20 pt-2 md:pb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-white px-3.5 py-1 text-xs font-bold text-[var(--brand-text)] shadow-xs">
            الإصدار المشرق 2.0
          </span>
        </footer>
      </main>

      {/* =================================================================== */}
      {/* 1. SHEET: خطتي للدرجة (Target-Score GPS & Predicted Score)         */}
      {/* =================================================================== */}
      <SmartHubModal
        isOpen={activeSheet === 'plan'}
        onClose={() => setActiveSheet(null)}
        title="خطتي للدرجة"
        subtitle={`مسارك اليومي والدرجة المتوقعة لـ ${examTitleAr}`}
        icon={<Compass className="h-5 w-5" />}
      >
        <div className="space-y-5">
          <TargetScoreGpsCard
            activeExam={activeExam}
            userId={user?.id}
            overview={overview}
            profileExamDate={profile?.target_exam_date ?? null}
            onNavigateStep={handleNavigateGpsStep}
            onStartRescueSprint={() => {
              setActiveSheet(null);
              navigate('/practice/sprint');
            }}
          />

          <PredictedScoreGaugeCard
            examTitleAr={examTitleAr}
            overview={overview}
            onStartSprint={() => {
              setActiveSheet(null);
              navigate('/practice/sprint');
            }}
            onStartDiagnostic={() => handleLaunchMode('diagnostic')}
          />
        </div>
      </SmartHubModal>

      {/* =================================================================== */}
      {/* 2. SHEET: التدريب والتأسيس (Sections & Collapsible Skills)          */}
      {/* =================================================================== */}
      <SmartHubModal
        isOpen={activeSheet === 'training'}
        onClose={() => setActiveSheet(null)}
        title="التدريب والتأسيس"
        subtitle={`أقسام ومهارات ${examTitleAr} مع نسب الإتقان`}
        icon={<BookOpen className="h-5 w-5" />}
      >
        <div className="space-y-4">
          {sectionsQuery.isLoading || skillsQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-10 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--brand-primary)]" />
              <span>جارٍ تحميل أقسام ومهارات الاختبار...</span>
            </div>
          ) : (sectionsQuery.data?.length ?? 0) > 0 ? (
            <div className="space-y-3">
              {(sectionsQuery.data ?? []).map((section) => {
                const sectionSkills = (skillsQuery.data ?? []).filter(
                  (sk) => sk.section_id === section.id
                );
                const isExpanded =
                  expandedSectionId === section.id ||
                  (expandedSectionId === null && section.id === sectionsQuery.data?.[0]?.id);

                return (
                  <div
                    key={section.id}
                    className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedSectionId(isExpanded ? '__none__' : section.id)
                      }
                      className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3.5 text-start transition-colors hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <h3 className="text-sm font-extrabold text-slate-900 sm:text-base">
                          {section.title_ar}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {sectionSkills.length} مهارة فرعية
                        </p>
                      </div>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-slate-500 transition-transform duration-200 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isExpanded ? (
                      <div className="space-y-2.5 border-t border-slate-100 bg-slate-50/60 p-4">
                        {sectionSkills.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            لا توجد مهارات مضافة في هذا القسم بعد.
                          </p>
                        ) : (
                          sectionSkills.map((skill) => {
                            const metric = metricsBySkillId[skill.id];
                            const masteryPct =
                              metric && metric.attempts_count > 0
                                ? Math.max(0, Math.min(100, Math.round((1 - metric.wrong_rate) * 100)))
                                : 0;

                            return (
                              <div
                                key={skill.id}
                                className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                              >
                                <div className="min-w-0 flex-1 space-y-1.5">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-sm font-bold text-slate-900">
                                      {skill.title_ar}
                                    </span>
                                    <span className="text-xs font-extrabold text-[var(--brand-text)]">
                                      {metric && metric.attempts_count > 0
                                        ? `إتقان ${masteryPct}%`
                                        : 'جديدة'}
                                    </span>
                                  </div>
                                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                    <div
                                      className="h-full rounded-full bg-[var(--brand-primary)] transition-all"
                                      style={{
                                        width: `${metric && metric.attempts_count > 0 ? Math.max(8, masteryPct) : 0}%`,
                                      }}
                                    />
                                  </div>
                                </div>

                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="min-h-[44px] shrink-0"
                                  startIcon={<Play className="h-3.5 w-3.5" />}
                                  onClick={() => handleLaunchMode('daily_plan')}
                                >
                                  ابدأ التدريب
                                </Button>
                              </div>
                            );
                          })
                        )}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : null}

          <WeakestSkillsCard
            skills={overview?.skill_metrics ?? []}
            totalAttempts={overview?.total_attempts ?? 0}
            onStartDiagnostic={() => handleLaunchMode('diagnostic')}
          />
        </div>
      </SmartHubModal>

      {/* =================================================================== */}
      {/* 3. SHEET: الاختبارات والسبرنت (Sprint + Quick Sim + Official Sim)   */}
      {/* =================================================================== */}
      <SmartHubModal
        isOpen={activeSheet === 'exams'}
        onClose={() => setActiveSheet(null)}
        title="الاختبارات والسبرنت"
        subtitle={`اختر نمط الاختبار المناسب لوقتك في ${examTitleAr}`}
        icon={<Zap className="h-5 w-5" />}
      >
        <div className="space-y-3.5">
          {/* Option 1: 3-Minute Sprint */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-200 bg-gradient-to-l from-amber-50/80 via-white to-white p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-xs">
                <Zap className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    بدء سبرنت الـ 3 دقائق ⚡
                  </h3>
                  <Badge variant="warning" size="sm">
                    5 أسئلة • 3 دقائق
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  جولة سريعة ترفع سرعة البديهة وتمنحك بطاقة إنجاز فورية.
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              size="md"
              className="min-h-[46px] w-full shrink-0 sm:w-auto"
              onClick={() => {
                setActiveSheet(null);
                navigate('/practice/sprint');
              }}
            >
              ابدأ السبرنت
            </Button>
          </div>

          {/* Option 2: Quick CBT Simulation */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-[var(--brand-border)] bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
                <Timer className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    محاكاة سريعة (CBT)
                  </h3>
                  <Badge variant="primary" size="sm">
                    12 سؤالاً • 12 دقيقة
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  تدريب مركّز ببيئة اختبار قياس الحقيقية ومؤقت تنازلي.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="md"
              className="min-h-[46px] w-full shrink-0 sm:w-auto"
              onClick={() => handleLaunchMode('cbt_sim')}
            >
              افتح المحاكي السريع
            </Button>
          </div>

          {/* Option 3: Official Full CBT Simulation */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
                <Trophy className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    محاكاة كاملة رسمية
                  </h3>
                  <Badge variant="neutral" size="sm">
                    {isStepExam ? '100 سؤال • 165 دقيقة' : '120 سؤالاً • 125 دقيقة'}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  تجربة الاختبار الكاملة بتوزيع صعوبة متدرّج ووضع التركيز الهادئ.
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              size="md"
              className="min-h-[46px] w-full shrink-0 sm:w-auto"
              onClick={() => handleLaunchMode('cbt_sim')}
            >
              ابدأ المحاكاة الكاملة
            </Button>
          </div>

          {/* Quick Diagnostic Entry */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-3 sm:flex-row">
            <span className="text-xs font-semibold text-slate-600">
              جديد على هذا الاختبار؟ ابدأ بالاختبار التشخيصي المجاني لتحديد مستواك بدقة.
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="min-h-[44px] shrink-0"
              onClick={() => handleLaunchMode('diagnostic')}
            >
              الاختبار التشخيصي المجاني
            </Button>
          </div>
        </div>
      </SmartHubModal>

      {/* =================================================================== */}
      {/* 4. SHEET: أخطائي ورادار الفخاخ (Mistakes + Trap Radar + Speed)      */}
      {/* =================================================================== */}
      <SmartHubModal
        isOpen={activeSheet === 'mistakes'}
        onClose={() => setActiveSheet(null)}
        title="أخطائي ورادار الفخاخ"
        subtitle="مراجعة التكرار المتباعد وتحليل أسباب الأخطاء والسرعة"
        icon={<Radar className="h-5 w-5" />}
      >
        <div className="space-y-4">
          {/* Due Mistakes Hero */}
          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-rose-200 bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <ShieldAlert className="h-6 w-6" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {dueMistakesCount > 0
                    ? `لديك ${dueMistakesCount} سؤال مستحق للمراجعة اليوم`
                    : 'خزنة أخطائك نظيفة تماماً اليوم!'}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  يتقن السؤال تلقائياً عند حله بشكل صحيح وسريع مرتين متتاليتين.
                </p>
              </div>
            </div>
            <Button
              variant="primary"
              size="md"
              className="min-h-[46px] w-full shrink-0 sm:w-auto"
              onClick={() => handleLaunchMode('mistake_review')}
            >
              ابدأ مراجعة اليوم
            </Button>
          </div>

          {/* Live Speed × Accuracy Quadrants Summary */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">
                رادار السرعة والدقة ({examTitleAr})
              </h3>
              <span className="text-xs font-semibold text-slate-500">
                {overview?.total_attempts ?? 0} محاولة
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>سريع ومتقن</span>
                </div>
                <p className="mt-1 text-xl font-extrabold text-emerald-900">
                  {overview?.quadrant_counts.fast_correct ?? 0}
                </p>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                  <span>صحيح لكن بطيء</span>
                </div>
                <p className="mt-1 text-xl font-extrabold text-amber-900">
                  {overview?.quadrant_counts.slow_correct ?? 0}
                </p>
              </div>

              <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-orange-800">
                  <Zap className="h-4 w-4" aria-hidden="true" />
                  <span>تسرّع (خطأ سريع)</span>
                </div>
                <p className="mt-1 text-xl font-extrabold text-orange-900">
                  {overview?.quadrant_counts.rushed_wrong ?? 0}
                </p>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-rose-800">
                  <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  <span>فجوة معرفية</span>
                </div>
                <p className="mt-1 text-xl font-extrabold text-rose-900">
                  {overview?.quadrant_counts.slow_wrong ?? 0}
                </p>
              </div>
            </div>
          </div>

          {/* Direct Links to Full Mistake Notebook & Trap Radar */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <Button
              variant="outline"
              size="md"
              className="min-h-[46px]"
              onClick={() => handleLaunchMode('mistake_review')}
            >
              فتح دفتر الأخطاء الكامل
            </Button>
            <Button
              variant="outline"
              size="md"
              className="min-h-[46px]"
              startIcon={<Radar className="h-4 w-4" />}
              onClick={() => handleLaunchMode('mistake_review')}
            >
              استعراض رادار الفخاخ التفصيلي
            </Button>
          </div>
        </div>
      </SmartHubModal>

      {/* =================================================================== */}
      {/* 5. SHEET: متابعة ولي الأمر (9:00 AM KSA Report & WhatsApp)          */}
      {/* =================================================================== */}
      <SmartHubModal
        isOpen={activeSheet === 'parent'}
        onClose={() => setActiveSheet(null)}
        title="متابعة ولي الأمر"
        subtitle="التقرير التلقائي اليومي الساعة 9:00 صباحاً ومشاركة واتساب"
        icon={<BellRing className="h-5 w-5" />}
      >
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px]"
              startIcon={<ExternalLink className="h-4 w-4" />}
              onClick={() => {
                setActiveSheet(null);
                navigate('/parent');
              }}
            >
              فتح بوابة ولي الأمر الكاملة
            </Button>
          </div>

          {parentReportQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-10 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--brand-primary)]" />
              <span>جارٍ تجهيز تقرير ولي الأمر...</span>
            </div>
          ) : parentReportQuery.data ? (
            <ParentReportViewCard
              report={parentReportQuery.data}
              shareUrl={shareUrl}
              whatsappUrl={whatsappUrl}
              userId={user?.id}
              defaultParentPhone={profile?.parent_phone}
              dueMistakesCount={dueMistakesCount}
              hasActiveSubscription={hasActiveSubscription}
              subscription={subscription}
              showSubscriptionAndDue
            />
          ) : (
            <Card padding="md" className="text-center space-y-3">
              <p className="text-sm font-semibold text-slate-700">
                يمكنك ضبط التقرير التلقائي اليومي (9:00 صباحاً) ومشاركة رابط المتابعة من بوابة ولي
                الأمر.
              </p>
              <Button
                variant="primary"
                className="min-h-[46px]"
                onClick={() => {
                  setActiveSheet(null);
                  navigate('/parent');
                }}
              >
                الانتقال إلى بوابة ولي الأمر
              </Button>
            </Card>
          )}
        </div>
      </SmartHubModal>

      {/* Optional Access Code Redemption Sheet */}
      <SmartHubModal
        isOpen={activeSheet === 'redeem'}
        onClose={() => setActiveSheet(null)}
        title="تفعيل كود الاشتراك"
        subtitle="أدخل كود الباقة لفتح جميع المحاكيات والخطط اليومية"
        icon={<KeyRound className="h-5 w-5" />}
        maxWidthClass="sm:max-w-lg"
      >
        <AccessCodeRedemptionCard />
      </SmartHubModal>
    </div>
  );
}
