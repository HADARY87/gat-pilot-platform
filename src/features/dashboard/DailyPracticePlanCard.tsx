import { Sparkles, Play, Lock, Clock, Layers } from 'lucide-react';
import { Badge, Button, Card, CardContent, CardFooter, CardHeader } from '../../components/ui';
import type { DailyPracticePlan } from './dailyPlanGenerator';

export interface DailyPracticePlanCardProps {
  plan: DailyPracticePlan;
  hasActiveSubscription: boolean;
  onStartDailyPlan: () => void;
  onStartDiagnostic: () => void;
  onFocusRedemption: () => void;
}

const URGENCY_LABELS: Record<
  DailyPracticePlan['urgencyLevel'],
  { label: string; variant: 'info' | 'warning' | 'danger' }
> = {
  relaxed: { label: 'وتيرة تأسيسية متزنة', variant: 'info' },
  focused: { label: 'وتيرة تركيز عالية', variant: 'warning' },
  intensive: { label: 'مرحلة المراجعة المكثفة', variant: 'danger' },
};

export function DailyPracticePlanCard({
  plan,
  hasActiveSubscription,
  onStartDailyPlan,
  onStartDiagnostic,
  onFocusRedemption,
}: DailyPracticePlanCardProps) {
  const urgency = URGENCY_LABELS[plan.urgencyLevel];

  return (
    <Card padding="md" className="border-teal-200/80 bg-gradient-to-b from-teal-50/40 to-white">
      <CardHeader>
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              خطتك التدريبية اليومية التلقائية
            </h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            مجموعة مركّزة من <strong>{plan.totalQuestions} سؤالاً</strong> مُصمَّمة تلقائياً لسد فجواتك
            قبل موعد اختبارك.
          </p>
        </div>

        <Badge variant={urgency.variant} size="md">
          {urgency.label}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Single Prominent Primary CTA at the top action slot */}
        <div>
          <Button
            variant="primary"
            size="lg"
            fullWidth
            startIcon={<Play className="h-4 w-4 fill-current" />}
            onClick={hasActiveSubscription ? onStartDailyPlan : onStartDiagnostic}
            className="min-h-[50px] text-sm font-extrabold shadow-sm sm:text-base"
          >
            ابدأ خطة اليوم
          </Button>
        </div>

        {/* 3 Weighted Buckets: 40% / 45% / 15% */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-amber-200/80 bg-white ps-4 pe-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-800">أخطاء مستحقة (SRS)</span>
              <Badge variant="warning">40%</Badge>
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900">
              {plan.buckets.dueMistakes.count} أسئلة
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              المتاح للمراجعة اليوم: {plan.dueMistakesAvailable}
            </p>
          </div>

          <div className="rounded-xl border border-rose-200/80 bg-white ps-4 pe-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-rose-800">أضعف مهارتين</span>
              <Badge variant="danger">45%</Badge>
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900">
              {plan.buckets.weakestSkills.count} أسئلة
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 truncate">
              {plan.buckets.weakestSkills.skills.length > 0
                ? plan.buckets.weakestSkills.skills.map((s) => s.skill_title_ar).join(' • ')
                : 'تُحدّد تلقائياً بعد التشخيص'}
            </p>
          </div>

          <div className="rounded-xl border border-teal-200/80 bg-white ps-4 pe-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-teal-800">مراجعة متنوعة</span>
              <Badge variant="primary">15%</Badge>
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900">
              {plan.buckets.mixedReview.count} أسئلة
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">
              لتثبيت المهارات المكتسبة
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-teal-700" aria-hidden="true" />
            المدة التقديرية: <strong>{plan.estimatedDurationMin} دقيقة</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Layers className="h-4 w-4 text-teal-700" aria-hidden="true" />
            توزيع تكيّفي ذكي حسب أحدث محاولاتك
          </span>
        </div>
      </CardContent>

      <CardFooter className="flex-wrap items-center justify-between gap-2 pt-2">
        {hasActiveSubscription ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={onStartDiagnostic}
            className="text-xs text-slate-600"
          >
            إعادة الاختبار التشخيصي
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              startIcon={<Lock className="h-3.5 w-3.5" />}
              onClick={onFocusRedemption}
              className="text-xs text-slate-600"
            >
              فعّل كود الاشتراك لفتح الخطة اليومية
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
