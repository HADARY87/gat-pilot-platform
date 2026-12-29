import { useMemo } from 'react';
import { formatUiText as fmtGat } from '../lib/arabicNotation';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, Circle, ShieldCheck } from 'lucide-react';
import { analyticsService } from '../services';
import { useActiveExam } from '../context/ActiveExamContext';
import { useAuth } from '../features/auth';
import { Badge, Card, CardContent, CardHeader } from './ui';

const TARGET_ACTIVE_DAYS = 21;
const TARGET_QUESTIONS = 300;
const TARGET_CBT_SESSIONS = 2;
const TARGET_MISTAKE_REVIEW_PCT = 70;
const MIN_GENUINE_TIME_SEC = 3;

export function GuaranteeTrackerCard() {
  const { user } = useAuth();
  const { activeExam } = useActiveExam();

  const hasResolvedExamId = Boolean(activeExam?.id && !activeExam.id.startsWith('fallback-'));

  const sessionsQuery = useQuery({
    queryKey: ['guarantee-sessions', activeExam?.id, user?.id],
    queryFn: () =>
      analyticsService.getUserSessions({
        userId: user?.id,
        examId: hasResolvedExamId ? activeExam!.id : undefined,
        limit: 200,
      }),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60_000,
  });

  const attemptsQuery = useQuery({
    queryKey: ['guarantee-attempts', user?.id],
    queryFn: () => analyticsService.getUserAttempts({ userId: user?.id, limit: 1000 }),
    enabled: Boolean(user?.id),
    staleTime: 5 * 60_000,
  });

  const overviewQuery = useQuery({
    queryKey: ['student-analytics-overview', activeExam?.id, user?.id],
    queryFn: () => analyticsService.getStudentAnalyticsOverview(activeExam!.id, user?.id),
    enabled: Boolean(user?.id && hasResolvedExamId),
    staleTime: 5 * 60_000,
  });

  const isTrackerLoading =
    Boolean(user?.id) &&
    (sessionsQuery.isLoading ||
      attemptsQuery.isLoading ||
      (hasResolvedExamId && overviewQuery.isLoading));

  const stats = useMemo(() => {
    const sessions = sessionsQuery.data ?? [];
    const allAttempts = attemptsQuery.data ?? [];
    const countedAttempts = allAttempts.filter((a) => a.time_spent_sec >= MIN_GENUINE_TIME_SEC);

    const hasDiagnostic = sessions.some(
      (s) => s.mode === 'diagnostic' && s.completed_at !== null
    );
    const cbtCount = sessions.filter(
      (s) => s.mode === 'cbt_sim' && s.completed_at !== null
    ).length;

    const activeDaySet = new Set<string>();
    for (const a of countedAttempts) {
      if (a.created_at) activeDaySet.add(a.created_at.slice(0, 10));
    }
    for (const s of sessions) {
      if (s.started_at) activeDaySet.add(s.started_at.slice(0, 10));
    }

    const attemptsByQuestion = new Map<string, { hadWrong: boolean; attempts: number }>();
    for (const a of countedAttempts) {
      const prev = attemptsByQuestion.get(a.question_id) ?? { hadWrong: false, attempts: 0 };
      prev.attempts += 1;
      if (!a.is_correct) prev.hadWrong = true;
      attemptsByQuestion.set(a.question_id, prev);
    }
    let missedQuestionsTotal = 0;
    let reviewedMistakesCount = 0;
    for (const entry of attemptsByQuestion.values()) {
      if (entry.hadWrong) {
        missedQuestionsTotal += 1;
        if (entry.attempts >= 2) {
          reviewedMistakesCount += 1;
        }
      }
    }
    const mistakeReviewPct =
      missedQuestionsTotal > 0
        ? Math.min(100, Math.round((reviewedMistakesCount / missedQuestionsTotal) * 100))
        : 0;

    const activeDays = activeDaySet.size;
    const totalSolved = countedAttempts.length;

    const metDiagnostic = hasDiagnostic;
    const metDays = activeDays >= TARGET_ACTIVE_DAYS;
    const metQuestions = totalSolved >= TARGET_QUESTIONS;
    const metCbt = cbtCount >= TARGET_CBT_SESSIONS;
    const metMistakeReview =
      missedQuestionsTotal > 0 && mistakeReviewPct >= TARGET_MISTAKE_REVIEW_PCT;

    const completedCount = [
      metDiagnostic,
      metDays,
      metQuestions,
      metCbt,
      metMistakeReview,
    ].filter(Boolean).length;

    return {
      activeDays,
      totalSolved,
      cbtCount,
      mistakeReviewPct,
      metDiagnostic,
      metDays,
      metQuestions,
      metCbt,
      metMistakeReview,
      completedCount,
      allMet: completedCount === 5,
    };
  }, [sessionsQuery.data, attemptsQuery.data]);

  const items = [
    {
      label: 'الاختبار التشخيصي',
      value: stats.metDiagnostic ? '1 / 1' : '0 / 1',
      done: stats.metDiagnostic,
    },
    {
      label: 'أيام الالتزام',
      value: `${Math.min(stats.activeDays, TARGET_ACTIVE_DAYS)} / ${TARGET_ACTIVE_DAYS}`,
      done: stats.metDays,
    },
    {
      label: 'أسئلة محلولة بجدية',
      value: `${Math.min(stats.totalSolved, TARGET_QUESTIONS)} / ${TARGET_QUESTIONS}`,
      done: stats.metQuestions,
    },
    {
      label: 'اختبارات قاعة الاختبار',
      value: `${Math.min(stats.cbtCount, TARGET_CBT_SESSIONS)} / ${TARGET_CBT_SESSIONS}`,
      done: stats.metCbt,
    },
    {
      label: 'مراجعة الأخطاء',
      value: `${stats.mistakeReviewPct}% / ${TARGET_MISTAKE_REVIEW_PCT}%`,
      done: stats.metMistakeReview,
    },
  ];

  const pct = Math.round((stats.completedCount / 5) * 100);

  return (
    <Card padding="md" className="overflow-x-hidden border-slate-200 bg-white">
      <CardHeader className="flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-extrabold text-[#090D16] sm:text-base">
            شروط الضمان
          </h2>
        </div>
        <Badge
          variant={isTrackerLoading ? 'neutral' : stats.allMet ? 'success' : 'warning'}
          size="sm"
        >
          {isTrackerLoading
            ? '...'
            : stats.allMet
              ? 'مستوفي'
              : fmtGat(`${stats.completedCount} من 5`)}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-3 text-start">
        {/* Clean single progress bar */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              stats.allMet ? 'bg-emerald-600' : 'bg-amber-500'
            }`}
            style={{ width: `${isTrackerLoading ? 0 : pct}%` }}
          />
        </div>

        {/* 5 short scannable rows */}
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50/50">
          {items.map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between gap-2 px-3 py-2 text-xs sm:text-sm"
            >
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                {!isTrackerLoading && item.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                )}
                <span>{item.label}</span>
              </span>
              <span
                dir="ltr"
                className={`font-en text-xs font-bold tabular-nums ${
                  !isTrackerLoading && item.done ? 'text-emerald-700' : 'text-slate-600'
                }`}
              >
                {isTrackerLoading ? '...' : item.value}
              </span>
            </div>
          ))}
        </div>

        {/* Single calm footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>تُحتسب تلقائياً (≥ {MIN_GENUINE_TIME_SEC} ث/سؤال)</span>
          </span>
          <Link to="/guarantee" className="font-bold text-[var(--brand-primary)] underline">
            تفاصيل الاسترداد
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
