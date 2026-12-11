import type { ReactNode } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
  Sparkles,
  Star,
} from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import {
  OFFICIAL_SUPPORT_EMAIL,
  OFFICIAL_SUPPORT_WHATSAPP_PHONE,
} from '../../config/brand';
import { computeTargetDays } from '../../lib/studyPlan';
import { useAuth } from '../auth';
import { paymentService, type SaudiPaymentMethod } from '../../services/payment.service';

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

const BASE_PRICING_TIERS: PricingTier[] = [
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
      'تحدي يومي ومحاكي سبرنت 3 دقائق',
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
    descriptionAr: 'مثالية للمراجعة المكثّفة قبل موعد اختبارك القريب.',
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
      'محاكي قياس الكامل (CBT) مع وضع التركيز Zen',
      'رادار السرعة والدقة وتحليل نقاط الضعف',
      'دفتر الأخطاء غير المحدود ومراجعات SRS',
    ],
    ctaLabelAr: 'طلب تفعيل شهر تركيز',
    ctaType: 'paid',
  },
  {
    id: 'until-exam',
    nameAr: 'حتى الاختبار',
    priceAr: '99',
    periodAr: 'ر.س / 90 يوماً',
    descriptionAr:
      'تغطية كاملة حتى يوم اختبارك (بدون تجديد شهري) مع خطة GPS اليومية واختبارات ستيب الموزونة — بينما «شهر تركيز» (49 ر.س / 30 يوماً) مخصصة للمراجعة المكثّفة السريعة في الشهر الأخير فقط.',
    popular: true,
    features: [
      'وصول كامل لجميع الميزات لمدة 90 يوماً',
      'خطة GPS اليومية المخصصة حسب موعد اختبارك',
      'اختبارات ستيب الشاملة الموزونة ومشغّل الاستماع الذكي',
      'تقرير الأداء الشخصي وبطاقة الفخر للإنجازات',
    ],
    ctaLabelAr: 'طلب تفعيل حتى الاختبار',
    ctaType: 'paid',
  },
  {
    id: 'full-season',
    nameAr: 'موسم كامل + ضمان',
    priceAr: '149',
    periodAr: 'ر.س / سنة كاملة',
    descriptionAr: 'تغطية شاملة لمدة 365 يوماً مع ضمان التحسن المشروط (كل إجابة محتسبة ≥ 3 ثوانٍ؛ وتحسن ملموس = +5 نقاط/5% فأكثر بدليل نتيجة رسمية مقارنةً بخط الأساس المقبول). مدة الباقة مستقلة عن شروط الأهلية.',
    features: [
      'وصول كامل لجميع الميزات لمدة سنة كاملة (365 يوماً)',
      'خطة تطويرية متكاملة والتذكير اليومي الاختياري (PDPL)',
      'ضمان التحسن المشروط (21 يوماً، 300 سؤال ≥ 3 ثوانٍ/سؤال، محاكيين CBT، ومراجعة ≥ 70% من أخطاء SRS)',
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

export function PricingPage() {
  const navigate = useNavigate();
  const { session, profile, refreshSubscription } = useAuth();
  const [selectedMethod, setSelectedMethod] = useState<SaudiPaymentMethod>('mada');
  const [payingTierId, setPayingTierId] = useState<string | null>(null);
  const [checkoutNotice, setCheckoutNotice] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  const remainingExamDays = profile?.target_exam_date
    ? computeTargetDays(profile.target_exam_date, 65)
    : null;

  const tiers = BASE_PRICING_TIERS.map((tier) => {
    if (tier.id !== 'until-exam' || !remainingExamDays) return tier;
    return {
      ...tier,
      periodAr: `ر.س / ${remainingExamDays} يوماً حتى اختبارك`,
      features: [
        `وصول كامل لجميع الميزات حتى موعد اختبارك (${remainingExamDays} يوماً متبقياً)`,
        ...tier.features.slice(1),
      ],
    };
  });

  const handleInstantPay = async (tier: (typeof BASE_PRICING_TIERS)[number]) => {
    const numericPrice = Number(tier.priceAr);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) return;
    if (!session) {
      navigate('/login', { state: { redirectTo: '/pricing' } });
      return;
    }
    setPayingTierId(tier.id);
    setCheckoutNotice(null);
    try {
      const res = await paymentService.startInstantCheckout({
        tierId: tier.id as 'monthly-focus' | 'until-exam' | 'full-season',
        planNameAr: tier.nameAr,
        amountSar: numericPrice,
        method: selectedMethod,
        customerEmail: session.user.email ?? null,
      });
      if (res.activated) {
        await refreshSubscription();
        setCheckoutNotice({ type: 'success', text: res.messageAr });
      } else {
        setCheckoutNotice({ type: 'info', text: res.messageAr });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'تعذّر إتمام عملية الدفع الآن.';
      setCheckoutNotice({ type: 'error', text: msg });
    } finally {
      setPayingTierId(null);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      {/* Clean Public Header */}
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to={session ? '/dashboard' : '/login'}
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
              onClick={() => navigate(session ? '/dashboard' : '/login')}
            >
              {session ? 'لوحة الطالب' : 'تسجيل الدخول'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        {/* Hero Header */}
        <section className="mx-auto max-w-3xl space-y-4 text-center">
          <Badge variant="primary" size="md" icon={<Sparkles className="h-3.5 w-3.5" />}>
            باقات شفافة وعادلة — منصة الصفوة التعليمية
          </Badge>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            اختر الباقة المناسبة لرحلتك في القدرات (GAT) وستيب (STEP)
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            ابدأ مجاناً بالاختبار التشخيصي، ورقِّ حسابك فقط عندما تلمس الفارق في سرعتك ودقتك.
          </p>

          {/* Mandatory Transparency Highlights */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              دفع لمرة واحدة — بدون تجديد تلقائي
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-bold text-slate-700">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--brand-primary,#059669)]" aria-hidden="true" />
              جميع الأسعار نهائية وشاملة ضريبة القيمة المضافة 15%
            </span>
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

        {checkoutNotice ? (
          <div role="status" className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-900 sm:text-sm">
            {checkoutNotice.text}
          </div>
        ) : null}

        {/* 4 Student Pricing Tiers */}
        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {tiers.map((tier) => (
            <Card
              key={tier.id}
              padding="md"
              className={[
                'relative flex h-full flex-col justify-between bg-white transition-all',
                tier.popular
                  ? 'border-2 border-[var(--brand-primary,#059669)] shadow-md ring-1 ring-[var(--brand-primary,#059669)]/15'
                  : 'border-slate-200 shadow-xs',
              ].join(' ')}
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">{tier.nameAr}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">
                      {tier.descriptionAr}
                    </p>
                  </div>
                  {tier.popular ? (
                    <Badge variant="primary" size="sm" icon={<Star className="h-3 w-3" />}>
                      الأكثر طلباً
                    </Badge>
                  ) : null}
                </div>

                <div className="rounded-2xl border border-slate-100 bg-slate-50/80 px-4 py-3 text-start">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-en text-3xl font-extrabold text-slate-900">
                      {tier.priceAr}
                    </span>
                    <span className="text-xs font-bold text-slate-600">{tier.periodAr}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">
                    شامل ضريبة القيمة المضافة 15% • بدون تجديد تلقائي
                  </p>
                </div>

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

              <div className="mt-6 space-y-2 pt-3 border-t border-slate-100">
                {tier.ctaType === 'free' ? (
                  <Button
                    variant="outline"
                    fullWidth
                    className="min-h-[46px]"
                    onClick={() => navigate(session ? '/dashboard' : '/register')}
                  >
                    {tier.ctaLabelAr}
                  </Button>
                ) : (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      disabled={payingTierId === tier.id}
                      onClick={() => handleInstantPay(tier)}
                      className={[
                        'inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition-colors disabled:opacity-60',
                        tier.popular
                          ? 'bg-[var(--brand-primary,#059669)] text-white shadow-sm hover:opacity-95'
                          : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{payingTierId === tier.id ? 'جارٍ التفعيل...' : `دفع فوري (${tier.priceAr} ر.س)`}</span>
                    </button>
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
                    {(() => {
                      const whatsAppUrl = buildUpgradeWhatsAppLink(tier.nameAr);
                      if (whatsAppUrl) {
                        return (
                          <a
                            href={whatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-50"
                          >
                            <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>أو عبر واتساب</span>
                          </a>
                        );
                      }
                      return (
                        <p className="pt-1 text-center text-[11px] font-medium text-slate-500">
                          التفعيل والدعم عبر البريد الرسمي (يُراجع خلال يوم عمل واحد) أو عبر كود التفعيل
                        </p>
                      );
                    })()}
                  </div>
                )}

                {tier.id === 'full-season' ? (
                  <p className="text-center text-[11px] leading-relaxed text-slate-500">
                    مدة الخطة أو الباقة مستقلة عن شروط الأهلية (21 يوماً، 300 سؤال مؤهل ≥ 3 ثوانٍ/سؤال، محاكيان CBT، ومراجعة ≥ 70% من أخطاء SRS؛ وتحسن ملموس = +5 نقاط/5% بدليل نتيجة رسمية مقارنةً بخط الأساس المقبول). وإذا كان موعد اختبارك أبعد من مدة الخطة فتُحتسب الأهلية ضمن فترة الاشتراك الفعّالة وفق{' '}
                    <Link to="/guarantee" className="font-bold text-[var(--brand-primary,#059669)] underline">
                      شروط الضمان والاسترداد
                    </Link>
                  </p>
                ) : null}
              </div>
            </Card>
          ))}
        </section>

        {/* Schools & Teachers Card */}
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
                  المدارس والمعلمون
                </Badge>
                <h2 className="text-lg font-extrabold text-slate-900">
                  تجربة مجانية للوحة المعلم وفصول بكود مخصص
                </h2>
                <p className="max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
                  وفّر لطلاب مدرستك أو مجموعتك التدريبية فصولاً منظمة بكود انضمام خاص وتقارير متابعة
                  دورية للأداء والمهارات الأضعف.
                </p>
              </div>
            </div>

            <div className="flex w-full shrink-0 flex-col gap-2 sm:w-auto">
              <a
                href={buildUpgradeMailtoLink('المدارس والمعلمون (تجربة لوحة المعلم وفصول بكود)')}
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

        {/* Saudi Payment Methods & VAT Invoice Readiness Notice */}
        <Card padding="md" className="border-[#E2E8F0] bg-white shadow-xs">
          <div className="space-y-4">
            <div className="flex flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-start">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-center gap-2 text-sm font-extrabold text-[#090D16] sm:justify-start">
                  <CreditCard
                    className="h-4 w-4 shrink-0 text-[var(--brand-primary,#059669)]"
                    aria-hidden="true"
                  />
                  <span>وسائل الدفع المعتمدة في المملكة العربية السعودية</span>
                  <Badge variant="info" size="sm">
                    تفعيل تلقائي فوري
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  التفعيل الحالي متاح فورياً عبر <strong>كود التفعيل من لوحة الطالب</strong> أو{' '}
                  <strong>التواصل المباشر</strong> دون خصم إلكتروني تلقائي، لحين استكمال الربط
                  المباشر مع بوابة الدفع السعودية.
                </p>
              </div>

                            <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMethod('mada')}
                  className={selectedMethod === 'mada' ? 'inline-flex min-h-[38px] items-center rounded-xl border-2 border-emerald-600 bg-emerald-50/70 px-3.5 text-xs font-extrabold text-slate-900' : 'inline-flex min-h-[38px] items-center rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 text-xs font-extrabold text-slate-800'}
                >
                  مدى <span dir="ltr" className="ms-1.5 inline-block font-en text-[11px] text-teal-700">mada</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod('apple_pay')}
                  className={selectedMethod === 'apple_pay' ? 'inline-flex min-h-[38px] items-center rounded-xl border-2 border-emerald-500 bg-slate-900 px-3.5 font-en text-xs font-extrabold text-white' : 'inline-flex min-h-[38px] items-center rounded-xl border border-slate-900 bg-slate-900 px-3.5 font-en text-xs font-extrabold text-white'}
                >
                  Apple Pay
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod('tamara')}
                  className={selectedMethod === 'tamara' ? 'inline-flex min-h-[38px] items-center rounded-xl border-2 border-emerald-600 bg-amber-50 px-3.5 text-xs font-extrabold text-amber-950' : 'inline-flex min-h-[38px] items-center rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 text-xs font-extrabold text-amber-950'}
                >
                  تمارا <span dir="ltr" className="ms-1.5 inline-block font-en text-[11px] text-amber-800">Tamara</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMethod('card')}
                  className={selectedMethod === 'card' ? 'inline-flex min-h-[38px] items-center rounded-xl border-2 border-emerald-600 bg-emerald-50/70 px-3.5 font-en text-xs font-extrabold text-slate-900' : 'inline-flex min-h-[38px] items-center rounded-xl border border-[#E2E8F0] bg-slate-50 px-3.5 font-en text-xs font-extrabold text-slate-800'}
                >
                  Visa / Mastercard
                </button>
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
