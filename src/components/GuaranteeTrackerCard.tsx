import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, Circle, Filter, RotateCcw, ShieldCheck } from 'lucide-react';
import { analyticsService } from '../services';
import { useActiveExam } from '../context/ActiveExamContext';
import { useAuth } from '../features/auth';
import { Badge, Card, CardContent, CardHeader } from './ui';

const TARGET_ACTIVE_DAYS = 21;
const TARGET_QUESTIONS = 300;
const TARGET_CBT_SESSIONS = 2;
const MIN_GENUINE_TIME_SEC = 3;

export function GuaranteeTrackerCard() {
  const { user } = useAuth();
  const { activeExam } = useActiveExam();
  const [excludeRushed, setExcludeRushed] = useState(true);
  const [baselineResetAt, setBaselineResetAt] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined'
        ? window.localStorage.getItem('alsafwa_guarantee_baseline_at')
        : null;
    } catch {
      return null;
    }
  });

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

  const stats = useMemo(() => {
    const cutoffMs = baselineResetAt ? new Date(baselineResetAt).getTime() : 0;
    const sessions = (sessionsQuery.data ?? []).filter(
      (s) => !cutoffMs || new Date(s.started_at).getTime() >= cutoffMs
    );
    const allAttempts = (attemptsQuery.data ?? []).filter(
      (a) => !cutoffMs || new Date(a.created_at).getTime() >= cutoffMs
    );

    const rushedCount = allAttempts.filter((a) => a.time_spent_sec < MIN_GENUINE_TIME_SEC).length;
    const countedAttempts = excludeRushed
      ? allAttempts.filter((a) => a.time_spent_sec >= MIN_GENUINE_TIME_SEC)
      : allAttempts;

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

    const activeDays = activeDaySet.size;
    const totalSolved = countedAttempts.length;

    const metDiagnostic = hasDiagnostic;
    const metDays = activeDays >= TARGET_ACTIVE_DAYS;
    const metQuestions = totalSolved >= TARGET_QUESTIONS;
    const metCbt = cbtCount >= TARGET_CBT_SESSIONS;
    const allMet = metDiagnostic && metDays && metQuestions && metCbt;

    return {
      hasDiagnostic,
      activeDays,
      totalSolved,
      rushedCount,
      cbtCount,
      metDiagnostic,
      metDays,
      metQuestions,
      metCbt,
      allMet,
    };
  }, [sessionsQuery.data, attemptsQuery.data, excludeRushed, baselineResetAt]);

  function handleResetTrialBaseline() {
    const nowIso = new Date().toISOString();
    setBaselineResetAt(nowIso);
    try {
      window.localStorage.setItem('alsafwa_guarantee_baseline_at', nowIso);
    } catch {
      // Ignore storage errors
    }
  }

  function handleClearBaselineReset() {
    setBaselineResetAt(null);
    try {
      window.localStorage.removeItem('alsafwa_guarantee_baseline_at');
    } catch {
      // Ignore storage errors
    }
  }

  const items = [
    {
      label: 'إكمال الاختبار التشخيصي الأولي',
      progress: stats.hasDiagnostic ? 'مكتمل (1/1)' : 'متبقٍ 1 اختبار تشخيصي',
      done: stats.metDiagnostic,
    },
    {
      label: `الالتزام بالتدريب لمدة ${TARGET_ACTIVE_DAYS} يوماً`,
      progress: `${Math.min(stats.activeDays, TARGET_ACTIVE_DAYS)} / ${TARGET_ACTIVE_DAYS} يوماً${
        stats.metDays ? ' (مكتمل)' : ` — متبقٍ ${TARGET_ACTIVE_DAYS - stats.activeDays}`
      }`,
      done: stats.metDays,
    },
    {
      label: `حل ${TARGET_QUESTIONS} سؤالاً فعلياً (≥ ${MIN_GENUINE_TIME_SEC} ثوانٍ/سؤال)`,
      progress: `${Math.min(stats.totalSolved, TARGET_QUESTIONS)} / ${TARGET_QUESTIONS} سؤالاً${
        stats.metQuestions ? ' (مكتمل)' : ` — متبقٍ ${TARGET_QUESTIONS - stats.totalSolved}`
      }`,
      done: stats.metQuestions,
    },
    {
      label: `إكمال ${TARGET_CBT_SESSIONS} محاكاة قياس (CBT)`,
      progress: `${Math.min(stats.cbtCount, TARGET_CBT_SESSIONS)} / ${TARGET_CBT_SESSIONS}${
        stats.metCbt ? ' (مكتمل)' : ` — متبقٍ ${TARGET_CBT_SESSIONS - stats.cbtCount}`
      }`,
      done: stats.metCbt,
    },
  ];

  return (
    <Card padding="md" className="border-amber-200 bg-gradient-to-b from-amber-50/45 to-white">
      <CardHeader className="flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-amber-600" aria-hidden="true" />
          <h2 className="text-sm font-extrabold text-[#090D16] sm:text-base">
            متابعة شروط الضمان الذهبي (باقة 149 ر.س)
          </h2>
        </div>
        <Badge variant={stats.allMet ? 'success' : 'warning'} size="sm">
          {stats.allMet ? 'مستوفي للشروط' : 'قيد التقدّم'}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-3 text-start">
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.label}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs sm:text-sm"
            >
              <div className="flex items-center gap-2 font-bold text-[#090D16]">
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                )}
                <span>{item.label}</span>
              </div>
              <span className={item.done ? 'font-bold text-emerald-700' : 'text-slate-600'}>
                {item.progress}
              </span>
            </div>
          ))}
        </div>

        {/* Genuine-effort filter & trial reset controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[11px] text-slate-600">
          <button
            type="button"
            onClick={() => setExcludeRushed((v) => !v)}
            className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-[#090D16]"
          >
            <Filter className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
            <span>
              {excludeRushed
                ? `تم استبعاد ${stats.rushedCount} محاولة فائقة السرعة (< ${MIN_GENUINE_TIME_SEC} ث)`
                : 'تضمين جميع المحاولات'}
            </span>
          </button>

          {baselineResetAt ? (
            <button
              type="button"
              onClick={handleClearBaselineReset}
              className="inline-flex items-center gap-1 font-bold text-[var(--brand-primary)] hover:underline"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>استعادة السجل الكامل</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleResetTrialBaseline}
              className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-800 hover:underline"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>تصفير عدّاد المحاولات التجريبية</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>عند استيفاء الشروط وعدم تحسن الدرجة، يمكنك طلب الاسترداد خلال 14 يوماً.</span>
          </span>
          <Link to="/guarantee" className="font-bold text-[var(--brand-primary)] underline">
            تفاصيل وآلية المطالبة
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}
