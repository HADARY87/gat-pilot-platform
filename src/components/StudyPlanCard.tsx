import { stripAnswerHintSuffix } from '../lib/answerHint';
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
  Mail,
  SlidersHorizontal,
  Sparkles,
  Target,
  Zap,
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
  createQuickDiagnosticResult,
  DAILY_MINUTE_PRESETS,
  formatDailyStudyDurationAr,
  getWebPushPermissionState,
  loadStudyPlan,
  normalizeReminderTime,
  QUICK_DIAGNOSTIC_QUESTION_COUNT,
  requestWebPushPermission,
  saveStudyPlan,
  type StudentStudyPlan,
  type WebPushPermissionState,
} from '../lib/studyPlan';

export interface StudyPlanCardProps {
  /** Optional override when parent wants to handle the 10-question diagnostic trigger directly. */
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
      return {
        ...saved,
        examId,
        examSlug,
        examTitleAr,
      };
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

  const [showQuickScoreInput, setShowQuickScoreInput] = useState(false);
  const [quickCorrectCount, setQuickCorrectCount] = useState<number>(7);
  const [pushRequesting, setPushRequesting] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Re-scope cleanly whenever the student switches the active exam or analytics load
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
    window.setTimeout(() => setSavedNotice(false), 1800);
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

  const handleToggleInAppReminder = () => {
    persistPlan({
      ...plan,
      inAppReminderEnabled: !plan.inAppReminderEnabled,
    });
  };

  const handleToggleEmailReminder = () => {
    persistPlan({
      ...plan,
      emailReminderEnabled: !plan.emailReminderEnabled,
      emailAddress: plan.emailAddress || user?.email || '',
    });
  };

  const handleRequestWebPush = async () => {
    setPushRequesting(true);
    const permission: WebPushPermissionState = await requestWebPushPermission();
    setPushRequesting(false);
    persistPlan({
      ...plan,
      inAppReminderEnabled: permission === 'granted' ? true : plan.inAppReminderEnabled,
      webPushPermission: permission,
    });
  };

  const handleApplyQuickDiagnostic = () => {
    const diagnostic = createQuickDiagnosticResult(
      quickCorrectCount,
      QUICK_DIAGNOSTIC_QUESTION_COUNT
    );
    const recomputed = buildStudyPlanFromDiagnostic({
      examId,
      examSlug,
      examTitleAr,
      accuracyPct: diagnostic.accuracyPct,
      targetExamDate: profile?.target_exam_date ?? plan.targetExamDate,
      skillMetrics: overview?.skill_metrics,
      existingPlan: plan,
      lastDiagnostic: diagnostic,
      defaultEmail: user?.email ?? '',
      preserveCustomMinutes: false,
    });
    persistPlan(recomputed);
    setShowQuickScoreInput(false);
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

  const examCountdown = useMemo(() => {
    const rawDate = plan.targetExamDate || profile?.target_exam_date;
    if (!rawDate) return null;
    const targetDateMs = Date.parse(rawDate);
    if (Number.isNaN(targetDateMs)) return null;
    const daysLeft = Math.ceil((targetDateMs - Date.now()) / 86400000);
    if (daysLeft < 0) return null;
    if (daysLeft > 14) {
      return {
        label: `متبقٍ ${daysLeft} يوم على الاختبار`,
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    }
    if (daysLeft > 7) {
      return {
        label: `متبقٍ ${daysLeft} أيام على الاختبار`,
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    }
    return {
      label: `أسبوع الاختبار · ${daysLeft === 0 ? 'اليوم' : `${daysLeft} أيام متبقية`}`,
      className: 'bg-orange-50 text-orange-800 border-orange-300',
    };
  }, [plan.targetExamDate, profile?.target_exam_date]);

  const currentPushState: WebPushPermissionState =
    plan.webPushPermission || getWebPushPermissionState();

  const handleExportWeeklySummary = async () => {
    const weakList =
      plan.priorityWeakSkills.length > 0
        ? plan.priorityWeakSkills
            .slice(0, 5)
            .map((s) => `${stripAnswerHintSuffix(s.titleAr)}${s.attemptsCount > 0 ? ` (${s.accuracyPct}%)` : ''}`)
            .join('، ')
        : 'لا توجد مهارات متعثرة مسجلة بعد';

    const summary = [
      `ملخص خطة ${examTitleAr} الأسبوعي`,
      `الدقة الحالية: ${plan.accuracyPct}%`,
      `المدة اليومية: ${plan.dailyMinutes} دقيقة (الموصى به: ${recommendedMinutes} دقيقة)`,
      `الأيام المستهدفة: ${plan.targetDays} يوماً`,
      `أبرز مهارات الأولوية: ${weakList}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2200);
    } catch {
      // Fallback silent if clipboard is blocked
    }
  };

  return (
    <Card
      padding="md"
      className={`overflow-x-hidden border border-[#E2E8F0] bg-white shadow-sm rounded-2xl ${className}`}
    >
      {/* Header scoped strictly to the active exam */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)]">
              <Target className="h-4 w-4" />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#090D16]">
              خطتك الدراسية الذكية
            </h2>
            <Badge variant="primary" size="sm">
              {examTitleAr}
            </Badge>
            {examCountdown ? (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold ${examCountdown.className}`}
              >
                {fmtGat(examCountdown.label)}
              </span>
            ) : null}
          </div>
          <p className="text-xs sm:text-sm text-[#475569]">
            خطة يومية مخصصة لمستواك الحالي ومهارات الأولوية في هذا الاختبار.
          </p>
        </div>

                <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportWeeklySummary}
          >
            {copiedSummary ? 'تم نسخ الملخص' : 'تصدير الملخص الأسبوعي'}
          </Button>
          {savedNotice && (
          <Badge variant="success" size="sm" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
            تم حفظ خطتك
          </Badge>
        )}
        </div>
      </div>

      {/* 10-Question Quick Diagnostic Trigger + Key Metrics */}
      <div className="mt-4 rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-sm font-bold text-[#090D16]">
              <Zap className="h-4 w-4 text-[var(--brand-primary)]" />
              <span>{fmtGat(`فحص سريع (${QUICK_DIAGNOSTIC_QUESTION_COUNT} أسئلة)`)}</span>
            </div>
            <p className="text-xs text-[#64748B]">
              {plan.lastDiagnostic
                ? fmtGat(
                    `آخر فحص سريع: ${plan.lastDiagnostic.correctCount} من ${plan.lastDiagnostic.totalQuestions} (${plan.lastDiagnostic.accuracyPct}%)`
                  )
                : overview && overview.total_attempts > 0
                  ? `محسوبة من أدائك الفعلي في ${examTitleAr}`
                  : fmtGat(
                      'فحص سريع من 10 أسئلة لضبط وقتك اليومي، أو اختر التشخيص العام (20 سؤالاً) أو التشخيص الكامل (24 سؤالاً).'
                    )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              startIcon={<Sparkles className="h-4 w-4" />}
              onClick={handleLaunchDiagnosticQuiz}
            >
              {fmtGat('فحص سريع (10 أسئلة)')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => navigate('/diagnostic')}
            >
              {fmtGat('تشخيص عام (20 سؤالاً)')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                navigate('/practice/diagnostic', {
                  state: {
                    mode: 'diagnostic',
                    examId,
                    examSlug,
                    examTitleAr,
                  },
                })
              }
            >
              {examSlug.toLowerCase() === 'step'
                ? 'التشخيصي الكامل (24 سؤالاً)'
                : fmtGat('تشخيص القدرات (24 سؤالاً)')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowQuickScoreInput((v) => !v)}
            >
              {showQuickScoreInput ? 'إخفاء الحاسبة' : 'احسب خطتي فوراً'}
            </Button>
          </div>
        </div>

        {showQuickScoreInput && (
          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <label
                htmlFor="quick-diag-correct"
                className="block text-xs font-semibold text-[#090D16]"
              >
                {fmtGat('كم سؤالاً تحلّه صحيحاً عادة من أصل 10 أسئلة؟')}
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="quick-diag-correct"
                  type="range"
                  min={0}
                  max={QUICK_DIAGNOSTIC_QUESTION_COUNT}
                  step={1}
                  value={quickCorrectCount}
                  onChange={(e) => setQuickCorrectCount(Number(e.target.value))}
                  className="w-40 accent-[var(--brand-primary)]"
                />
                <span className="font-en text-sm font-bold text-[#090D16]" dir="ltr">
                  {fmtGat(
                    `${quickCorrectCount} / ${QUICK_DIAGNOSTIC_QUESTION_COUNT} (${Math.round(
                      (quickCorrectCount / QUICK_DIAGNOSTIC_QUESTION_COUNT) * 100
                    )}%)`
                  )}
                </span>
              </div>
            </div>
            <Button type="button" variant="primary" size="sm" onClick={handleApplyQuickDiagnostic}>
              تحديث الخطة الموصى بها
            </Button>
          </div>
        )}

        {/* Computed Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-white border border-[#E2E8F0] p-3">
            <div className="text-xs text-[#64748B]">الدقة الحالية</div>
            <div className="mt-1 font-en text-xl font-extrabold text-[#090D16]" dir="ltr">
              {isOverviewLoading ? '...' : fmtGat(`${plan.accuracyPct}%`)}
            </div>
          </div>

          <div className="rounded-xl bg-white border border-[#E2E8F0] p-3">
            <div className="text-xs text-[#64748B]">الموصى به يومياً</div>
            <div className="mt-1 text-sm font-bold text-[#090D16] tabular-nums">
              {fmtGat(formatDailyStudyDurationAr(recommendedMinutes))}
            </div>
            <div className="text-xs text-[#64748B] tabular-nums">
              {fmtGat(`(${recommendedMinutes} دقيقة / يوم)`)}
            </div>
          </div>

          <div className="rounded-xl bg-white border border-[#E2E8F0] p-3">
            <div className="text-xs text-[#64748B]">الأيام المستهدفة</div>
            <div className="mt-1 text-base font-extrabold text-[#090D16]">
              {fmtGat(`${plan.targetDays} يوماً`)}
            </div>
            <div className="text-xs text-[#64748B]">
              {plan.targetExamDate
                ? fmtGat(`موعد اختبارك: ${plan.targetExamDate}`)
                : 'خطة مرنة قابلة للتعديل'}
            </div>
          </div>
        </div>

        {/* Priority Weak Skills */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[#334155]">
            مهارات الأولوية لهذا الاختبار:
          </div>
          {plan.priorityWeakSkills.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {plan.priorityWeakSkills.map((skill) => (
                <Badge key={skill.skillId} variant="warning" size="sm">
                  {stripAnswerHintSuffix(skill.titleAr)}
                  {skill.attemptsCount > 0 ? fmtGat(` (${skill.accuracyPct}%)`) : ''}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">
              ستظهر أضعف مهاراتك هنا تلقائياً فور إكمال التشخيص السريع أو أول جلسة تدريب.
            </p>
          )}
        </div>
      </div>

      {/* Student-Controlled Daily Minutes & Preferred Reminder Time */}
      <div className="mt-5 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold text-[#090D16]">
          <SlidersHorizontal className="h-4 w-4 text-[var(--brand-primary)]" />
          <span>تخصيص وقتك اليومي</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Daily Minutes Control */}
          <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#334155]">مدة التدريب اليومي</span>
              <span className="text-xs font-bold text-[var(--brand-primary)]">
                {fmtGat(formatDailyStudyDurationAr(plan.dailyMinutes))}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {DAILY_MINUTE_PRESETS.map((mins) => {
                const active = plan.dailyMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleDailyMinutesChange(mins)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors border ${
                      active
                        ? 'bg-[var(--brand-primary)] text-white border-[var(--brand-primary)]'
                        : 'bg-white text-[#334155] border-[#E2E8F0] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {fmtGat(`${mins} د`)}
                  </button>
                );
              })}
            </div>

            <input
              type="range"
              aria-label="مدة التدريب اليومي بالدقائق"
              min={15}
              max={120}
              step={5}
              value={plan.dailyMinutes}
              onChange={(e) => handleDailyMinutesChange(Number(e.target.value))}
              className="w-full accent-[var(--brand-primary)]"
            />
          </div>

          {/* Preferred Reminder Time */}
          <div className="rounded-xl border border-[#E2E8F0] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor={`study-reminder-time-${examSlug}`}
                className="text-xs font-semibold text-[#334155] flex items-center gap-1.5"
              >
                <Clock className="h-3.5 w-3.5 text-[#64748B]" />
                <span>الوقت المفضّل للتذكير اليومي</span>
              </label>
              <span className="font-en text-xs font-bold text-[#090D16]" dir="ltr">
                {fmtGat(plan.reminderTime)}
              </span>
            </div>

            <input
              id={`study-reminder-time-${examSlug}`}
              type="time"
              dir="ltr"
              value={plan.reminderTime}
              onChange={(e) => handleReminderTimeChange(e.target.value)}
              className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 font-en text-sm text-[#090D16] focus:border-[var(--brand-primary)] focus:outline-none"
            />
            <p className="text-xs text-[#64748B]">
              يُستخدم هذا التوقيت للتذكيرات داخل التطبيق ولإنشاء موعدك في تقويم Google.
            </p>
          </div>
        </div>
      </div>

      {/* Optional Student-Controlled Reminders */}
      <div className="mt-5 pt-4 border-t border-[#E2E8F0] space-y-3">
        <div className="text-sm font-bold text-[#090D16]">
          التذكيرات الاختيارية (بتحكّمك الكامل)
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* 1) In-App / PWA + Web Push Permission */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#090D16] flex items-center gap-1.5">
                  {plan.inAppReminderEnabled ? (
                    <Bell className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  ) : (
                    <BellOff className="h-3.5 w-3.5 text-[#64748B]" />
                  )}
                  تنبيه التطبيق والإشعارات
                </span>
                <input
                  type="checkbox"
                  aria-label="تفعيل التذكير داخل التطبيق"
                  checked={plan.inAppReminderEnabled}
                  onChange={handleToggleInAppReminder}
                  className="h-4 w-4 accent-[var(--brand-primary)]"
                />
              </div>
              <p className="text-xs text-[#64748B]">
                {currentPushState === 'granted'
                  ? 'إشعارات المتصفح مفعّلة بنجاح.'
                  : currentPushState === 'denied'
                    ? 'الإشعارات محظورة من إعدادات المتصفح؛ سيستمر التذكير داخل التطبيق.'
                    : currentPushState === 'unsupported'
                      ? 'متصفحك لا يدعم إشعارات الدفع؛ سيعمل التذكير داخل التطبيق كبديل آمن.'
                      : 'فعّل إشعارات المتصفح (PWA) لتصلك رسالة في موعدك اليومي.'}
              </p>
            </div>

            {currentPushState === 'default' && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                fullWidth
                isLoading={pushRequesting}
                onClick={handleRequestWebPush}
              >
                تفعيل إشعارات المتصفح
              </Button>
            )}
          </div>

          {/* 2) One-Click Add to Google Calendar */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-[#090D16] flex items-center gap-1.5">
                <CalendarPlus className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                <span>تقويم Google اليومي</span>
              </div>
              <p className="text-xs text-[#64748B]">
                أضف جلسة يومية متكررة مدتها {fmtGat(String(plan.dailyMinutes))} دقيقة الساعة{' '}
                <span className="font-en" dir="ltr">
                  {fmtGat(plan.reminderTime)}
                </span>{' '}
                بنقرة واحدة.
              </p>
            </div>

            <a
              href={googleCalendarUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#090D16] hover:bg-[#F8FAFC] transition-colors"
            >
              <CalendarPlus className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              <span>إضافة إلى تقويم Google</span>
            </a>
          </div>

          {/* 3) Optional Email Reminder Toggle (Student-owned only) */}
          <div className="rounded-xl border border-[#E2E8F0] bg-[#FAF8F5] p-3.5 flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#090D16] flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                  <span>تذكير البريد الإلكتروني</span>
                </span>
                <input
                  type="checkbox"
                  aria-label="تفعيل تذكير البريد الإلكتروني"
                  checked={plan.emailReminderEnabled}
                  onChange={handleToggleEmailReminder}
                  className="h-4 w-4 accent-[var(--brand-primary)]"
                />
              </div>
              <p className="text-xs text-[#64748B]">
                {plan.emailReminderEnabled
                  ? `سيتم حفظ تفضيل التذكير لبريدك الشخصي${
                      plan.emailAddress ? ` (${plan.emailAddress})` : ''
                    }.`
                  : 'خيار إضافي لتلقي تذكير يومي لطيف على بريدك الشخصي فقط.'}
              </p>
            </div>

            <Badge
              variant={plan.emailReminderEnabled ? 'success' : 'neutral'}
              size="sm"
            >
              {plan.emailReminderEnabled ? 'مفعّل في خطتك' : 'غير مفعّل'}
            </Badge>
          </div>
        </div>
      </div>
    </Card>
  );
};



