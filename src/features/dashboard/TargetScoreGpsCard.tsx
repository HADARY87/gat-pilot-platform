import { useEffect, useMemo, useState } from 'react';
import { formatUiText as fmtGat } from '../../lib/arabicNotation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  CheckCircle2,
  Compass,
  Clock,
  Flame,
  Navigation,
  Settings2,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react';
import { analyticsService } from '../../services';
import type { Exam, StudentAnalyticsOverview, UUID } from '../../types/domain';
import { Badge, Button, Card, Modal } from '../../components/ui';
import { PRELIMINARY_OVERALL_THRESHOLD } from './predictedScore';
import {
  buildTargetScoreGpsPlan,
  DAILY_MINUTES_PRESETS,
  getDefaultExamDate,
  readLocalGpsSettings,
  saveLocalGpsSettings,
  TARGET_SCORE_PRESETS,
  type GpsRouteStep,
  type TargetScoreGpsSettings,
} from './targetScoreGps';

export interface TargetScoreGpsCardProps {
  activeExam: Exam | null;
  userId?: UUID;
  overview: StudentAnalyticsOverview | undefined;
  profileExamDate?: string | null;
  onNavigateStep: (step: GpsRouteStep) => void;
  onStartRescueSprint: () => void;
}

export function TargetScoreGpsCard({
  activeExam,
  userId,
  overview,
  profileExamDate,
  onNavigateStep,
  onStartRescueSprint,
}: TargetScoreGpsCardProps) {
  const queryClient = useQueryClient();
  const examKey = activeExam?.slug || activeExam?.id || 'gat';
  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));

  // Local immediate state so UI renders instantaneously with zero flicker
  const [settings, setSettings] = useState<TargetScoreGpsSettings>(() =>
    readLocalGpsSettings(examKey, profileExamDate)
  );
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [draftTargetScore, setDraftTargetScore] = useState(settings.targetScore);
  const [draftExamDate, setDraftExamDate] = useState(
    settings.examDate || getDefaultExamDate(60)
  );
  const [draftDailyMinutes, setDraftDailyMinutes] = useState(settings.dailyMinutes);
  const [isSaving, setIsSaving] = useState(false);

  // Sync local settings whenever active exam switches
  useEffect(() => {
    const local = readLocalGpsSettings(examKey, profileExamDate);
    setSettings(local);
  }, [examKey, profileExamDate]);

  // Dual persistence read: fetch DB goal if available, fallback cleanly to localStorage
  const goalQuery = useQuery({
    queryKey: ['student-exam-goal', activeExam?.id, userId],
    queryFn: () => analyticsService.getExamGoal(activeExam!.id, userId),
    enabled: Boolean(hasResolvedExamId && userId),
    staleTime: 60_000,
  });

  useEffect(() => {
    if (goalQuery.data) {
      const merged: TargetScoreGpsSettings = {
        targetScore: goalQuery.data.targetScore,
        examDate: goalQuery.data.examDate || settings.examDate || getDefaultExamDate(60),
        dailyMinutes: goalQuery.data.dailyMinutes,
      };
      setSettings(merged);
      saveLocalGpsSettings(examKey, merged);
    }
  }, [goalQuery.data, examKey]);

  const activityQuery = useQuery({
    queryKey: ['student-recent-activity', userId],
    queryFn: () => analyticsService.getRecentActivitySummary(userId),
    enabled: Boolean(userId),
    staleTime: 30_000,
  });

  const plan = useMemo(
    () =>
      buildTargetScoreGpsPlan({
        settings,
        overview,
        activity: activityQuery.data ?? {
          todayAttempts: 0,
          yesterdayAttempts: 0,
          hasPriorHistory: false,
        },
      }),
    [settings, overview, activityQuery.data]
  );

  function openEditModal() {
    setDraftTargetScore(settings.targetScore);
    setDraftExamDate(settings.examDate || getDefaultExamDate(60));
    setDraftDailyMinutes(settings.dailyMinutes);
    setIsModalOpen(true);
  }

  async function handleSaveSettings() {
    setIsSaving(true);
    const updated: TargetScoreGpsSettings = {
      targetScore: Math.min(100, Math.max(50, Math.round(draftTargetScore))),
      examDate: draftExamDate || null,
      dailyMinutes: Math.min(180, Math.max(10, Math.round(draftDailyMinutes))),
    };

    // 1. Immediate localStorage persistence
    setSettings(updated);
    saveLocalGpsSettings(examKey, updated);

    // 2. Safe DB upsert (non-blocking if migration hasn't run yet)
    if (hasResolvedExamId && activeExam?.id) {
      await analyticsService.upsertExamGoal(
        {
          examId: activeExam.id,
          targetScore: updated.targetScore,
          examDate: updated.examDate,
          dailyMinutes: updated.dailyMinutes,
        },
        userId
      );
      void queryClient.invalidateQueries({
        queryKey: ['student-exam-goal', activeExam.id, userId],
      });
    }

    setIsSaving(false);
    setIsModalOpen(false);
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <>
      <Card
        padding="lg"
        className="relative overflow-hidden border-[var(--brand-border)] bg-white shadow-sm"
      >
        {/* Subtle top brand accent bar */}
        <div
          className="absolute inset-x-0 top-0 h-1.5 bg-[var(--brand-primary)]"
          aria-hidden="true"
        />

        <div className="space-y-5 pt-1">
          {/* Top Header Row */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3 text-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-border)]">
                <Compass className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
                    نظام الملاحة للدرجة — GPS اليومي
                  </h2>
                  <Badge variant="primary" size="sm">
                    {activeExam?.title_ar ?? 'الاختبار النشط'}
                  </Badge>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  خريطتك اليومية الواضحة للوصول إلى{' '}
                  <strong className="text-[var(--brand-text)]">
                    {fmtGat(`درجة ${plan.settings.targetScore}`)}
                  </strong>{' '}
                  بمعدل{' '}
                  <strong className="text-slate-900">{fmtGat(`${plan.settings.dailyMinutes} دقيقة`)}</strong>{' '}
                  يومياً.
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] self-start shrink-0"
              startIcon={<Settings2 className="h-4 w-4" />}
              onClick={openEditModal}
            >
              تعديل الخطة
            </Button>
          </div>

          {/* Key GPS Telemetry Pills */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* Countdown */}
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[var(--brand-primary)] shadow-xs ring-1 ring-slate-200/80">
                <CalendarClock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-500">المتبقي على الاختبار</p>
                <p className="mt-0.5 text-lg font-extrabold text-slate-900">
                  {plan.daysRemaining !== null ? fmtGat(`${plan.daysRemaining} يوم`) : 'حدد موعدك'}
                </p>
              </div>
            </div>

            {/* Target vs Current */}
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 text-start">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-600 shadow-xs ring-1 ring-slate-200/80">
                <Target className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-xs font-medium text-slate-500">الهدف مقابل التقدير التدريبي</p>
                  {overview &&
                  overview.total_attempts > 0 &&
                  overview.total_attempts < PRELIMINARY_OVERALL_THRESHOLD ? (
                    <Badge variant="warning" size="sm">
                      تقدير مبدئي
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-0.5 flex items-baseline gap-1.5 text-lg font-extrabold text-slate-900">
                  <span className="text-[var(--brand-primary)]">{fmtGat(String(plan.settings.targetScore))}</span>
                  <span className="text-xs font-medium text-slate-400">/</span>
                  <span className="text-sm font-bold text-slate-700">
                    {plan.hasScoreData ? fmtGat(`الحالية ${plan.predictedScore}`) : 'بانتظار أول جولة'}
                  </span>
                </p>
                {overview && overview.total_attempts > 0 ? (
                  <p className="text-[11px] text-slate-500">
                    {fmtGat(`بناءً على ${overview.total_attempts} محاولة`)}
                  </p>
                ) : null}
              </div>
            </div>

            {/* Daily Completion Progress */}
            <div className="flex flex-col justify-center rounded-2xl border border-[var(--brand-border)] bg-[var(--brand-soft)]/50 p-3.5 text-start">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-700">إنجاز مسار اليوم</span>
                <span className="font-extrabold text-[var(--brand-text)]">
                  {fmtGat(`${plan.dailyProgressPct}%`)}
                </span>
              </div>
              <div
                className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-[var(--brand-border)]/60"
                role="progressbar"
                aria-valuenow={plan.dailyProgressPct}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="نسبة إنجاز المسار اليومي"
              >
                <div
                  className="h-full rounded-full bg-[var(--brand-primary)] transition-all duration-500"
                  style={{ width: `${Math.max(plan.dailyProgressPct, plan.todayAttempts > 0 ? 8 : 0)}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-slate-600">
                {fmtGat(`${plan.todayAttempts} من ${plan.todayTargetQuestions} سؤال مستهدف اليوم`)}
              </p>
            </div>
          </div>

          {/* Calm Auto-Recalculate Banner (No Blame) */}
          {plan.recalculated && plan.recalculateMessageAr ? (
            <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/90 p-4 text-start sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-xs">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-amber-900 sm:text-sm">
                    إعادة حساب ذكية للمسار
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-800 sm:text-sm">
                    {fmtGat(plan.recalculateMessageAr)}
                  </p>
                </div>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="min-h-[44px] w-full shrink-0 sm:w-auto"
                startIcon={<Zap className="h-4 w-4" />}
                onClick={onStartRescueSprint}
              >
                {fmtGat('جلسة إنقاذ (5 دقائق)')}
              </Button>
            </div>
          ) : null}

          {/* 3 Actionable Daily Route Steps */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {plan.steps.map((step, index) => {
              const isNext = plan.nextStep.id === step.id && !step.completed;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => onNavigateStep(step)}
                  className={[
                    'group flex min-h-[84px] w-full flex-col justify-between rounded-2xl border p-3.5 text-start transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]',
                    step.completed
                      ? 'border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50'
                      : isNext
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)]/45 shadow-xs hover:bg-[var(--brand-soft)]/70'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70',
                  ].join(' ')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={[
                          'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold',
                          step.completed
                            ? 'bg-emerald-600 text-white'
                            : isNext
                              ? 'bg-[var(--brand-primary)] text-white'
                              : 'bg-slate-100 text-slate-600',
                        ].join(' ')}
                      >
                        {step.completed ? (
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          fmtGat(String(index + 1))
                        )}
                      </span>
                      <span className="text-xs font-bold text-slate-900 sm:text-sm">
                        {fmtGat(step.titleAr)}
                      </span>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {fmtGat(`${step.minutes} د`)}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                    {fmtGat(step.subtitleAr)}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Primary Hero CTA Footer */}
          <div className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Flame className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
              <span>
                الخطوة التالية الموصى بها:{' '}
                <strong className="text-slate-900">{fmtGat(plan.nextStep.titleAr)}</strong> (
                {fmtGat(`${plan.nextStep.minutes} دقائق`)})
              </span>
            </div>

            <Button
              variant="primary"
              size="lg"
              className="min-h-[48px] w-full sm:w-auto"
              startIcon={<Navigation className="h-4 w-4" />}
              onClick={() => onNavigateStep(plan.nextStep)}
            >
              أكمل مسارك اليومي
            </Button>
          </div>
        </div>
      </Card>

      {/* Edit GPS Plan Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="تخصيص مسارك للدرجة المستهدفة"
        description={`اضبط هدفك وموعد اختبارك لـ ${activeExam?.title_ar ?? 'الاختبار النشط'} لنرتب لك خطتك اليومية بدقة.`}
        footer={
          <>
            <Button
              variant="outline"
              size="md"
              className="min-h-[44px]"
              onClick={() => setIsModalOpen(false)}
            >
              إلغاء
            </Button>
            <Button
              variant="primary"
              size="md"
              className="min-h-[44px]"
              isLoading={isSaving}
              onClick={() => void handleSaveSettings()}
            >
              حفظ الخطة
            </Button>
          </>
        }
      >
        <div className="space-y-5 text-start">
          {/* Target Score */}
          <div>
            <label className="block text-sm font-bold text-slate-800">
              {fmtGat('الدرجة المستهدفة (من 100)')}
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              اختر الدرجة التي تطمح لتحقيقها في الاختبار الفعلي.
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {TARGET_SCORE_PRESETS.map((score) => {
                const selected = draftTargetScore === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setDraftTargetScore(score)}
                    className={[
                      'min-h-[44px] rounded-xl border text-sm font-extrabold transition-colors',
                      selected
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    {fmtGat(`${score}+`)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Exam Date */}
          <div>
            <label htmlFor="gps-exam-date" className="block text-sm font-bold text-slate-800">
              تاريخ الاختبار المتوقع
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              يُستخدم لحساب العدّ التنازلي وتوزيع المجهود بهدوء على الأيام المتبقية.
            </p>
            <input
              id="gps-exam-date"
              type="date"
              min={todayIso}
              value={draftExamDate}
              onChange={(e) => setDraftExamDate(e.target.value)}
              className="mt-2.5 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
            />
          </div>

          {/* Daily Available Minutes */}
          <div>
            <label className="block text-sm font-bold text-slate-800">
              الوقت اليومي المتاح للمذاكرة
            </label>
            <p className="mt-0.5 text-xs text-slate-500">
              الاستمرارية اليومية بوقت واقعي أفضل من جلسات متقطعة طويلة.
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {DAILY_MINUTES_PRESETS.map((mins) => {
                const selected = draftDailyMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDraftDailyMinutes(mins)}
                    className={[
                      'min-h-[44px] rounded-xl border text-sm font-extrabold transition-colors',
                      selected
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    {fmtGat(`${mins} د`)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </Modal>
    </>
  );
}
