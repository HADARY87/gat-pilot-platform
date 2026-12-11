import { useState, type FormEvent } from 'react';
import { KeyRound, CheckCircle2, AlertCircle, ShieldCheck, CalendarClock, Lock } from 'lucide-react';
import { subscriptionService } from '../../services';
import type { RedeemAccessCodeResult } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { useAuth } from './AuthContext';
import { mapAuthErrorToArabic } from './authErrors';

function formatArabicDate(isoString: string): string {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return isoString;
  }

  return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(parsed);
}

export function AccessCodeRedemptionCard() {
  const { subscription, hasActiveSubscription, refreshSubscription } = useAuth();
  const [code, setCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [redeemSuccess, setRedeemSuccess] = useState<RedeemAccessCodeResult | null>(null);

  async function handleRedeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setRedeemSuccess(null);

    const cleanedCode = code.trim().toUpperCase();
    if (!cleanedCode) {
      setErrorMessage('يرجى إدخال رمز التفعيل أولاً.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await subscriptionService.redeemAccessCode(cleanedCode);
      await refreshSubscription();
      setRedeemSuccess(result);
      setCode('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(mapAuthErrorToArabic(msg));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Card padding="md">
      <CardHeader>
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900 sm:text-lg">
            حالة الاشتراك وتفعيل الكود
          </h2>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
            أدخل كود التفعيل الخاص بباقتك لفتح الخطة اليومية، دفتر الأخطاء الذكي (SRS)، ومحاكي قياس (CBT) طوال مدة الاشتراك.
          </p>
        </div>

        <Badge
          variant={hasActiveSubscription ? 'success' : 'warning'}
          size="md"
          icon={
            hasActiveSubscription ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )
          }
        >
          {hasActiveSubscription ? 'اشتراك نشط' : 'باقة مجانية'}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {hasActiveSubscription && subscription ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 ps-4 pe-4 py-3.5 text-sm text-emerald-950">
            <div className="flex items-center gap-2.5">
              <CalendarClock className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="font-bold">اشتراكك مفعّل بالكامل</p>
                <p className="text-xs text-emerald-800">
                  ساري حتى: <span className="font-semibold">{formatArabicDate(subscription.ends_at)}</span>
                </p>
              </div>
            </div>
            <Badge variant="success">جميع الأوضاع مفتوحة</Badge>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 ps-4 pe-4 py-3 text-xs leading-relaxed text-amber-900 sm:text-sm">
            أنت حالياً على <strong>الباقة المجانية</strong> (تشمل الاختبار التشخيصي، التحدي اليومي، محاكي سبرنت 3 دقائق، و10 أسئلة يومياً مع الشرح).
            أدخل كود التفعيل أدناه لفتح جميع مزايا التدريب التكيّفي.
          </div>
        )}

        {redeemSuccess ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 ps-3.5 pe-3.5 py-3 text-xs font-medium text-emerald-900 sm:text-sm"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-bold">تم تفعيل «{redeemSuccess.plan_title_ar}» بنجاح!</p>
              <p className="mt-0.5 text-xs text-emerald-800">
                تاريخ الانتهاء الجديد: {formatArabicDate(redeemSuccess.ends_at)}
              </p>
            </div>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 ps-3.5 pe-3.5 py-3 text-xs font-medium text-rose-800 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <form onSubmit={handleRedeem} className="flex flex-col gap-3 sm:flex-row" noValidate>
          <div className="relative flex-1">
            <KeyRound
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="access-code-input"
              type="text"
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="مثال: PILOT-GAT-2026"
              aria-label="رمز تفعيل الاشتراك"
              className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 font-mono text-sm uppercase tracking-wider text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            isLoading={isSubmitting}
            className="sm:w-auto"
          >
            {hasActiveSubscription ? 'تمديد بكود جديد' : 'تفعيل الكود الآن'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
