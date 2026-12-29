import { formatUiText as fmtGat } from '../lib/arabicNotation';
import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Sparkles,
  Target,
} from 'lucide-react';
import { useActiveExam } from '../context/ActiveExamContext';
import { useAuth } from '../features/auth';
import { analyticsService } from '../services';
import { Badge, Button, Card } from './ui';
import {
  buildGoogleCalendarStudyUrl,
  buildStudyPlanFromDiagnostic,
  clampDailyMinutes,
  computeRecommendedDailyMinutes,
  formatDailyStudyDurationAr,
  loadStudyPlan,
  normalizeReminderTime,
  QUICK_DIAGNOSTIC_QUESTION_COUNT,
  requestWebPushPermission,
  saveStudyPlan,
  type StudentStudyPlan,
  type WebPushPermissionState,
} from '../lib/studyPlan';

const SIMPLE_MINUTE_PRESETS = [15, 30, 45, 60] as const;

export interface StudyPlanCardProps {
  /** Optional override when parent wants to handle the diagnostic trigger directly. */
  onStartQuickDiagnostic?: () => void;
  className?: string;
}

export const StudyPlanCard: React.FC<StudyPlanCardProps> = ({
  onStartQuickDiagnostic,
  className = '',
}) => {
  const navigate = useNavigate();
  const { activeExam } = useActiveExam();
  const { user, profile } = useAuth();

  const examKey = activeExam?.slug || activeExam?.id || 'gat';
  const examId = activeExam?.id || 'fallback-gat';
  const examSlug = activeExam?.slug || 'gat';
  const examTitleAr = activeExam?.title_ar || 'اختبار القدرات العامة (GAT)';
  const isRealExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));

  const { data: overview, isLoading: isOverviewLoading } = useQuery({
    queryKey: ['student-analytics-overview', examId, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(examId, user?.id),
    enabled: Boolean(user?.id && isRealExamId),
    staleTime: 5 * 60_000,
  });

  const [plan, setPlan] = useState<StudentStudyPlan>(() => {
    const saved = loadStudyPlan(examKey);
    if (saved) {
      return { ...saved, examId, examSlug, examTitleAr };
    }
    return buildStudyPlanFromDiagnostic({
      examId,
      examSlug,
      examTitleAr,
      accuracyPct: 65,
      targetExamDate: profile?.target_exam_date ?? null,
      defaultEmail: user?.email ?? '',
    });
  });

  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    const saved = loadStudyPlan(examKey);
    const computedAccuracy =
      saved?.lastDiagnostic?.accuracyPct ??
      (overview && overview.total_attempts > 0 ? overview.accuracy_pct : saved?.accuracyPct ?? 65);

    const nextPlan = buildStudyPlanFromDiagnostic({
      examId,
      examSlug,
      examTitleAr,
      accuracyPct: computedAccuracy,
      targetExamDate: profile?.target_exam_date ?? saved?.targetExamDate ?? null,
      skillMetrics: overview?.skill_metrics,
      existingPlan: saved,
      lastDiagnostic: saved?.lastDiagnostic ?? null,
      defaultEmail: user?.email ?? '',
      preserveCustomMinutes: Boolean(saved),
    });

    setPlan(nextPlan);
  }, [examKey, examId, examSlug, examTitleAr, overview, profile?.target_exam_date, user?.email]);

  const persistPlan = (next: StudentStudyPlan) => {
    setPlan(next);
    saveStudyPlan(next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1600);
  };

  const handleDailyMinutesChange = (nextMinutes: number) => {
    const clamped = clampDailyMinutes(nextMinutes);
    persistPlan({
      ...plan,
      dailyMinutes: clamped,
      dailyHours: Number((clamped / 60).toFixed(2)),
    });
  };

  const handleReminderTimeChange = (nextTime: string) => {
    persistPlan({
      ...plan,
      reminderTime: normalizeReminderTime(nextTime),
    });
  };

  const handleToggleInAppReminder = async () => {
    if (!plan.inAppReminderEnabled) {
      const permission: WebPushPermissionState = await requestWebPushPermission();
      persistPlan({
        ...plan,
        inAppReminderEnabled: true,
        webPushPermission: permission,
      });
      return;
    }
    persistPlan({
      ...plan,
      inAppReminderEnabled: false,
    });
  };

  const handleLaunchDiagnosticQuiz = () => {
    if (onStartQuickDiagnostic) {
      onStartQuickDiagnostic();
      return;
    }
    navigate('/practice/diagnostic', {
      state: {
        mode: 'diagnostic',
        examId,
        examSlug,
        examTitleAr,
        quickDiagnosticLimit: QUICK_DIAGNOSTIC_QUESTION_COUNT,
      },
    });
  };

  const recommendedMinutes = useMemo(
    () => computeRecommendedDailyMinutes(plan.accuracyPct, plan.targetDays),
    [plan.accuracyPct, plan.targetDays]
  );

  const googleCalendarUrl = useMemo(() => buildGoogleCalendarStudyUrl(plan), [plan]);

  return (
    <Card
      padding="md"
      className={`overflow-x-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs ${className}`}
    >
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-extrabold text-[#090D16] sm:text-base">
              خطتك اليومية
            </h2>
          </div>

          {savedNotice ? (
            <Badge variant="success" size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
              تم الحفظ
            </Badge>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              startIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={handleLaunchDiagnosticQuiz}
            >
              تشخيص سريع
            </Button>
          )}
        </div>

        {/* 3 Calm Stats */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-slate-200 bg-[#FAF8F5] px-2 py-2.5">
            <div className="text-[11px] font-semibold text-slate-500">الدقة</div>
            <div className="mt-0.5 font-en text-base font-extrabold tabular-nums text-[#090D16]" dir="ltr">
              {isOverviewLoading ? '...' : `${plan.accuracyPct}%`}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#FAF8F5] px-2 py-2.5">
            <div className="text-[11px] font-semibold text-slate-500">الموصى به</div>
            <div className="mt-0.5 text-sm font-extrabold text-[#090D16] tabular-nums">
              {fmtGat(formatDailyStudyDurationAr(recommendedMinutes))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#FAF8F5] px-2 py-2.5">
            <div className="text-[11px] font-semibold text-slate-500">المتبقي</div>
            <div className="mt-0.5 text-sm font-extrabold text-[#090D16] tabular-nums">
              {fmtGat(`${plan.targetDays} يوماً`)}
            </div>
          </div>
        </div>

        {/* Daily Minutes: 4 Clear Presets */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>مدة تدريبك اليومي</span>
            <span className="font-bold text-[var(--brand-primary)]">
              {fmtGat(formatDailyStudyDurationAr(plan.dailyMinutes))}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {SIMPLE_MINUTE_PRESETS.map((mins) => {
              const active = plan.dailyMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleDailyMinutesChange(mins)}
                  className={`min-h-[40px] rounded-xl border text-xs font-extrabold transition-colors ${
                    active
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {mins} د
                </button>
              );
            })}
          </div>
        </div>

        {/* Compact Reminder Row */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <label className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-[#FAF8F5] px-2.5 text-xs text-slate-700">
            <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <input
              type="time"
              dir="ltr"
              aria-label="وقت التذكير اليومي"
              value={plan.reminderTime}
              onChange={(e) => handleReminderTimeChange(e.target.value)}
              className="bg-transparent font-en text-xs font-bold text-[#090D16] focus:outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => void handleToggleInAppReminder()}
            className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
              plan.inAppReminderEnabled
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {plan.inAppReminderEnabled ? (
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{plan.inAppReminderEnabled ? 'التنبيه مفعّل' : 'تفعيل التنبيه'}</span>
          </button>

          <a
            href={googleCalendarUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
          >
            <CalendarPlus className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>تقويم Google</span>
          </a>
        </div>
      </div>
    </Card>
  );
};
