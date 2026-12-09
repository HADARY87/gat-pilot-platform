import { useMemo } from 'react';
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

  const stats = useMemo(() => {
    const sessions = sessionsQuery.data ?? [];
    const attempts = attemptsQuery.data ?? [];

    const hasDiagnostic = sessions.some(
      (s) => s.mode === 'diagnostic' && s.completed_at !== null
    );
    const cbtCount = sessions.filter(
      (s) => s.mode === 'cbt_sim' && s.completed_at !== null
    ).length;

    const activeDaySet = new Set<string>();
    for (const a of attempts) {
      if (a.created_at) activeDaySet.add(a.created_at.slice(0, 10));
    }
    for (const s of sessions) {
      if (s.started_at) activeDaySet.add(s.started_at.slice(0, 10));
    }

    const activeDays = activeDaySet.size;
    const totalSolved = attempts.length;

    const metDiagnostic = hasDiagnostic;
    const metDays = activeDays >= TARGET_ACTIVE_DAYS;
    const metQuestions = totalSolved >= TARGET_QUESTIONS;
    const metCbt = cbtCount >= TARGET_CBT_SESSIONS;
    const allMet = metDiagnostic && metDays && metQuestions && metCbt;

    return {
      hasDiagnostic,
      activeDays,
      totalSolved,
      cbtCount,
      metDiagnostic,
      metDays,
      metQuestions,
      metCbt,
      allMet,
    };
  }, [sessionsQuery.data, attemptsQuery.data]);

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
      label: `حل ${TARGET_QUESTIONS} سؤال تدريبي`,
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
