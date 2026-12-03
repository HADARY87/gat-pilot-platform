import { useState } from 'react';
import {
  Gauge,
  LogOut,
  Calendar,
  Phone,
  Lock,
  CheckCircle2,
  Compass,
  BookOpenCheck,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { useAuth } from './AuthContext';
import { AccessCodeRedemptionCard } from './AccessCodeRedemptionCard';

/**
 * Temporary Student Dashboard landing shell for T-04 verification.
 * Full analytics, weakest skills, and Auto Daily Practice Plan will be built in T-05.
 */
export function StudentHomeShell() {
  const { profile, user, hasActiveSubscription, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  }

  const modes = [
    {
      title: 'الاختبار التشخيصي المجاني',
      description: '24 سؤالاً لقياس السرعة والدقة وكشف المهارات الأضعف.',
      unlocked: true,
      icon: Compass,
    },
    {
      title: 'الخطة التدريبية اليومية',
      description: 'مجموعة يومية مخصصة بناءً على موعد اختبارك ونقاط ضعفك.',
      unlocked: hasActiveSubscription,
      icon: Sparkles,
    },
    {
      title: 'دفتر الأخطاء الذكي (SRS)',
      description: 'مراجعة متباعدة تلقائية للأخطاء (يوم -> 3 أيام -> 7 أيام).',
      unlocked: hasActiveSubscription,
      icon: BookOpenCheck,
    },
    {
      title: 'محاكي اختبار قياس (CBT)',
      description: 'محاكاة كاملة بوقت القسم وتمييز الأسئلة للمراجعة.',
      unlocked: hasActiveSubscription,
      icon: Clock,
    },
  ];

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 ps-4 pe-4 py-3.5 sm:ps-6 sm:pe-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-sm">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="text-start">
              <h1 className="text-sm font-bold text-slate-900 sm:text-base">
                أهلاً، {profile?.full_name || 'طالبنا'}
              </h1>
              <p className="text-xs text-slate-500" dir="ltr">
                {user?.email}
              </p>
            </div>
          </div>

          <Button
            variant="outline"
            size="sm"
            isLoading={isSigningOut}
            startIcon={<LogOut className="h-4 w-4" />}
            onClick={() => void handleSignOut()}
          >
            خروج
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 ps-4 pe-4 py-6 sm:ps-6 sm:pe-6 sm:py-8">
        <Card padding="md">
          <CardHeader>
            <div>
              <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                ملخص ملفك التدريبي
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                تم إعداد حسابك بنجاح — ستُفعَّل لوحة التحليلات والخطة اليومية الكاملة في المهمة التالية (T-05).
              </p>
            </div>
            <Badge variant={hasActiveSubscription ? 'success' : 'primary'}>
              {hasActiveSubscription ? 'حساب مفعّل' : 'حساب مجاني'}
            </Badge>
          </CardHeader>

          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 ps-4 pe-4 py-3">
              <Calendar className="h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-500">موعد الاختبار المستهدف</p>
                <p className="text-sm font-bold text-slate-900" dir="ltr">
                  {profile?.target_exam_date || 'غير محدد'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50 ps-4 pe-4 py-3">
              <Phone className="h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
              <div>
                <p className="text-xs text-slate-500">واتساب ولي الأمر</p>
                <p className="text-sm font-bold text-slate-900" dir="ltr">
                  {profile?.parent_phone || 'غير مضاف بعد'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <AccessCodeRedemptionCard />

        <Card padding="md">
          <CardHeader>
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              أوضاع التدريب في المنصة
            </h2>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            {modes.map(({ title, description, unlocked, icon: Icon }) => (
              <div
                key={title}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white ps-4 pe-4 py-3.5"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={[
                      'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
                      unlocked ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-400',
                    ].join(' ')}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{description}</p>
                  </div>
                </div>
                <Badge
                  variant={unlocked ? 'success' : 'neutral'}
                  icon={unlocked ? <CheckCircle2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                >
                  {unlocked ? 'متاح' : 'مغلق'}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
