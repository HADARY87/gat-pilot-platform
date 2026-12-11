import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Sparkles, Compass, BookOpenCheck, Clock } from 'lucide-react';
import type { QuizMode } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardFooter, CardHeader } from '../../components/ui';
import { useActiveExam } from '../../context/ActiveExamContext';
import type { DailyPracticePlan } from './dailyPlanGenerator';

interface PracticeLocationState {
  examTitleAr?: string;
  dailyPlan?: DailyPracticePlan;
}

const MODE_META: Record<
  QuizMode,
  { title: string; subtitle: string; taskRef: string; icon: typeof Compass }
> = {
  diagnostic: {
    title: 'الاختبار التشخيصي المجاني',
    subtitle: '24 سؤالاً لقياس السرعة والدقة في القسمين الكمي واللفظي مع تفسير فوري للمشتتات.',
    taskRef: 'T-06',
    icon: Compass,
  },
  daily_plan: {
    title: 'جلسة الخطة التدريبية اليومية',
    subtitle: 'مجموعة تكيّفية مخصصة بنسبة 40% أخطاء مستحقة، 45% أضعف المهارات، و15% مراجعة متنوعة.',
    taskRef: 'T-06',
    icon: Sparkles,
  },
  mistake_review: {
    title: 'دفتر الأخطاء الذكي (SRS)',
    subtitle: 'مراجعة الأسئلة المستحقة بجدولة التكرار المتباعد (1 -> 3 -> 7 أيام).',
    taskRef: 'T-07',
    icon: BookOpenCheck,
  },
  cbt_sim: {
    title: 'محاكي اختبار قياس المحوسب (CBT)',
    subtitle: 'بيئة قياس الحقيقية بمؤقت القسم وتمييز الأسئلة للمراجعة وشبكة التنقل.',
    taskRef: 'T-08',
    icon: Clock,
  },
};

export function PracticeRoutePlaceholder({ mode }: { mode: QuizMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeExam } = useActiveExam();
  const isStepExam = (activeExam?.slug ?? '').toLowerCase() === 'step';
  const state = (location.state as PracticeLocationState | null) ?? null;
  const meta = MODE_META[mode];
  const resolvedSubtitle =
    mode === 'diagnostic' && isStepExam
      ? '24 سؤالاً لقياس السرعة والدقة في أقسام ستيب (الاستماع، القراءة، القواعد، والتحليل الكتابي) مع تفسير فوري للمشتتات.'
      : meta.subtitle;
  const Icon = meta.icon;

  return (
    <div className="min-h-dvh bg-slate-50 ps-4 pe-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl">
        <Card padding="lg">
          <CardHeader>
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-lg font-bold text-slate-900">{meta.title}</h1>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {resolvedSubtitle}
                </p>
              </div>
            </div>
            <Badge variant="success">مسار مفعّل</Badge>
          </CardHeader>

          <CardContent className="space-y-4">
            {mode === 'daily_plan' && state?.dailyPlan ? (
              <div className="rounded-xl border border-teal-200 bg-teal-50/50 ps-4 pe-4 py-3.5 text-xs text-teal-950 sm:text-sm">
                <p className="font-bold">تم تجهيز معلمات الجلسة اليومية ({state.dailyPlan.totalQuestions} سؤالاً):</p>
                <ul className="mt-2 list-disc space-y-1 ps-5 text-xs text-teal-900">
                  <li>أخطاء مستحقة للمراجعة (40%): {state.dailyPlan.buckets.dueMistakes.count} أسئلة</li>
                  <li>أضعف مهارتين (45%): {state.dailyPlan.buckets.weakestSkills.count} أسئلة</li>
                  <li>مراجعة متنوعة (15%): {state.dailyPlan.buckets.mixedReview.count} أسئلة</li>
                </ul>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 ps-4 pe-4 py-3.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  هذا المسار مرتبط بنظام التدريب التفاعلي؛ يمكنك بدء الجلسة مباشرة أو بدء الجلسة التدريبية الآن.
                </div>
            )}
          </CardContent>

          <CardFooter className="justify-start">
            <Button
              variant="primary"
              fullWidth
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() => navigate(mode === 'diagnostic' ? '/diagnostic' : mode === 'mistake_review' ? '/mistakes' : mode === 'cbt_sim' ? '/cbt' : '/practice/daily-plan')}
            >
              بدء الجلسة التدريبية الآن
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
