import { Link, Navigate } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  Compass,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { ComplianceFooter } from '../../components/ui/ComplianceFooter';
import { useAuth } from '../auth';

const PLANS_PREVIEW = [
  {
    id: 'free',
    nameAr: 'مجاني',
    priceAr: '0',
    periodAr: 'بدون بطاقة',
    highlightAr: 'تشخيص مجاني بدون حساب لتحديد أضعف 3 مهارات وتقدير تدريبي أولي',
    badgeAr: 'تشخيص مجاني',
  },
  {
    id: 'monthly-focus',
    nameAr: 'شهر تركيز',
    priceAr: '49',
    periodAr: 'ر.س / 30 يوما',
    highlightAr: 'خطة يومية، محاكي CBT، رادار سرعة ودقة، ودفتر أخطاء SRS',
    badgeAr: 'دفع لمرة واحدة',
  },
  {
    id: 'until-exam',
    nameAr: 'خطة 90 يوماً',
    priceAr: '99',
    periodAr: 'ر.س / 90 يوماً',
    highlightAr: 'وصول كامل لمدة 90 يوماً ثابتة من التفعيل مع خطة يومية واختبارات ستيب الموزونة',
    badgeAr: 'الأكثر طلبا',
  },
  {
    id: 'full-season',
    nameAr: 'موسم كامل + ضمان',
    priceAr: '149',
    periodAr: 'ر.س / سنة كاملة',
    highlightAr: '365 يوما مع ضمان التحسن المشروط بشروط واضحة ومعلنة',
    badgeAr: 'ضمان مشروط',
  },
];

export function LandingPage() {
  const { session, isLoading } = useAuth();

  if (!isLoading && session) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div dir="rtl" className="min-h-dvh overflow-x-hidden bg-[#F8FAFC] text-[#090D16]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:right-3 focus:z-50 focus:rounded-xl focus:bg-[var(--brand-primary)] focus:px-4 focus:py-2.5 focus:text-xs focus:font-extrabold focus:text-white focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-white"
      >
        تخطّ إلى المحتوى الرئيسي
      </a>
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-primary)] text-white shadow-xs">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="block text-sm font-extrabold text-[#090D16] sm:text-base">
                منصة الصفوة التعليمية
              </span>
              <span className="block text-[11px] font-medium text-slate-500">
                القدرات العامة (GAT) واختبار ستيب (STEP)
              </span>
            </div>
          </div>

          <nav aria-label="روابط الصفحة الرئيسية" className="flex max-w-full flex-wrap items-center gap-1.5 sm:gap-3">
            <Link
              to="/diagnostic"
              className="inline-flex min-h-[38px] items-center rounded-xl bg-[var(--brand-primary)] px-2.5 text-xs font-extrabold text-white hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2 sm:px-3"
            >
              تشخيص مجاني
            </Link>
            <a
              href="#pricing-preview"
              className="rounded-xl px-2.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              الأسعار
            </a>
            <Link
              to="/login"
              className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-extrabold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2 sm:px-3"
            >
              تسجيل الدخول
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl space-y-14 px-4 py-10 sm:py-14">
        {/* Hero Section */}
        <section className="grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 text-start lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info" size="sm">
                بدون تسجيل دخول للبدء — تشخيص فوري مجاني
              </Badge>
              <Badge variant="neutral" size="sm">
                دفع لمرة واحدة بدون تجديد تلقائي
              </Badge>
            </div>

            <h1 className="text-3xl font-extrabold leading-tight text-[#090D16] sm:text-4xl lg:text-[2.65rem]">
              ارفع سرعتك ودقتك في القدرات وستيب بخطة يومية ذكية واضحة
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
              ابدأ باختبار تشخيصي مجاني دون إنشاء حساب لتحديد أضعف مهاراتك وتقديرك التدريبي
              الأولي، ثم انتقل إلى التأسيس والمثال المحلول، والتدريب المتدرج، ومحاكيات الاختبار،
              ودفتر الأخطاء بالمراجعة المتباعدة (SRS).
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/diagnostic"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 py-3 text-sm font-extrabold text-white shadow-sm transition-all hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2"
              >
                <span>ابدأ التشخيص المجاني الآن</span>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </Link>
              <a
                href="#pricing-preview"
                className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-extrabold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2"
              >
                استعرض الباقات والأسعار
              </a>
              <Link
                to="/pricing"
                className="text-xs font-extrabold text-slate-700 underline-offset-4 hover:underline"
              >
                صفحة الأسعار التفصيلية
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-semibold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                تشخيص مجاني فوري بدون حساب
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                مسارات منظمة للقدرات (GAT) وستيب (STEP)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                أسعار معلنة وواضحة قبل الاشتراك
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card padding="lg" className="space-y-4 border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2 text-sm font-extrabold text-[#090D16]">
                  <Sparkles className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  <span>كيف تعمل رحلتك اليومية؟</span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  خطة تدريجية
                </span>
              </div>

              <ol className="space-y-3.5 text-start">
                <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-xs font-extrabold text-white">
                    1
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#090D16] sm:text-sm">
                      تشخيص فوري بلا تسجيل
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      حدّد نقاط القوة وأضعف المهارات في القدرات أو ستيب دون الحاجة لحساب مسبق.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-xs font-extrabold text-white">
                    2
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#090D16] sm:text-sm">
                      مثال محلول + تدريب تطبيقي
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      افهم الفكرة والحل أولا ثم طبّق على أسئلة متدرجة مع توضيح أسباب الخطأ.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-primary)] text-xs font-extrabold text-white">
                    3
                  </span>
                  <div>
                    <p className="text-xs font-extrabold text-[#090D16] sm:text-sm">
                      رادار السرعة والدقة + مراجعة SRS
                    </p>
                    <p className="text-xs leading-relaxed text-slate-600">
                      عالج التسرّع أو البطء وأعد مراجعة الأخطاء في مواعيدها الذكية.
                    </p>
                  </div>
                </li>
              </ol>

              <div className="pt-1">
                <Link
                  to="/diagnostic"
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-900 transition-colors hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2"
                >
                  ابدأ التشخيص المجاني الآن
                </Link>
              </div>
            </Card>
          </div>
        </section>

        {/* Value Pillars */}
        <section aria-labelledby="pillars-heading" className="space-y-6">
          <div className="space-y-1 text-start">
            <h2 id="pillars-heading" className="text-xl font-extrabold text-[#090D16] sm:text-2xl">
              أدوات مبنية لرفع الأداء الفعلي لا للحفظ العشوائي
            </h2>
            <p className="text-xs text-slate-600 sm:text-sm">
              كل عنصر في المنصة يربط بين الفهم، والزمن المستغرق، والدقة، واسترجاع الأخطاء.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card padding="md" className="space-y-2 text-start">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                <BookOpen className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-extrabold text-[#090D16]">
                شروحات ومهارات منظمة لـ GAT وSTEP
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                تغطية شاملة لمحاور القدرات الكمية واللفظية وأقسام ستيب مع أمثلة محلولة واضحة.
              </p>
            </Card>

            <Card padding="md" className="space-y-2 text-start">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Target className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-extrabold text-[#090D16]">
                رادار السرعة والدقة ودفتر SRS
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                تشخيص فجوات التسرّع أو إطالة التفكير، مع جدولة ذكية لمراجعة الأخطاء قبل نسيانها.
              </p>
            </Card>

            <Card padding="md" className="space-y-2 text-start sm:col-span-2 lg:col-span-1">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="text-sm font-extrabold text-[#090D16]">
                شفافية كاملة وضمان تحسن مشروط
              </h3>
              <p className="text-xs leading-relaxed text-slate-600">
                أسعار معلنة شاملة الضريبة بدفع لمرة واحدة، وشروط ضمان واضحة ومعلنة قبل الاشتراك.
              </p>
            </Card>
          </div>
        </section>

        {/* Pricing Summary */}
        <section id="pricing-preview" aria-labelledby="pricing-preview-heading" className="space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1 text-start">
              <h2
                id="pricing-preview-heading"
                className="text-xl font-extrabold text-[#090D16] sm:text-2xl"
              >
                باقات واضحة تبدأ مجانا
              </h2>
              <p className="text-xs text-slate-600 sm:text-sm">
                دفع لمرة واحدة بدون تجديد تلقائي — جميع الأسعار شاملة ضريبة القيمة المضافة.
              </p>
            </div>
            <Link
              to="/guarantee"
              className="inline-flex items-center gap-1.5 text-xs font-extrabold text-emerald-700 hover:underline"
            >
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>تفاصيل شروط الضمان والاسترداد</span>
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PLANS_PREVIEW.map((plan) => (
              <Card
                key={plan.id}
                padding="md"
                className="flex flex-col justify-between gap-4 border-slate-200 bg-white text-start"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#090D16]">{plan.nameAr}</span>
                    <Badge variant="neutral" size="sm">
                      {plan.badgeAr}
                    </Badge>
                  </div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-en text-2xl font-extrabold text-[#090D16] tabular-nums">
                      {plan.priceAr}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">{plan.periodAr}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">{plan.highlightAr}</p>
                </div>

                <Link
                  to={plan.id === 'free' ? '/diagnostic' : '/pricing'}
                  className={[
                    'inline-flex min-h-[40px] w-full items-center justify-center rounded-xl px-4 py-2 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)] focus-visible:ring-offset-2',
                    plan.id === 'free' || plan.id === 'full-season'
                      ? 'bg-[var(--brand-primary)] text-white hover:opacity-95'
                      : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50',
                  ].join(' ')}
                >
                  {plan.id === 'free' ? 'ابدأ التشخيص المجاني' : 'عرض تفاصيل الباقة'}
                </Link>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <ComplianceFooter />
    </div>
  );
}