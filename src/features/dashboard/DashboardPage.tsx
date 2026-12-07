import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertCircle,
  Bell,
  BellRing,
  BookOpenCheck,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Flame,
  KeyRound,
  Loader2,
  Play,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { analyticsService, examService, reportService } from '../../services';
import { buildExamScopedParentReport } from '../../services/report.service';
import { aggregateStepSkillMetrics } from '../../lib/stepSections';
import type { QuizMode } from '../../types/domain';
import { Button, Card, SmartHubModal } from '../../components/ui';
import { useActiveExam } from '../../context/ActiveExamContext';
import { AccessCodeRedemptionCard, useAuth } from '../auth';
import { ParentReportViewCard } from '../parent-portal';
import { generateDailyPracticePlan } from './dailyPlanGenerator';
import { PredictedScoreGaugeCard } from './PredictedScoreGaugeCard';
import { TargetScoreGpsCard } from './TargetScoreGpsCard';
import { StudentDailyReminderPanel } from './StudentDailyReminderPanel';
import { DailyLessonCard } from '../../components/dashboard/DailyLessonCard';
import type { GpsRouteStep } from './targetScoreGps';

const MODE_ROUTES: Record<QuizMode, string> = {
  diagnostic: '/practice/diagnostic',
  daily_plan: '/practice/daily-plan',
  mistake_review: '/mistakes',
  cbt_sim: '/practice/cbt',
};

/**
 * Ultra-Calm, Zero-Duplication Student Dashboard ("بوصلة اليوم").
 * Navigation to التدريب (/practice), المحاكي (/practice/cbt), and أخطائي (/mistakes)
 * lives exclusively in the unified 4-tab AppTopNav / MobileBottomNav.
 */
export function DashboardPage() {
  const navigate = useNavigate();
  const { user, profile, subscription, hasActiveSubscription, refreshProfile } = useAuth();
  const [activeModal, setActiveModal] = useState<'reminder' | 'parent' | 'redeem' | null>(null);

  const { activeExam, isLoading: examsLoading } = useActiveExam();

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));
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

  const isStepExam = activeExam?.slug === 'step';
  const shareToken = profile?.parent_share_token ?? '';
  const parentReportQuery = useQuery({
    queryKey: ['dashboard-parent-report', shareToken],
    queryFn: () => reportService.getParentReport(shareToken),
    enabled: Boolean(activeModal === 'parent' && shareToken),
    staleTime: 60_000,
  });

  const sectionsQuery = useQuery({
    queryKey: ['exam-sections', activeExam?.id],
    queryFn: () => examService.getSectionsByExam(activeExam!.id),
    enabled: Boolean(hasResolvedExamId && isStepExam),
  });

  const skillsQuery = useQuery({
    queryKey: ['exam-skills', activeExam?.id],
    queryFn: () => examService.getSkillsByExam(activeExam!.id),
    enabled: Boolean(hasResolvedExamId && isStepExam),
  });

  const overview = analyticsQuery.data;

  const unifiedParentReport = useMemo(() => {
    const stepSkillMetrics =
      isStepExam && overview
        ? aggregateStepSkillMetrics(
            sectionsQuery.data ?? [],
            skillsQuery.data ?? [],
            overview.skill_metrics
          )
        : undefined;

    return buildExamScopedParentReport({
      baseReport: parentReportQuery.data,
      overview,
      studentName: profile?.full_name,
      targetExamDate: profile?.target_exam_date,
      overrideSkillMetrics: stepSkillMetrics,
    });
  }, [
    isStepExam,
    overview,
    parentReportQuery.data,
    profile?.full_name,
    profile?.target_exam_date,
    sectionsQuery.data,
    skillsQuery.data,
  ]);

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

  const commitmentDaysCount = useMemo(() => {
    const today = activityQuery.data?.todayAttempts ?? 0;
    const yesterday = activityQuery.data?.yesterdayAttempts ?? 0;
    if (today > 0 && yesterday > 0) return 2;
    if (today > 0 || yesterday > 0) return 1;
    return 0;
  }, [activityQuery.data]);

  function handleLaunchMode(mode: QuizMode) {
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

  const isLoading = examsLoading || analyticsQuery.isLoading;
  const loadError = analyticsQuery.error;

  const shareUrl = shareToken ? reportService.buildParentReportUrl(shareToken) : '';
  const whatsappUrl = shareToken
    ? reportService.buildWhatsAppShareUrl({
        shareToken,
        studentName: profile?.full_name || parentReportQuery.data?.student_name,
        examTitleAr,
        parentPhone: profile?.parent_phone,
      })
    : '';

  return (
    <main className="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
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

      {/* 1. Short Calm Greeting + Commitment Days Indicator */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-start">
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
            أهلاً، {profile?.full_name || 'طالبنا'} 👋
          </h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500 sm:text-sm">
            بوصلة اليوم لـ <strong className="text-slate-700">{examTitleAr}</strong>
          </p>
        </div>

        <div className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-amber-200/90 bg-white px-4 py-2 shadow-xs">
          <Flame className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-600">أيام الالتزام:</span>
          <span className="text-sm font-extrabold text-slate-900">
            {commitmentDaysCount > 0 ? `${commitmentDaysCount} يوم` : 'ابدأ اليوم'}
          </span>
        </div>
      </section>

      {/* 1.5 Morning Habit Card: Start Your Day with 5 SRS Mistakes */}
      {!isLoading ? (
        <Card
          padding="md"
          className={
            (overview?.due_mistakes_count ?? 0) > 0
              ? 'border-amber-200 bg-gradient-to-l from-amber-50/75 via-white to-white shadow-sm'
              : 'border-emerald-200 bg-gradient-to-l from-emerald-50/60 via-white to-white shadow-sm'
          }
        >
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5 text-start">
              <div
                className={[
                  'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-xs',
                  (overview?.due_mistakes_count ?? 0) > 0
                    ? 'bg-amber-500 text-white'
                    : 'bg-emerald-600 text-white',
                ].join(' ')}
              >
                {(overview?.due_mistakes_count ?? 0) > 0 ? (
                  <Sun className="h-6 w-6" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-slate-900">
                    ابدأ يومك بـ 5 أسئلة من دفتر أخطائك
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                    <BookOpenCheck className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                    تكرار متباعد SRS
                  </span>
                </div>
                {(overview?.due_mistakes_count ?? 0) > 0 ? (
                  <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                    لديك{' '}
                    <strong className="text-amber-800">
                      {overview?.due_mistakes_count} سؤال مستحق
                    </strong>{' '}
                    للمراجعة اليوم — جولة سريعة من 5 أسئلة تثبّت حفظك وتبني سلسلة التزامك اليومية.
                  </p>
                ) : (
                  <p className="text-xs leading-relaxed text-emerald-900 sm:text-sm">
                    <strong>دفتر أخطائك نظيف اليوم! 👏</strong> رائع — استمر في بناء سلسلتك اليومية
                    ببدء جلسة تدريب اليوم.
                  </p>
                )}
              </div>
            </div>

            {(overview?.due_mistakes_count ?? 0) > 0 ? (
              <Button
                variant="primary"
                size="md"
                className="min-h-[46px] w-full shrink-0 sm:w-auto"
                startIcon={<Play className="h-4 w-4" />}
                onClick={() => navigate('/mistakes?morning=5')}
              >
                ابدأ جولة الصباح (5 أسئلة)
              </Button>
            ) : (
              <Button
                variant="outline"
                size="md"
                className="min-h-[46px] w-full shrink-0 border-emerald-300 text-emerald-900 hover:bg-emerald-50 sm:w-auto"
                startIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => handleLaunchMode('daily_plan')}
              >
                ابدأ تدريب اليوم
              </Button>
            )}
          </div>
        </Card>
      ) : null}

      {/* 1.6 Daily Drip Lesson Card ("جرعة اليوم") */}
      {!isLoading ? (
        <DailyLessonCard
          activeExamId={hasResolvedExamId ? activeExam?.id : undefined}
          examTitleAr={examTitleAr}
          onStartLesson={({ skillId, titleAr }) => {
            navigate('/practice/daily-plan', {
              state: {
                mode: 'daily_plan',
                examId: activeExam?.id ?? null,
                examSlug: activeExam?.slug ?? 'gat',
                examTitleAr,
                focusSkillIds: skillId ? [skillId] : undefined,
                focusSectionTitleAr: titleAr,
              },
            });
          }}
          onStartQuickPractice={() => navigate('/practice/sprint')}
        />
      ) : null}

      {/* 2. Today's Target-Score Compass (GPS + Predicted Score) */}
      {isLoading ? (
        <div className="space-y-4 animate-pulse" aria-label="جارٍ تحميل بوصلة اليوم">
          <div className="h-64 rounded-3xl border border-slate-200 bg-white" />
          <div className="h-40 rounded-3xl border border-slate-200 bg-white" />
        </div>
      ) : (
        <div className="space-y-5">
          <TargetScoreGpsCard
            activeExam={activeExam}
            userId={user?.id}
            overview={overview}
            profileExamDate={profile?.target_exam_date ?? null}
            onNavigateStep={handleNavigateGpsStep}
            onStartRescueSprint={() => navigate('/practice/sprint')}
          />

          <PredictedScoreGaugeCard
            examTitleAr={examTitleAr}
            overview={overview}
            onStartSprint={() => navigate('/practice/sprint')}
            onStartDiagnostic={() => handleLaunchMode('diagnostic')}
          />
        </div>
      )}

      {/* 3. Secondary Strips: Opt-In Student Daily Reminder (9:00 AM KSA) + Parent Portal */}
      <section className="space-y-3 pt-1">
        <button
          type="button"
          onClick={() => setActiveModal('reminder')}
          className="group flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-start shadow-xs transition-all hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/30"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-border)]">
              <Bell className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                تذكير الطالب اليومي (9:00 صباحاً بتوقيت السعودية)
              </p>
              <p className="text-xs text-slate-500">
                خطة اليوم، الأخطاء المستحقة، وسلسلة التزامك — اختياري وقابل للإيقاف في أي وقت (PDPL)
              </p>
            </div>
          </div>

          <ChevronLeft
            className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:-translate-x-1 group-hover:text-[var(--brand-primary)]"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('parent')}
          className="group flex min-h-[60px] w-full items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3.5 text-start shadow-xs transition-all hover:border-[var(--brand-border)] hover:bg-[var(--brand-soft)]/30"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                بوابة متابعة ولي الأمر (رابط عرض فقط)
              </p>
              <p className="text-xs text-slate-500">
                مشاركة ملخص {examTitleAr} عبر واتساب أو التحكم في إلغاء الرابط العام
              </p>
            </div>
          </div>

          <ChevronLeft
            className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:-translate-x-1 group-hover:text-[var(--brand-primary)]"
            aria-hidden="true"
          />
        </button>

        {!hasActiveSubscription ? (
          <div className="flex flex-col items-center justify-between gap-2.5 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-3 text-start sm:flex-row">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <KeyRound className="h-4 w-4 shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <span>لديك كود تفعيل للباقة الكاملة؟</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] w-full shrink-0 sm:w-auto"
              onClick={() => setActiveModal('redeem')}
            >
              تفعيل كود الاشتراك
            </Button>
          </div>
        ) : null}
      </section>

      {/* Trust & Version Badge Footer */}
      <footer className="flex flex-wrap items-center justify-center gap-2 pt-2 pb-4">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3.5 py-1 text-xs font-bold text-emerald-800 shadow-xs">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          برنامج صياد الأخطاء — أسئلة مدققة باستمرار
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-white px-3.5 py-1 text-xs font-bold text-[var(--brand-text)] shadow-xs">
          <Sparkles className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
          الإصدار المشرق 2.0
        </span>
      </footer>

      {/* Student Daily Reminder Sheet (Opt-in PDPL — 9:00 AM KSA) */}
      <SmartHubModal
        isOpen={activeModal === 'reminder'}
        onClose={() => setActiveModal(null)}
        title="تذكير الطالب اليومي (9:00 صباحاً)"
        subtitle="خطة اليوم، الأخطاء المستحقة، وأيام الالتزام — تحكّم كامل بالتفعيل والإيقاف"
        icon={<Bell className="h-5 w-5" />}
      >
        <StudentDailyReminderPanel
          userId={user?.id}
          examTitleAr={examTitleAr}
          dueMistakesCount={overview?.due_mistakes_count ?? 0}
          commitmentDaysCount={commitmentDaysCount}
          todayTargetQuestions={dailyPlan.totalQuestions}
        />
      </SmartHubModal>

      {/* Parent Follow-up Sheet */}
      <SmartHubModal
        isOpen={activeModal === 'parent'}
        onClose={() => setActiveModal(null)}
        title="بوابة متابعة ولي الأمر"
        subtitle={`تقرير متابعة (للعرض فقط) — ${examTitleAr}`}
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
                setActiveModal(null);
                navigate('/parent');
              }}
            >
              فتح بوابة ولي الأمر الكاملة
            </Button>
          </div>

          {parentReportQuery.isLoading && !unifiedParentReport ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-10 text-sm text-slate-600">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--brand-primary)]" />
              <span>جارٍ تجهيز تقرير ولي الأمر...</span>
            </div>
          ) : unifiedParentReport ? (
            <ParentReportViewCard
              report={unifiedParentReport}
              shareUrl={shareUrl}
              whatsappUrl={whatsappUrl}
              userId={user?.id}
              defaultParentPhone={profile?.parent_phone}
              dueMistakesCount={overview?.due_mistakes_count ?? 0}
              hasActiveSubscription={hasActiveSubscription}
              subscription={subscription}
              showSubscriptionAndDue
              onShareLinkRevoked={() => {
                void refreshProfile();
              }}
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
                  setActiveModal(null);
                  navigate('/parent');
                }}
              >
                الانتقال إلى بوابة ولي الأمر
              </Button>
            </Card>
          )}
        </div>
      </SmartHubModal>

      {/* Access Code Redemption Sheet */}
      <SmartHubModal
        isOpen={activeModal === 'redeem'}
        onClose={() => setActiveModal(null)}
        title="تفعيل كود الاشتراك"
        subtitle="أدخل كود الباقة لفتح جميع المحاكيات والخطط اليومية"
        icon={<KeyRound className="h-5 w-5" />}
        maxWidthClass="sm:max-w-lg"
      >
        <AccessCodeRedemptionCard />
      </SmartHubModal>
    </main>
  );
}
