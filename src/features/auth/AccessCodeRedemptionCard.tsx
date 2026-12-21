import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  KeyRound,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  CalendarClock,
  Lock,
  Loader2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { useActiveExam } from '../../context/ActiveExamContext';
import { subscriptionService } from '../../services';
import type { Plan, RedeemAccessCodeResult, UUID } from '../../types/domain';
import { Badge, Button, Card, CardContent, CardHeader } from '../../components/ui';
import { useAuth } from './AuthContext';
import { mapAuthErrorToArabic } from './authErrors';

export interface AccessCodeRedemptionCardProps {
  daysRemaining?: number | null;
  examId?: UUID | null;
}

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

function resolveTargetDurationDays(daysRemaining: number): number {
  if (daysRemaining <= 35) return 30;
  if (daysRemaining <= 100) return 90;
  if (daysRemaining <= 200) return 180;
  return 365;
}

function pickRecommendedPlan(
  plans: Plan[],
  daysRemaining: number | null | undefined
): Plan | null {
  if (plans.length === 0 || daysRemaining === null || daysRemaining === undefined) {
    return null;
  }
  if (!Number.isFinite(daysRemaining) || daysRemaining < 0) {
    return null;
  }

  const targetDays = resolveTargetDurationDays(daysRemaining);
  let best = plans[0];
  let bestDiff = Math.abs(best.duration_days - targetDays);

  for (let i = 1; i < plans.length; i += 1) {
    const candidate = plans[i];
    const diff = Math.abs(candidate.duration_days - targetDays);
    if (
      diff < bestDiff ||
      (diff === bestDiff &&
        candidate.duration_days >= targetDays &&
        best.duration_days < targetDays)
    ) {
      best = candidate;
      bestDiff = diff;
    }
  }

  return best;
}

function formatSarPrice(priceSar: number, _isGat: boolean): string {
  const formattedNumber = Number.isInteger(priceSar)
    ? String(priceSar)
    : priceSar.toFixed(2);
  void _isGat;
  const label = `${formattedNumber} ر.س`;
  return label;
}

export function AccessCodeRedemptionCard({
  daysRemaining = null,
  examId = null,
}: AccessCodeRedemptionCardProps = {}) {
  const { activeExam } = useActiveExam();
  const {
    subscription,
    hasActiveSubscription,
    isLoading: isAuthLoading,
    refreshSubscription,
  } = useAuth();
  const queryClient = useQueryClient();

  const [code, setCode] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<UUID | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [redeemSuccess, setRedeemSuccess] = useState<RedeemAccessCodeResult | null>(null);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  const isGatExam = (activeExam?.slug ?? '').toLowerCase() === 'gat';

  const resolvedExamId =
    examId && !examId.startsWith('fallback-')
      ? examId
      : activeExam?.id && !activeExam.id.startsWith('fallback-')
        ? activeExam.id
        : undefined;

  const plansQuery = useQuery({
    queryKey: ['student-active-plans', resolvedExamId ?? 'all'],
    queryFn: async () => {
      const scoped = await subscriptionService.getActivePlans(resolvedExamId);
      if (scoped.length > 0 || !resolvedExamId) {
        return scoped;
      }
      return subscriptionService.getActivePlans(undefined);
    },
    staleTime: 5 * 60_000,
  });

  const plans = plansQuery.data ?? [];

  const isSubscriptionRecordActive = useMemo(() => {
    if (!subscription || subscription.status !== 'active') {
      return false;
    }
    const nowMs = Date.now();
    const startMs = subscription.starts_at ? new Date(subscription.starts_at).getTime() : null;
    const endMs = subscription.ends_at ? new Date(subscription.ends_at).getTime() : null;
    const startOk = startMs === null || (!Number.isNaN(startMs) && startMs <= nowMs);
    const endOk = endMs === null || (!Number.isNaN(endMs) && endMs > nowMs);
    return startOk && endOk;
  }, [subscription]);

  const hasActivePlanBanner =
    hasActiveSubscription || isSubscriptionRecordActive || Boolean(redeemSuccess);

  const activePlanTitle = useMemo(() => {
    const cleanTitle = (raw: string) =>
      raw
        .replace(/^[\s\u200E\u200F\u202A-\u202E\u2066-\u2069]+/, '')
        .trim()
        .replace(/^(باقة|باقه|خطة|خطه)\s+\1(?=\s|$)/, '$1');

    const redeemedTitle = redeemSuccess?.plan_title_ar?.trim();
    if (redeemedTitle) return cleanTitle(redeemedTitle);

    if (subscription?.plan_id) {
      const matched = plans.find((p) => p.id === subscription.plan_id);
      if (matched?.title_ar?.trim()) {
        const base = cleanTitle(matched.title_ar);
        if (
          matched.duration_days > 0 &&
          !base.includes(String(matched.duration_days)) &&
          !/يوم/.test(base)
        ) {
          return `${base} (${matched.duration_days} يوماً)`;
        }
        return base;
      }
    }

    const subRecord = subscription as unknown as Record<string, unknown> | null;
    const directTitle =
      (typeof subRecord?.plan_title_ar === 'string' && subRecord.plan_title_ar.trim()) ||
      (typeof subRecord?.plan_name_ar === 'string' && subRecord.plan_name_ar.trim()) ||
      '';
    if (directTitle) return cleanTitle(directTitle);

    return 'باقة نشطة';
  }, [subscription, plans, redeemSuccess?.plan_title_ar]);

  const isStatusBannerLoading =
    isAuthLoading || (hasActivePlanBanner && Boolean(subscription?.plan_id) && plansQuery.isLoading);

  const activeExpiryIso = redeemSuccess?.ends_at || subscription?.ends_at || '';



  const recommendedPlan = useMemo(
    () => pickRecommendedPlan(plans, daysRemaining),
    [plans, daysRemaining]
  );

  const activeSelectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? recommendedPlan ?? null,
    [plans, selectedPlanId, recommendedPlan]
  );

  function handleSelectPlan(plan: Plan) {
    setSelectedPlanId(plan.id);
    setErrorMessage(null);
    codeInputRef.current?.focus();
  }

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
      if (queryClient) {
        await queryClient.invalidateQueries({ queryKey: ['student-active-plans'] });
      }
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
          variant={isStatusBannerLoading ? 'neutral' : hasActivePlanBanner ? 'success' : 'warning'}
          size="md"
          icon={
            isStatusBannerLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : hasActivePlanBanner ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )
          }
        >
          {isStatusBannerLoading ? 'جارٍ التحقق...' : hasActivePlanBanner ? 'اشتراك نشط' : 'باقة مجانية'}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {isStatusBannerLoading ? (
          <div
            aria-hidden="true"
            className="h-14 w-full animate-pulse rounded-xl border border-slate-200 bg-slate-100/80"
          />
        ) : hasActivePlanBanner ? (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 ps-4 pe-4 py-3.5 text-sm text-emerald-950"
          >
            <div className="flex items-center gap-2.5">
              <CalendarClock className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
              <div>
                <p className="font-bold">
                  {/^(?:ال)?(?:باقة|باقه|خطة|خطه)(?:\s|$)/.test(activePlanTitle.trim())
                    ? 'أنت الآن على '
                    : 'أنت الآن على باقة '}
                  <span dir="auto">{activePlanTitle}</span>
                </p>
                {activeExpiryIso ? (
                  <p className="text-xs text-emerald-800">
                    ساري حتى:{' '}
                    <span dir="auto" className="font-semibold">
                      {formatArabicDate(activeExpiryIso)}
                    </span>
                  </p>
                ) : null}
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

        {/* Active Plans Grid & Countdown Recommendation */}
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-900 sm:text-sm">
              الباقات المتاحة للاشتراك
            </span>
            
          </div>

          {plansQuery.isLoading ? (
            <div className="flex items-center justify-center gap-2 py-4 text-xs font-semibold text-slate-600">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
              <span>جارٍ تحميل الباقات المتاحة...</span>
            </div>
          ) : plansQuery.isError ? (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-900"
            >
              <span>
                تعذّر تحميل الباقات:{' '}
                {plansQuery.error instanceof Error ? plansQuery.error.message : 'خطأ في الاتصال.'}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                startIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => void plansQuery.refetch()}
              >
                إعادة المحاولة
              </Button>
            </div>
          ) : plans.length === 0 ? (
            <p className="py-2 text-xs font-medium text-slate-500">
              لا توجد باقات اشتراك منشورة حالياً؛ يمكنك إدخال كود التفعيل مباشرة أدناه.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {plans.map((plan) => {
                const isRecommended = recommendedPlan?.id === plan.id;
                const isSelected = activeSelectedPlan?.id === plan.id;

                return (
                  <button
                    key={plan.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPlan(plan)}
                    className={[
                      'flex flex-col justify-between gap-2 rounded-xl border p-3 text-start transition-all',
                      isSelected
                        ? 'border-teal-600 bg-white ring-1 ring-teal-600 shadow-xs'
                        : 'border-slate-200 bg-white/90 hover:border-teal-300 hover:bg-white',
                    ].join(' ')}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span dir="auto" className="text-xs font-extrabold text-slate-900 sm:text-sm">
                        {plan.title_ar}
                      </span>
                      {isRecommended ? (
                        <Badge
                          variant="success"
                          size="sm"
                          icon={<Sparkles className="h-3 w-3" aria-hidden="true" />}
                        >
                          الأنسب لمدتك
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2 text-xs">
                      <span dir="auto" className="font-semibold text-slate-600">
                        {`${plan.duration_days} يوم`}
                      </span>
                      <span dir="auto" className="font-extrabold text-teal-800">
                        {formatSarPrice(plan.price_sar, isGatExam)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {activeSelectedPlan ? (
            <p dir="auto" className="text-[11px] font-semibold text-teal-900">
              الباقة المحددة:{' '}
              <span dir="auto">{activeSelectedPlan.title_ar}</span>{' '}
              <span dir="auto">({`${activeSelectedPlan.duration_days} يوم`})</span>
              {' '}— أدخل كود التفعيل أدناه لإتمام التفعيل.
            </p>
          ) : null}
        </div>

        {redeemSuccess ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 ps-3.5 pe-3.5 py-3 text-xs font-medium text-emerald-900 sm:text-sm"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <div>
              <p className="font-bold">
                تم تفعيل «<span dir="auto">{redeemSuccess.plan_title_ar}</span>» بنجاح!
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                تاريخ الانتهاء الجديد: <span dir="auto">{formatArabicDate(redeemSuccess.ends_at)}</span>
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
              ref={codeInputRef}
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
            disabled={isSubmitting}
            isLoading={isSubmitting}
            className="sm:w-auto"
          >
            {hasActivePlanBanner ? 'تمديد بكود جديد' : 'تفعيل الكود الآن'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
