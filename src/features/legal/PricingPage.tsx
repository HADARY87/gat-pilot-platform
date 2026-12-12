import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useEffect } from 'react';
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
  Sparkles,
  Star,
} from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import {
  OFFICIAL_SUPPORT_EMAIL,
  OFFICIAL_SUPPORT_WHATSAPP_PHONE,
} from '../../config/brand';
import { useAuth } from '../auth';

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
    descriptionAr: 'مثالية للمراجعة المكثّفة لمدة 30 يوماً ثابتة قبل موعد اختبارك القريب.',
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
    nameAr: 'خطة 90 يوماً',
    priceAr: '99',
    periodAr: 'ر.س / 90 يوماً',
    descriptionAr:
      'وصول كامل لمدة 90 يوماً ثابتة من التفعيل (بدون تجديد تلقائي أو تمديد بعد انتهاء المدة) مع خطة يومية واختبارات ستيب وفق التوزيع التدريبي للمنصة (منفصل عن المواصفة الرسمية للهيئة).',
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
    descriptionAr:
      'تغطية شاملة لمدة 365 يوماً ثابتة مع ضمان التحسن المشروط (كل إجابة محتسبة ≥ 3 ثوانٍ؛ وتحسن ملموس = +5 نقاط على مقياس 100 فأكثر (مثلاً من 68 إلى 73 على الأقل) بدليل نتيجة رسمية مقارنةً بخط الأساس المقبول). مدة الباقة مستقلة عن شروط الأهلية.',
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

export function PricingPage() {
  const navigate = useNavigate();
  const { session } = useAuth();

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
              onClick={() => navigate(session ? '/dashboard' : '/login')}
            >
              {session ? 'لوحة الطالب' : 'تسجيل الدخول'}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-8 sm:px-6 sm:py-12">
        <section className="mx-auto max-w-3xl space-y-4 text-center">
          <Badge variant="primary" size="md" icon={<Sparkles className="h-3.5 w-3.5" />}>
            باقات شفافة وعادلة — منصة الصفوة التعليمية
          </Badge>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            اختر الباقة المناسبة لرحلتك في القدرات (GAT) وستيب (STEP)
          </h1>
          <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
            ابدأ مجاناً بالاختبار التشخيصي، ورقِّ حسابك فقط عندما تلمس الفارق في سرعتك ودقتك.
          </p>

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

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
          {PRICING_TIERS.map((tier) => (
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
                    شامل ضريبة القيمة المضافة 15% • مدة ثابتة بدون تجديد تلقائي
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

              <div className="mt-6 space-y-2 border-t border-slate-100 pt-3">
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
                          التفعيل يتم عبر كود التفعيل أو التواصل المباشر دون خصم إلكتروني تلقائي
                        </p>
                      );
                    })()}
                  </div>
                )}

                {tier.id === 'until-exam' ? (
                  <p className="text-center text-[11px] leading-relaxed text-slate-500">
                    المدة المحددة للباقة هي 90 يوماً ثابتة من التفعيل بدون تجديد تلقائي أو تمديد تلقائي بعد انتهاء الـ 90 يوماً.
                  </p>
                ) : null}

                {tier.id === 'full-season' ? (
                  <p className="text-center text-[11px] leading-relaxed text-slate-500">
                    مدة الخطة أو الباقة مستقلة عن شروط الأهلية (21 يوماً، 300 سؤال مؤهل ≥ 3 ثوانٍ/سؤال، محاكيان CBT، ومراجعة ≥ 70% من أخطاء SRS؛ وتحسن ملموس = +5 نقاط على مقياس 100 بدليل نتيجة رسمية (مثلاً من 68 إلى 73 على الأقل) مقارنةً بخط الأساس المقبول). وإذا كان موعد اختبارك أبعد من مدة الخطة فتُحتسب الأهلية ضمن فترة الاشتراك الفعّالة وفق{' '}
                    <Link to="/guarantee" className="font-bold text-[var(--brand-primary,#059669)] underline">
                      شروط الضمان والاسترداد
                    </Link>
                  </p>
                ) : null}
              </div>
            </Card>
          ))}
        </section>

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