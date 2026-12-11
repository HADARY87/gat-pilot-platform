import { CalendarClock, Award, BookOpenCheck, ShieldCheck, Lock } from 'lucide-react';
import type { Subscription } from '../../types/domain';
import { Card } from '../../components/ui';
import { INSUFFICIENT_DATA_LABEL_AR, MIN_ATTEMPTS_FOR_ESTIMATE } from './predictedScore';

export interface DashboardStatsRowProps {
  daysRemaining: number | null;
  targetExamDate: string | null;
  estimatedScore: number;
  accuracyPct: number;
  totalAttempts: number;
  dueMistakesCount: number;
  hasActiveSubscription: boolean;
  subscription: Subscription | null;
  isLoading?: boolean;
}

function formatArabicDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'غير محدد';
  const parsed = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

export function DashboardStatsRow({
  daysRemaining,
  targetExamDate,
  estimatedScore,
  accuracyPct,
  totalAttempts,
  dueMistakesCount,
  hasActiveSubscription,
  subscription,
  isLoading = false,
}: DashboardStatsRowProps) {
  return (
    <section
      aria-label="ملخص الأداء السريع"
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
    >
      {/* 1. Exam Date Countdown */}
      <Card padding="sm" className="flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">العد التنازلي للاختبار</span>
          <CalendarClock className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xl font-bold text-slate-900 sm:text-2xl">
            {isLoading ? 'جارٍ التحميل...' : daysRemaining !== null ? `${daysRemaining} يوم` : '—'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            الموعد: {isLoading ? 'جارٍ التحميل...' : formatArabicDate(targetExamDate)}
          </p>
        </div>
      </Card>

      {/* 2. Estimated Qiyas Score */}
      <Card padding="sm" className="flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">التقدير التدريبي</span>
          <Award className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        </div>
        <div>
          <p className="text-xl font-bold text-slate-900 sm:text-2xl">
            {isLoading ? (
              <span className="text-base font-bold text-slate-400">جارٍ التحميل...</span>
            ) : totalAttempts >= MIN_ATTEMPTS_FOR_ESTIMATE ? (
              <span dir="ltr" className="font-en tabular-nums">
                {estimatedScore} / 100
              </span>
            ) : (
              <span className="text-base font-extrabold text-amber-700 sm:text-lg">
                {INSUFFICIENT_DATA_LABEL_AR}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isLoading
              ? 'جارٍ تحميل إحصاءات المحاولات...'
              : totalAttempts >= MIN_ATTEMPTS_FOR_ESTIMATE
                ? `الدقة ${accuracyPct}% (${totalAttempts} سؤالاً)`
                : `أجب عن ${MIN_ATTEMPTS_FOR_ESTIMATE} أسئلة على الأقل (${totalAttempts}/${MIN_ATTEMPTS_FOR_ESTIMATE})`}
          </p>
        </div>
      </Card>

      {/* 3. Due Mistakes (SRS) */}
      <Card padding="sm" className="flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">أخطاء مستحقة اليوم</span>
          <BookOpenCheck
            className={[
              'h-4 w-4 shrink-0',
              dueMistakesCount > 0 ? 'text-amber-600' : 'text-emerald-600',
            ].join(' ')}
            aria-hidden="true"
          />
        </div>
        <div>
          <p className="text-xl font-bold text-slate-900 sm:text-2xl">
            {isLoading ? (
              <span className="text-base font-bold text-slate-400">جارٍ التحميل...</span>
            ) : (
              `${dueMistakesCount} سؤال`
            )}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {isLoading
              ? 'جارٍ التحميل...'
              : dueMistakesCount > 0
                ? 'جاهزة للمراجعة المتباعدة الآن'
                : 'لا توجد أخطاء متأخرة حالياً'}
          </p>
        </div>
      </Card>

      {/* 4. Subscription Status */}
      <Card padding="sm" className="flex flex-col justify-between gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500">حالة الاشتراك</span>
          {hasActiveSubscription ? (
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          )}
        </div>
        <div>
          <p className="text-base font-bold text-slate-900 sm:text-lg">
            {hasActiveSubscription ? 'اشتراك نشط' : 'باقة مجانية'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {hasActiveSubscription && subscription
              ? `ينتهي في ${formatArabicDate(subscription.ends_at)}`
              : 'التشخيص مجاني — فعّل بكود'}
          </p>
        </div>
      </Card>
    </section>
  );
}
