import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getDeepLinkParent, goBackOneStep } from '../../lib/backNavigation';
import { useQuery } from '@tanstack/react-query';
import { applyPageSeo } from '../../lib/pageSeo';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  CreditCard,
  Gauge,
  Mail,
  MessageCircle,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import {
  OFFICIAL_SUPPORT_EMAIL,
  OFFICIAL_SUPPORT_WHATSAPP_PHONE,
} from '../../config/brand';
import { useAuth } from '../auth';
import { subscriptionService } from '../../services/subscription.service';

interface PricingTier {
  id: string;
  nameAr: string;
  priceAr: string;
  periodAr: string;
  descriptionAr: string;
  popular?: boolean;
  features: ReactNode[];
  ctaLabelAr: string;
  ctaType: 'free' | 'paid';
}

const PRICING_TIERS: PricingTier[] = [
  {
    id: 'free',
    nameAr: 'الباقة المجانية',
    priceAr: '0',
    periodAr: 'ر.س — مجاناً',
    descriptionAr: 'بداية مثالية لاكتشاف مستواك الحقيقي دون بطاقة دفع.',
    features: [
      <>
        اختبار تشخيصي مجاني لـ{' '}
        <span dir="ltr" className="inline-block font-en">
          GAT
        </span>{' '}
        و{' '}
        <span dir="ltr" className="inline-block font-en">
          STEP
        </span>
      </>,
      'تحدي يومي ومحاكي سبرنت السريع (60 ثانية)',
      '10 أسئلة يومياً مع الشرح المفصّل',
      'دفتر الأخطاء الذكي (SRS)',
    ],
    ctaLabelAr: 'ابدأ مجاناً الآن',
    ctaType: 'free',
  },
  {
    id: 'focus-month',
    nameAr: 'شهر تركيز',
    priceAr: '49',
    periodAr: 'ر.س / 30 يوماً',
    descriptionAr: 'مراجعة مكثّفة لمدة 30 يوماً ثابتة قبل اختبارك القريب.',
    features: [
      <>
        وصول كامل لجميع أسئلة{' '}
        <span dir="ltr" className="inline-block font-en">
          GAT
        </span>{' '}
        و{' '}
        <span dir="ltr" className="inline-block font-en">
          STEP
        </span>{' '}
        لمدة 30 يوماً
      </>,
      'محاكي قياس الكامل (CBT) مع وضع التركيز',
      'رادار السرعة والدقة وتحليل نقاط الضعف',
      'دفتر الأخطاء غير المحدود ومراجعات SRS',
    ],
    ctaLabelAr: 'طلب تفعيل شهر تركيز',
    ctaType: 'paid',
  },
  {
    id: 'until-exam',
    nameAr: 'خطة 90 يوماً',
    priceAr: '99',
    periodAr: 'ر.س / 90 يوماً',
    descriptionAr: 'خطة يومية منظمة لمدة 90 يوماً ثابتة وتدريب شامل للمهارات.',
    popular: true,
    features: [
      'وصول كامل لجميع الميزات لمدة 90 يوماً ثابتة من تاريخ التفعيل',
      'خطة يومية منظمة وتوزيع تدريبي للمهارات',
      'اختبارات ستيب الشاملة (بتوزيع تدريبي للمنصة) ومشغّل الاستماع الذكي',
      'تقرير الأداء الشخصي وبطاقة الفخر للإنجازات',
    ],
    ctaLabelAr: 'طلب تفعيل خطة 90 يوماً',
    ctaType: 'paid',
  },
  {
    id: 'full-season',
    nameAr: 'موسم كامل + ضمان',
    priceAr: '149',
    periodAr: 'ر.س / 365 يوماً',
    descriptionAr: 'تغطية شاملة لمدة 365 يوماً ثابتة مع ضمان التحسن المشروط.',
    features: [
      'وصول كامل لجميع الميزات لمدة سنة كاملة (365 يوماً)',
      'خطة تطويرية متكاملة والتذكير اليومي الاختياري (PDPL)',
      'ضمان التحسن المشروط (21 يوماً، 300 سؤال مؤهل ≥ 3 ثوانٍ/سؤال، محاكيان CBT، ومراجعة ≥ 70% من أخطاء SRS)',
      'أولوية في التحديثات والأسئلة الجديدة طوال الموسم',
    ],
    ctaLabelAr: 'طلب تفعيل موسم كامل',
    ctaType: 'paid',
  },
];

function buildUpgradeMailtoLink(planName: string): string {
  const subject = `طلب تفعيل باقة: ${planName} — منصة الصفوة التعليمية`;
  const body = `السلام عليكم،\nأرغب في الاستفسار عن تفعيل باقة «${planName}» في منصة الصفوة التعليمية.\n\nالبريد المسجل في المنصة:\nرقم الجوال (اختياري):`;
  return `mailto:${OFFICIAL_SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function buildUpgradeWhatsAppLink(planName: string): string | null {
  if (!/^[1-9]\d{9,14}$/.test(OFFICIAL_SUPPORT_WHATSAPP_PHONE)) {
    return null;
  }
  const message = `السلام عليكم، أرغب في الاستفسار عن تفعيل باقة «${planName}» في منصة الصفوة التعليمية.`;
  return `https://wa.me/${OFFICIAL_SUPPORT_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
}

const UUID_VALUE_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatArabicPlanWithDuration(
  title: string,
  durationDays: number | null
): string {
  const cleanTitle = title.trim();
  if (!cleanTitle) return '';
  if (!durationDays || durationDays <= 0) return cleanTitle;
  const daysStr = String(durationDays);
  if (cleanTitle.includes(daysStr) || /يوم/.test(cleanTitle)) {
    return cleanTitle;
  }
  return `${cleanTitle} (${daysStr} يوماً)`;
}

function mapDurationDaysToTierLabel(durationDays: number | null): string | null {
  if (!durationDays || !Number.isFinite(durationDays) || durationDays <= 0) {
    return null;
  }
  if (durationDays >= 28 && durationDays <= 32) {
    return formatArabicPlanWithDuration(
      PRICING_TIERS.find((t) => t.id === 'focus-month')?.nameAr ?? 'شهر تركيز',
      30
    );
  }
  if (durationDays >= 85 && durationDays <= 95) {
    return PRICING_TIERS.find((t) => t.id === 'until-exam')?.nameAr ?? 'خطة 90 يوماً';
  }
  if (durationDays >= 355 && durationDays <= 370) {
    return formatArabicPlanWithDuration(
      PRICING_TIERS.find((t) => t.id === 'full-season')?.nameAr ?? 'موسم كامل + ضمان',
      365
    );
  }
  return `خطة ${durationDays} يوماً`;
}

function mapPlanTokenToTierLabel(
  rawToken: string,
  durationDays: number | null
): string | null {
  const trimmed = rawToken.trim();
  if (!trimmed) return null;
  const norm = trimmed.toLowerCase();

  const tierMatch = PRICING_TIERS.find(
    (t) => t.id.toLowerCase() === norm || t.nameAr.trim().toLowerCase() === norm
  );
  if (tierMatch) {
    const inferredDays =
      durationDays ??
      (tierMatch.id === 'focus-month'
        ? 30
        : tierMatch.id === 'until-exam'
          ? 90
          : tierMatch.id === 'full-season'
            ? 365
            : null);
    return formatArabicPlanWithDuration(tierMatch.nameAr, inferredDays);
  }

  if (
    /\b(365|12m|1y|year|yearly|annual|season|full[-_ ]?season)\b/i.test(norm) ||
    norm.includes('موسم') ||
    norm.includes('سنوي')
  ) {
    return formatArabicPlanWithDuration(
      PRICING_TIERS.find((t) => t.id === 'full-season')?.nameAr ?? 'موسم كامل + ضمان',
      365
    );
  }
  if (
    /\b(90|3m|quarter|quarterly|until[-_ ]?exam)\b/i.test(norm) ||
    norm.includes('90') ||
    norm.includes('ربع سنوي') ||
    norm.includes('3 شهور') ||
    norm.includes('٣ شهور')
  ) {
    return PRICING_TIERS.find((t) => t.id === 'until-exam')?.nameAr ?? 'خطة 90 يوماً';
  }
  if (
    /\b(30|1m|month|monthly|focus[-_ ]?month)\b/i.test(norm) ||
    norm.includes('شهر تركيز') ||
    norm.includes('شهري') ||
    norm.includes('شهر واحد') ||
    norm === 'شهر'
  ) {
    return formatArabicPlanWithDuration(
      PRICING_TIERS.find((t) => t.id === 'focus-month')?.nameAr ?? 'شهر تركيز',
      30
    );
  }

  if (!UUID_VALUE_RE.test(trimmed)) {
    return formatArabicPlanWithDuration(trimmed, durationDays);
  }
  return null;
}

function resolveSubscriptionDurationDays(
  subRecord: Record<string, unknown> | null
): number | null {
  if (!subRecord) return null;
  const rawDuration = subRecord.duration_days ?? subRecord.durationDays;
  if (rawDuration !== null && rawDuration !== undefined && rawDuration !== '') {
    const parsed = Number(rawDuration);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.round(parsed);
    }
  }

  const rawStart =
    typeof subRecord.starts_at === 'string'
      ? subRecord.starts_at
      : typeof subRecord.start_at === 'string'
        ? subRecord.start_at
        : typeof subRecord.created_at === 'string'
          ? subRecord.created_at
          : '';
  const rawEnd =
    typeof subRecord.ends_at === 'string'
      ? subRecord.ends_at
      : typeof subRecord.expires_at === 'string'
        ? subRecord.expires_at
        : '';

  if (rawEnd) {
    const endMs = new Date(rawEnd).getTime();
    if (!Number.isNaN(endMs)) {
      if (rawStart) {
        const startMs = new Date(rawStart).getTime();
        if (!Number.isNaN(startMs) && endMs > startMs) {
          return Math.max(1, Math.round((endMs - startMs) / 86_400_000));
        }
      }
      const remainingDays = Math.round((endMs - Date.now()) / 86_400_000);
      if (remainingDays > 180) return 365;
      if (remainingDays > 32) return 90;
      if (remainingDays >= 1) return 30;
    }
  }

  return null;
}

function normalizePlanDisplayTitle(rawTitle: string): string {
  const cleaned = rawTitle
    .replace(/^[\s\u200E\u200F\u202A-\u202E\u2066-\u2069]+/, '')
    .trim();
  return cleaned
    .replace(/^(باقة|باقه|خطة|خطه)\s+\1(?=\s|$)/, '$1')
    .replace(/^ال(باقة|باقه|خطة|خطه)\s+\1(?=\s|$)/, 'ال$1');
}

function formatCurrentPlanLinePrefix(planTitle: string): string {
  const normalized = normalizePlanDisplayTitle(planTitle);
  return /^(?:ال)?(?:باقة|باقه|خطة|خطه)(?:\s|$)/.test(normalized)
    ? 'أنت الآن على '
    : 'أنت الآن على باقة ';
}

export function PricingPage() {
  const {
    session,
    subscription,
    hasActiveSubscription,
    isLoading: isAuthLoading,
    refreshSubscription,
  } = useAuth();
  const [showCodeModal, setShowCodeModal] = useState<boolean>(false);
  const [codeInput, setCodeInput] = useState<string>('');
  const [codeLoading, setCodeLoading] = useState<boolean>(false);
  const [codeMessage, setCodeMessage] = useState<string | null>(null);
  const [redeemedPlanTitle, setRedeemedPlanTitle] = useState<string | null>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const isSubscriptionActive = useMemo(() => {
    if (hasActiveSubscription) return true;
    if (!subscription || subscription.status !== 'active') return false;
    const subRecord = subscription as unknown as Record<string, unknown>;
    const rawEnd =
      subscription.ends_at ||
      (typeof subRecord.expires_at === 'string' ? subRecord.expires_at : '');
    const nowMs = Date.now();
    const startMs = subscription.starts_at ? new Date(subscription.starts_at).getTime() : null;
    const endMs = rawEnd ? new Date(rawEnd).getTime() : null;
    const startOk = startMs === null || (!Number.isNaN(startMs) && startMs <= nowMs);
    const endOk = endMs === null || (!Number.isNaN(endMs) && endMs > nowMs);
    return startOk && endOk;
  }, [hasActiveSubscription, subscription]);

  const plansQuery = useQuery({
    queryKey: ['pricing-active-plans'],
    queryFn: () => subscriptionService.getActivePlans(),
    enabled: Boolean(isSubscriptionActive || subscription?.plan_id),
    staleTime: 5 * 60_000,
  });

  const activePlanName = useMemo(() => {
    if (!isSubscriptionActive) return null;
    const subRecord = subscription as unknown as Record<string, unknown> | null;
    const durationDays = resolveSubscriptionDurationDays(subRecord);

    if (redeemedPlanTitle) {
      return (
        mapPlanTokenToTierLabel(redeemedPlanTitle, durationDays) ??
        formatArabicPlanWithDuration(redeemedPlanTitle, durationDays)
      );
    }

    const explicitArabicFields = [
      subRecord?.plan_title_ar,
      subRecord?.plan_name_ar,
      subRecord?.title_ar,
    ];
    for (const candidate of explicitArabicFields) {
      if (typeof candidate === 'string' && candidate.trim()) {
        return formatArabicPlanWithDuration(candidate, durationDays);
      }
    }

    const subPlanId =
      typeof subRecord?.plan_id === 'string' ? subRecord.plan_id.trim() : '';
    const subPlanCode =
      typeof subRecord?.plan_code === 'string'
        ? subRecord.plan_code.trim()
        : typeof subRecord?.code === 'string'
          ? subRecord.code.trim()
          : '';

    const matchedPlan = (plansQuery.data ?? []).find(
      (p) =>
        (subPlanId && p.id === subPlanId) ||
        (subPlanCode && p.code.toLowerCase() === subPlanCode.toLowerCase())
    );
    if (matchedPlan?.title_ar?.trim()) {
      return formatArabicPlanWithDuration(
        matchedPlan.title_ar,
        matchedPlan.duration_days || durationDays
      );
    }

    const tokenCandidates = [
      subRecord?.plan_name,
      subRecord?.name,
      subRecord?.plan_code,
      subRecord?.code,
      subRecord?.tier,
      subRecord?.plan_id,
      subRecord?.payment_reference,
      subRecord?.access_code_used,
    ];
    for (const candidate of tokenCandidates) {
      if (typeof candidate === 'string' && candidate.trim()) {
        const mapped = mapPlanTokenToTierLabel(candidate, durationDays);
        if (mapped) return mapped;
      }
    }

    const byDuration = mapDurationDaysToTierLabel(durationDays);
    if (byDuration) return byDuration;

    return 'الباقة المفعّلة';
  }, [isSubscriptionActive, redeemedPlanTitle, subscription, plansQuery.data]);

  const isPlanResolving =
    isAuthLoading || (isSubscriptionActive && Boolean(subscription?.plan_id) && plansQuery.isLoading);

  const normalizedActivePlanName = activePlanName
    ? normalizePlanDisplayTitle(activePlanName)
    : null;

  useEffect(() => { applyPageSeo({ title: 'الباقات والأسعار | منصة الصفوة التعليمية', description: 'تعرف على باقات منصة الصفوة التعليمية لـ GAT و STEP ومدة الاشتراك ووسائل التفعيل.', path: '/pricing' }); }, []);
  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/"
            className="flex min-h-[44px] items-center gap-2.5 rounded-xl px-1 text-start"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-primary,#059669)] text-white shadow-xs">
              <Gauge className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-sm font-extrabold text-slate-900 sm:text-base">
              منصة الصفوة التعليمية
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="min-h-[42px]"
              startIcon={<ArrowRight className="h-4 w-4" />}
              onClick={() =>
                goBackOneStep(
                  navigate,
                  location,
                  session ? '/dashboard' : getDeepLinkParent(location.pathname)
                )
              }
            >
              العودة
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        <section className="mx-auto max-w-3xl space-y-4 text-center">
          <h1 className="whitespace-nowrap text-[clamp(1.125rem,5.2vw,2.25rem)] font-extrabold tracking-tight text-slate-900">
            اختر الباقة المناسبة لك
          </h1>

          {isPlanResolving ? (
            <div
              aria-hidden="true"
              className="mx-auto mt-3 h-12 w-full max-w-2xl animate-pulse rounded-2xl border border-slate-200 bg-slate-100/80"
            />
          ) : normalizedActivePlanName ? (
            <div className="mx-auto mt-3 flex w-full max-w-2xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-2.5 text-xs sm:text-sm text-slate-800">
              <div className="flex flex-wrap items-center gap-2 font-semibold">
                <Badge variant="success" size="sm" className="shrink-0 whitespace-nowrap">
                  مفعّل
                </Badge>
                <span>
                  {formatCurrentPlanLinePrefix(normalizedActivePlanName)}
                  <span dir="auto" className="font-extrabold text-emerald-800">
                    {normalizedActivePlanName}
                  </span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCodeModal((v) => !v)}
                className="rounded-xl border border-emerald-600/30 bg-white px-3.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 transition"
              >
                تفعيل كود
              </button>
            </div>
          ) : (
            <div className="mx-auto mt-3 flex w-full max-w-2xl items-center justify-center">
              <button
                type="button"
                onClick={() => setShowCodeModal((v) => !v)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              >
                تفعيل كود
              </button>
            </div>
          )}
          {showCodeModal && (
            <div className="mx-auto mt-3 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-4 text-right shadow-sm">
              <div className="space-y-3">
                <div className="text-sm font-bold text-slate-800">تفعيل كود الاشتراك</div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="أدخل كود التفعيل"
                    dir="ltr"
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={codeLoading || !codeInput.trim()}
                    onClick={async () => {
                      setCodeLoading(true);
                      setCodeMessage(null);
                      try {
                        const redeemed = await subscriptionService.redeemAccessCode(codeInput.trim());
                        if (redeemed?.plan_title_ar?.trim()) {
                          setRedeemedPlanTitle(redeemed.plan_title_ar.trim());
                        }
                        await refreshSubscription();
                        setCodeInput('');
                        setShowCodeModal(false);
                      } catch (err) {
                        setCodeMessage(err instanceof Error ? err.message : 'تعذر تفعيل الكود');
                      } finally {
                        setCodeLoading(false);
                      }
                    }}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {codeLoading ? 'جاري التفعيل...' : 'تفعيل'}
                  </button>
                </div>
                {codeMessage && <p className="text-xs font-semibold text-rose-600">{codeMessage}</p>}
              </div>
            </div>
          )}
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            ابدأ مجاناً بالاختبار التشخيصي، ورقِّ حسابك فقط عندما تلمس الفارق في سرعتك ودقتك.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            
          </div>

          <div className="pt-2">
            <Link
              to="/diagnostic"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary,#059669)] px-6 text-sm font-extrabold text-white shadow-sm transition-opacity hover:opacity-95"
            >
              <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>اعرف تقديرك التدريبي مجاناً (بدون تسجيل)</span>
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 xl:grid-cols-4">
          {PRICING_TIERS.map((tier) => {
            const whatsAppUrl =
              tier.ctaType === 'paid' ? buildUpgradeWhatsAppLink(tier.nameAr) : null;

            return (
              <Card
                key={tier.id}
                padding="md"
                className={[
                  'relative flex h-full flex-col bg-white transition-all',
                  tier.popular
                    ? 'border-2 border-[var(--brand-primary,#059669)] shadow-md ring-1 ring-[var(--brand-primary,#059669)]/15'
                    : 'border-slate-200 shadow-xs',
                ].join(' ')}
              >
                <div className="flex min-h-[96px] flex-col justify-start">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-lg font-extrabold text-slate-900">{tier.nameAr}</h2>
                    {tier.popular ? (
                      <Badge
                        variant="primary"
                        size="sm"
                        icon={<Star className="h-3 w-3" />}
                        className="shrink-0 whitespace-nowrap"
                      >
                        الأكثر طلباً
                      </Badge>
                    ) : null}
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">
                    {tier.descriptionAr}
                  </p>
                </div>

                <div className="mt-4 flex min-h-[96px] flex-col justify-center rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3.5 text-start">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-en text-3xl font-extrabold text-slate-900">
                      {tier.priceAr}
                    </span>
                    <span className="text-xs font-bold text-slate-600">{tier.periodAr}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    شامل ضريبة القيمة المضافة 15% • مدة ثابتة بدون تجديد تلقائي
                  </p>
                </div>

                <div className="mt-5 flex-1">
                  <ul className="space-y-2.5 text-start text-xs leading-relaxed text-slate-700 sm:text-sm">
                    {tier.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-auto pt-5">
                  <div className="space-y-2 border-t border-slate-100 pt-4">
                    {tier.ctaType === 'free' ? (
                      <button
                        type="button"
                        onClick={() => navigate(session ? '/dashboard' : '/register')}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 transition-colors hover:bg-slate-50"
                      >
                        <span>{tier.ctaLabelAr}</span>
                      </button>
                    ) : (
                      <a
                        href={buildUpgradeMailtoLink(tier.nameAr)}
                        className={[
                          'inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors',
                          tier.popular
                            ? 'bg-[var(--brand-primary,#059669)] text-white shadow-sm hover:opacity-95'
                            : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
                        ].join(' ')}
                      >
                        <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{tier.ctaLabelAr}</span>
                      </a>
                    )}

                    <div className="flex min-h-[38px] items-center justify-center">
                      {tier.ctaType === 'free' ? (
                        <span className="text-center text-[11px] font-medium text-slate-400">
                          دخول فوري دون الحاجة إلى بطاقة دفع
                        </span>
                      ) : whatsAppUrl ? (
                        <a
                          href={whatsAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-50"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>أو عبر واتساب</span>
                        </a>
                      ) : (
                        <p className="text-center text-[11px] font-medium leading-snug text-slate-500">
                          التفعيل عبر كود التفعيل أو التواصل المباشر
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>

        <div className="space-y-1.5 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-4 py-3 text-start text-xs leading-relaxed text-slate-500">
          <p>
            • <strong className="font-semibold text-slate-600">خطة 90 يوماً:</strong> المدة المحددة للباقة هي 90 يوماً ثابتة من التفعيل بدون تجديد تلقائي أو تمديد تلقائي بعد انتهاء الـ 90 يوماً.
          </p>
          <p>
            • <strong className="font-semibold text-slate-600">موسم كامل + ضمان:</strong> مدة الخطة أو الباقة مستقلة عن شروط الأهلية (21 يوماً، 300 سؤال مؤهل ≥ 3 ثوانٍ/سؤال، محاكيان CBT، ومراجعة ≥ 70% من أخطاء SRS؛ وتحسن ملموس = +5 نقاط على مقياس 100 بدليل نتيجة رسمية (مثلاً من 68 إلى 73 على الأقل) مقارنةً بخط الأساس المقبول). وإذا كان موعد اختبارك أبعد من مدة الخطة فتُحتسب الأهلية ضمن فترة الاشتراك الفعّالة وفق{' '}
            <Link
              to="/guarantee"
              className="font-bold text-[var(--brand-primary,#059669)] underline"
            >
              شروط الضمان والاسترداد
            </Link>
            .
          </p>
        </div>

        <Card
          padding="lg"
          className="border-[var(--brand-border,#A7F3D0)] bg-gradient-to-l from-emerald-50/70 via-white to-white shadow-xs"
        >
          <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5 text-start">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand-primary,#059669)] text-white shadow-xs">
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <Badge variant="info" size="sm">
                  المدارس والمعلمون (قريباً)
                </Badge>
                <h2 className="text-lg font-extrabold text-slate-900">
                  لوحة المعلم والفصول قيد التطوير (قريباً) — التفعيل التجريبي حالياً بالتواصل المباشر
                </h2>
                <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                  وفّر لطلاب مدرستك أو مجموعتك التدريبية فصولاً منظمة بكود انضمام خاص وتقارير متابعة
                  دورية للأداء والمهارات الأضعف.
                </p>
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto">
              <a
                href={buildUpgradeMailtoLink('المدارس والمعلمون (قريباً) (تجربة لوحة المعلم وفصول بكود)')}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-slate-800 sm:w-auto"
              >
                <Mail className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>تواصل المدارس والمعلمين</span>
              </a>
              <p className="text-center text-[11px] font-medium text-slate-500">
                البريد الرسمي:{' '}
                <a
                  href={`mailto:${OFFICIAL_SUPPORT_EMAIL}`}
                  dir="ltr"
                  className="font-mono font-bold text-emerald-700 hover:underline"
                >
                  {OFFICIAL_SUPPORT_EMAIL}
                </a>
              </p>
            </div>
          </div>
        </Card>

        <Card padding="md" className="border-[#E2E8F0] bg-white shadow-xs">
          <div className="space-y-4">
            <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-start">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold text-[#090D16] sm:justify-start">
                  <CreditCard
                    className="h-4 w-4 shrink-0 text-[var(--brand-primary,#059669)]"
                    aria-hidden="true"
                  />
                  <span>وسائل الدفع الإلكتروني (غير متاحة للدفع الفوري حالياً)</span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  التفعيل الحالي متاح عبر <strong>كود التفعيل من لوحة الطالب</strong> أو{' '}
                  <strong>التواصل المباشر</strong> دون خصم إلكتروني تلقائي أو دفع فوري مفعّل،
                  لحين استكمال الربط المباشر مع بوابة الدفع السعودية.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex min-h-[38px] items-center rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 text-xs font-extrabold text-slate-800">
                  مدى <span dir="ltr" className="ms-1.5 inline-block font-en text-[11px] text-slate-500">mada</span> <span className="text-[11px] text-slate-500">(قريباً)</span>
                </span>
                <span className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-900 bg-slate-900 px-3.5 font-en text-xs font-extrabold text-white">
                  Apple Pay (قريباً)
                </span>
                <span className="inline-flex min-h-[38px] items-center rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 text-xs font-extrabold text-amber-950">
                  تمارا <span dir="ltr" className="ms-1.5 inline-block font-en text-[11px] text-amber-800">Tamara</span>
                </span>
                <span className="inline-flex min-h-[38px] items-center rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 font-en text-xs font-extrabold text-slate-800">
                  Visa / Mastercard (قريباً)
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 text-start text-xs leading-relaxed text-emerald-950">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <p>
                <strong>جاهزية الفاتورة الضريبية:</strong> جميع الأسعار بالريال السعودي (
                <span dir="ltr" className="inline-block font-en font-bold">
                  SAR
                </span>
                ) ومهيّأة لإصدار فاتورة ضريبية إلكترونية شاملة ضريبة القيمة المضافة (
                <span dir="ltr" className="inline-block font-en font-bold tabular-nums">
                  15%
                </span>
                ) متوافقة مع متطلبات{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  ZATCA
                </span>{' '}
                فور تفعيل بوابة الدفع المباشر.
              </p>
            </div>
          </div>
        </Card>
      </main>

      <ComplianceFooter />
    </div>
  );
}