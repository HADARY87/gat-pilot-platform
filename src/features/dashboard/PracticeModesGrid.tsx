import { Compass, Sparkles, BookOpenCheck, Clock, Lock, ChevronLeft } from 'lucide-react';
import { Badge, Card, CardContent, CardHeader } from '../../components/ui';

export interface PracticeModesGridProps {
  hasActiveSubscription: boolean;
  dueMistakesCount: number;
  onLaunchMode: (mode: 'diagnostic' | 'daily_plan' | 'mistake_review' | 'cbt_sim') => void;
  onFocusRedemption: () => void;
}

export function PracticeModesGrid({
  hasActiveSubscription,
  dueMistakesCount,
  onLaunchMode,
  onFocusRedemption,
}: PracticeModesGridProps) {
  const modes = [
    {
      id: 'diagnostic' as const,
      title: 'الاختبار التشخيصي',
      description: '24 سؤالاً مجانياً لقياس السرعة والدقة وكشف المهارات الأضعف.',
      icon: Compass,
      unlocked: true,
      badgeLabel: 'مجاني',
      badgeVariant: 'success' as const,
    },
    {
      id: 'daily_plan' as const,
      title: 'التدريب اليومي التكيّفي',
      description: 'جلسة يومية موزونة (40% أخطاء، 45% نقاط ضعف، 15% مراجعة).',
      icon: Sparkles,
      unlocked: hasActiveSubscription,
      badgeLabel: hasActiveSubscription ? 'متاح' : 'اشتراك',
      badgeVariant: hasActiveSubscription ? ('primary' as const) : ('neutral' as const),
    },
    {
      id: 'mistake_review' as const,
      title: 'دفتر الأخطاء الذكي (SRS)',
      description: 'مراجعة الأخطاء السابقة بجدولة متباعدة (1 -> 3 -> 7 أيام).',
      icon: BookOpenCheck,
      unlocked: hasActiveSubscription,
      badgeLabel:
        hasActiveSubscription && dueMistakesCount > 0
          ? `${dueMistakesCount} مستحق`
          : hasActiveSubscription
            ? 'متاح'
            : 'اشتراك',
      badgeVariant:
        hasActiveSubscription && dueMistakesCount > 0
          ? ('warning' as const)
          : hasActiveSubscription
            ? ('primary' as const)
            : ('neutral' as const),
    },
    {
      id: 'cbt_sim' as const,
      title: 'محاكي اختبار قياس (CBT)',
      description: 'مؤقت للقسم، تمييز الأسئلة للمراجعة، وخريطة التنقل الكاملة.',
      icon: Clock,
      unlocked: hasActiveSubscription,
      badgeLabel: hasActiveSubscription ? 'متاح' : 'اشتراك',
      badgeVariant: hasActiveSubscription ? ('primary' as const) : ('neutral' as const),
    },
  ];

  return (
    <Card padding="md">
      <CardHeader>
        <div>
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">أوضاع التدريب والاختبار</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            اختر الوضع المناسب لبدء جلستك التدريبية مباشرة.
          </p>
        </div>
      </CardHeader>

      <CardContent className="grid gap-3 sm:grid-cols-2">
        {modes.map((mode) => {
          const Icon = mode.icon;
          return (
            <button
              key={mode.id}
              type="button"
              onClick={() =>
                mode.unlocked ? onLaunchMode(mode.id) : onFocusRedemption()
              }
              className={[
                'group flex min-h-[84px] w-full items-start justify-between gap-3 rounded-xl border ps-4 pe-4 py-3.5 text-start transition-all',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2',
                mode.unlocked
                  ? 'border-slate-200 bg-white hover:border-teal-400 hover:bg-teal-50/25 active:scale-[0.995]'
                  : 'border-slate-200 bg-slate-50/80 opacity-85 hover:border-amber-300',
              ].join(' ')}
            >
              <div className="flex items-start gap-3">
                <div
                  className={[
                    'mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                    mode.unlocked
                      ? 'bg-teal-50 text-teal-700 group-hover:bg-teal-100'
                      : 'bg-slate-200/70 text-slate-500',
                  ].join(' ')}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{mode.title}</h3>
                    <Badge
                      variant={mode.badgeVariant}
                      icon={!mode.unlocked ? <Lock className="h-3 w-3" /> : undefined}
                    >
                      {mode.badgeLabel}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{mode.description}</p>
                </div>
              </div>

              <ChevronLeft
                className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:-translate-x-0.5 group-hover:text-teal-700"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}
