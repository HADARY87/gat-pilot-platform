import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Gauge, LogOut, RefreshCw, AlertCircle, Share2, Zap } from 'lucide-react';
import { analyticsService } from '../../services';
import type { QuizMode } from '../../types/domain';
import { Badge, Button, Card, ThemeToggle } from '../../components/ui';
import { ExamSwitcher } from '../../components/ExamSwitcher';
import { useActiveExam } from '../../context/ActiveExamContext';
import { AccessCodeRedemptionCard, useAuth } from '../auth';
import { generateDailyPracticePlan } from './dailyPlanGenerator';
import { DashboardStatsRow } from './DashboardStatsRow';
import { PredictedScoreGaugeCard } from './PredictedScoreGaugeCard';
import { TargetScoreGpsCard } from './TargetScoreGpsCard';
import type { GpsRouteStep } from './targetScoreGps';
import { DailyPracticePlanCard } from './DailyPracticePlanCard';
import { WeakestSkillsCard } from './WeakestSkillsCard';
import { PracticeModesGrid } from './PracticeModesGrid';

const MODE_ROUTES: Record<QuizMode, string> = {
  diagnostic: '/practice/diagnostic',
  daily_plan: '/practice/daily-plan',
  mistake_review: '/mistakes',
  cbt_sim: '/practice/cbt',
};

export function DashboardPage() {
  const navigate = useNavigate();
  const redemptionRef = useRef<HTMLDivElement | null>(null);
  const { user, profile, subscription, hasActiveSubscription, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  // Guardrail 5: Resolve active exam dynamically via ActiveExamContext (supports GAT, STEP, Tahsili)
  const { activeExam, setActiveExam, isLoading: examsLoading } = useActiveExam();

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));

  const analyticsQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(hasResolvedExamId && user?.id),
  });

  const overview = analyticsQuery.data;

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

  function handleLaunchMode(mode: QuizMode) {
    const route = MODE_ROUTES[mode];
    navigate(route, {
      state: {
        mode,
        examId: activeExam?.id ?? null,
        examSlug: activeExam?.slug ?? 'gat',
        examTitleAr: activeExam?.title_ar ?? 'اختبار القدرات العامة',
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

  function handleFocusRedemption() {
    redemptionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const input = document.getElementById('access-code-input');
    if (input instanceof HTMLInputElement) {
      input.focus();
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  const isLoading = examsLoading || analyticsQuery.isLoading;
  const loadError = analyticsQuery.error;

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 ps-4 pe-4 py-3 sm:ps-6 sm:pe-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-sm transition-colors">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 text-start">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                  مرحباً، {profile?.full_name || 'طالبنا'}
                </h1>
                {activeExam ? (
                  <Badge variant="primary" size="sm">
                    {activeExam.title_ar}
                  </Badge>
                ) : null}
              </div>
              <p className="truncate text-xs text-slate-500">
                لوحة المتابعة التكيّفية وخطة التدريب اليومية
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
              variant="outline"
              size="sm"
              startIcon={<Share2 className="h-4 w-4 text-teal-700" />}
              onClick={() => navigate('/parent')}
            >
              <span className="hidden sm:inline">تقرير ولي الأمر</span>
              <span className="sm:hidden">ولي الأمر</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              aria-label="تحديث البيانات"
              onClick={() => {
                void analyticsQuery.refetch();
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
              isLoading={isSigningOut}
              startIcon={<LogOut className="h-4 w-4" />}
              onClick={() => void handleSignOut()}
            >
              خروج
            </Button>
          </div>
        </div>
      </header>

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
                onClick={() => {
                  void analyticsQuery.refetch();
                }}
              >
                إعادة المحاولة
              </Button>
            </div>
          </Card>
        ) : null}

        {isLoading ? (
          <div className="space-y-4 animate-pulse" aria-label="جارٍ تحميل لوحة الطالب">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[1, 2, 3, 4].map((item) => (
                <div key={item} className="h-24 rounded-2xl border border-slate-200 bg-white" />
              ))}
            </div>
            <div className="h-56 rounded-2xl border border-slate-200 bg-white" />
            <div className="h-64 rounded-2xl border border-slate-200 bg-white" />
          </div>
        ) : (
          <>
            <TargetScoreGpsCard
              activeExam={activeExam}
              userId={user?.id}
              overview={overview}
              profileExamDate={profile?.target_exam_date ?? null}
              onNavigateStep={handleNavigateGpsStep}
              onStartRescueSprint={() => navigate('/practice/sprint')}
            />

            <PredictedScoreGaugeCard
              examTitleAr={activeExam?.title_ar ?? 'الاختبار النشط'}
              overview={overview}
              onStartSprint={() => navigate('/practice/sprint')}
              onStartDiagnostic={() => handleLaunchMode('diagnostic')}
            />

            <DashboardStatsRow
              daysRemaining={dailyPlan.daysRemaining}
              targetExamDate={profile?.target_exam_date ?? null}
              estimatedScore={overview?.estimated_score ?? 50}
              accuracyPct={overview?.accuracy_pct ?? 0}
              totalAttempts={overview?.total_attempts ?? 0}
              dueMistakesCount={overview?.due_mistakes_count ?? 0}
              hasActiveSubscription={hasActiveSubscription}
              subscription={subscription}
            />

            {/* 3-Minute Micro-Sprint Launch Card */}
            <Card
              padding="md"
              className="border-amber-200 bg-gradient-to-l from-amber-50/80 via-white to-white shadow-sm"
            >
              <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-sm">
                    <Zap className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="text-start">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                        سبرنت الـ 3 دقائق ⚡
                      </h2>
                      <Badge variant="warning">5 أسئلة • 3 دقائق</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                      جولة تنشيط سريعة لـ <strong>{activeExam?.title_ar ?? 'الاختبار النشط'}</strong>{' '}
                      تختبر سرعة بديهتك وتمنحك بطاقة إنجاز قابلة للمشاركة.
                    </p>
                  </div>
                </div>

                <Button
                  variant="primary"
                  size="md"
                  startIcon={<Zap className="h-4 w-4" />}
                  onClick={() => navigate('/practice/sprint')}
                  className="w-full sm:w-auto sm:min-w-[180px]"
                >
                  ابدأ السبرنت الآن
                </Button>
              </div>
            </Card>

            <DailyPracticePlanCard
              plan={dailyPlan}
              hasActiveSubscription={hasActiveSubscription}
              onStartDailyPlan={() => handleLaunchMode('daily_plan')}
              onStartDiagnostic={() => handleLaunchMode('diagnostic')}
              onFocusRedemption={handleFocusRedemption}
            />

            <WeakestSkillsCard
              skills={overview?.skill_metrics ?? []}
              totalAttempts={overview?.total_attempts ?? 0}
              onStartDiagnostic={() => handleLaunchMode('diagnostic')}
            />

            <PracticeModesGrid
              hasActiveSubscription={hasActiveSubscription}
              dueMistakesCount={overview?.due_mistakes_count ?? 0}
              onLaunchMode={handleLaunchMode}
              onFocusRedemption={handleFocusRedemption}
            />

            <div ref={redemptionRef}>
              <AccessCodeRedemptionCard />
            </div>
          </>
        )}

        <footer className="flex items-center justify-center pb-20 pt-2 md:pb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-border)] bg-white px-3.5 py-1 text-xs font-bold text-[var(--brand-text)] shadow-xs">
            الإصدار المشرق 2.0
          </span>
        </footer>
      </main>
    </div>
  );
}

