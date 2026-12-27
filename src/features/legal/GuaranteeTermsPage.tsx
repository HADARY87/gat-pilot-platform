import { Link, useLocation, useNavigate } from 'react-router-dom';
import { getDeepLinkParent, goBackOneStep } from '../../lib/backNavigation';
import { useEffect } from 'react';
import { applyPageSeo } from '../../lib/pageSeo';
import { ArrowRight, Award, CheckCircle2, Clock, Gauge, Info, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import { GuaranteeTrackerCard } from '../../components/GuaranteeTrackerCard';
import { OFFICIAL_SUPPORT_EMAIL } from '../../config/brand';
import { useAuth } from '../auth';

export function GuaranteeTermsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session } = useAuth();

  useEffect(() => { applyPageSeo({ title: 'شروط ضمان التحسن | منصة الصفوة التعليمية', description: 'تعرف على شروط وأهلية ضمان التحسن وآلية المتابعة والاسترداد في منصة الصفوة التعليمية.', path: '/guarantee' }); }, []);
  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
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
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-2.5 text-start">
          <Badge variant="warning" size="md" icon={<Award className="h-3.5 w-3.5" />}>
            شفافية كاملة — شروط مكتوبة وموحّدة قبل الشراء
          </Badge>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            شروط ضمان التحسن (باقة موسم كامل + ضمان — 149 ر.س)
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            نؤمن في «منصة الصفوة التعليمية» بالصدق الأكاديمي الكامل؛ لذلك نضع شروطاً موحّدة
            وواضحة حول قاعدة الـ 3 ثوانٍ، وتعريف «تحسن ملموس»، وفصل مدة الخطة عن شروط
            الأهلية قبل إتمام الاشتراك.
          </p>
        </div>

        {session ? <GuaranteeTrackerCard /> : null}

        {/* Mandatory Academic Honesty Clarification */}
        <Card padding="md" className="border-amber-200 bg-amber-50/70 text-start">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-base font-extrabold text-amber-950">
                تنويه مهم حول التقدير التدريبي
              </h2>
              <p className="text-sm leading-relaxed text-amber-900">
                تعرض المنصة <strong>«تقديراً تدريبياً»</strong> مبنياً على دقتك وزمن إجابتك
                داخل جلسات التدريب والمحاكاة، <strong>ولا يُعدّ درجة رسمية ثابتة</strong> في
                اختبارات هيئة تقويم التعليم والتدريب، إذ تعتمد الدرجة الرسمية على أداء الطالب يوم
                الاختبار الفعلي.
              </p>
            </div>
          </div>
        </Card>

        {/* Plan Duration vs Guarantee Eligibility */}
        <Card padding="md" className="border-sky-200 bg-sky-50/60 text-start">
          <div className="flex items-start gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-base font-extrabold text-sky-950">
                مدة الخطة أو الباقة مستقلة عن شروط أهلية الضمان
              </h2>
              <p className="text-sm leading-relaxed text-sky-900">
                تختلف <strong>مدة الوصول للخطة أو الباقة</strong> (مثل «خطة 90 يوماً» (99 ر.س) ذات
                الـ 90 يوماً أو باقة «موسم كامل + ضمان (149 ر.س)» ذات الـ 365 يوماً) عن{' '}
                <strong>شروط أهلية الضمان</strong> (21 يوماً تدريبياً فعلياً، 300 سؤال مؤهل بـ
                3 ثوانٍ على الأقل لكل سؤال، محاكيين كاملين CBT، ومراجعة ما لا يقل عن 70% من
                أخطاء SRS المستحقة). إذا كان موعد اختبارك أبعد من مدة خطة أو باقة معينة، فتُحتسب
                أهلية الضمان ضمن فترة الاشتراك الفعّالة لباقة الضمان (149 ر.س) ولا تمتد تلقائياً
                بعد انتهاء صلاحية الاشتراك ما لم يُجدَّد أو يُشترَك في باقة سارية.
              </p>
            </div>
          </div>
        </Card>

        {/* Definition of Tangible Improvement */}
        <Card padding="md" className="space-y-2.5 text-start">
          <h2 className="text-base font-extrabold text-slate-900">
            تعريف «تحسن ملموس»: العتبة، الدليل، وخط الأساس المقبول
          </h2>
          <p className="text-sm leading-relaxed text-slate-600">
            يُقصد بـ <strong>«تحسن ملموس»</strong> ارتفاع النتيجة الرسمية المعتمدة في الاختبار
            المستهدف (GAT أو STEP) بمقدار لا يقل عن <strong>5 نقاط على مقياس 100</strong> مقارنةً
            بـ <strong>خط الأساس المقبول</strong>، وضمن الشروط التالية:
          </p>
          <ul className="space-y-2 text-sm leading-relaxed text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                <strong>خط الأساس المقبول:</strong> آخر نتيجة رسمية سابقة موثقة للاختبار نفسه، أو
                في حال عدم وجود اختبار رسمي سابق فتُعتمد نتيجة الاختبار التشخيصي الأولي الشامل (24 سؤالاً)
                المكتمل داخل حسابك في المنصة (أو المرتبط بحسابك) قبل بدء الخطة كخط أساس مرجعي.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                <strong>صيغة الاحتساب:</strong> يُقاس التحسن بطرح خط الأساس من الدرجة الرسمية
                اللاحقة على مقياس الـ 100 درجة في اختبارات{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  GAT
                </span>{' '}
                و{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  STEP
                </span>{' '}
                (أي أن فرق <strong>+5 نقاط على مقياس 100</strong> يُحسب بطرح خط الأساس من الدرجة اللاحقة مباشرةً، وليس كنسبة نمو؛ فمثلاً 68 تحتاج إلى 73 على الأقل).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                <strong>الدليل المطلوب:</strong> إرفاق مستند أو صورة رسمية واضحة لنتيجة الاختبار
                الرسمي (تُظهر الاختبار والتاريخ والدرجة) عند رفع المطالبة خلال 14 يوماً من صدور
                النتيجة.
              </span>
            </li>
          </ul>
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 text-xs leading-relaxed text-slate-800 sm:text-sm">
            <p className="font-extrabold text-emerald-950">مثال محسوب للتوضيح:</p>
            <ul className="mt-1.5 list-disc space-y-1 ps-5 text-slate-700">
              <li>
                <strong>الحالة 1 (اعتماد التقدير التشخيصي كخط أساس):</strong> طالب لم يختبر رسمياً من
                قبل، وحصل في الاختبار التشخيصي الأولي داخل المنصة على{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  68 / 100 (68%)
                </span>
                . عتبة التحسن المطلوبة هي{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  68 + 5 = 73 / 100 (73%)
                </span>{' '}
                فأكثر. إذا حصل في اختباره الرسمي على{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  74
                </span>{' '}
                فقد تحقق التحسن (+6 نقاط / +6%)؛ أما إذا حصل على{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  71
                </span>{' '}
                (+3 نقاط فقط) واستوفى بقية شروط الأهلية فيستحق الاسترداد.
              </li>
              <li>
                <strong>الحالة 2 (وجود درجة رسمية سابقة):</strong> طالب لديه درجة رسمية سابقة{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  72 / 100 (72%)
                </span>{' '}
                تُعتمد كخط أساس، فتكون عتبة التحسن{' '}
                <span dir="ltr" className="inline-block font-en font-bold">
                  72 + 5 = 77 / 100 (77%)
                </span>{' '}
                فأكثر في النتيجة الرسمية اللاحقة.
              </li>
            </ul>
          </div>
        </Card>

        <Card padding="md" className="space-y-3 text-start">
          <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <h2>شروط استحقاق ضمان التحسن والاسترداد (باقة موسم كامل + ضمان — 149 ر.س)</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            لضمان العدالة والجدية، يسري ضمان استرداد كامل قيمة الاشتراك في باقة{' '}
            <strong>«موسم كامل + ضمان (149 ر.س)»</strong> إذا استوفى الطالب جميع شروط الأهلية
            التالية ولم يحقق تحسناً ملموساً وفق التعريف أعلاه:
          </p>
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>إكمال الاختبار التشخيصي الأولي الشامل (24 سؤالاً) داخل حسابك في المنصة قبل بدء الخطة (لا يكفي التشخيص السريع 10 أو 20 سؤالاً وحده).</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                الالتزام الفعلي بالتدريب لمدة لا تقل عن <strong>21 يوماً</strong> خلال فترة الاشتراك
                وحل ما لا يقل عن <strong>300 سؤال تدريبي</strong> مؤهل في الاختبار المستهدف (GAT أو
                STEP).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                <strong>قاعدة الـ 3 ثوانٍ:</strong> تُحتسب المحاولة ضمن عداد الأسئلة المؤهلة
                للضمان فقط إذا استغرقت <strong>3 ثوانٍ على الأقل</strong>؛ وتُستبعد تلقائياً
                المحاولات الأسرع من 3 ثوانٍ لمنع التسرّع أو التحايل على العداد.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                إكمال <strong>محاكيين كاملين (CBT)</strong> على الأقل، ومراجعة ما لا يقل عن 70% من
                الأسئلة المستحقة في دفتر الأخطاء الذكي (SRS).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                تقديم طلب الاسترداد خلال <strong>14 يوماً</strong> من ظهور نتيجة الاختبار الرسمي مع
                إرفاق الدليل الرسمي لعدم تحقق «تحسن ملموس» مقارنةً بخط الأساس المقبول.
              </span>
            </li>
          </ul>
        </Card>

        <Card padding="md" className="space-y-2 text-start">
          <h2 className="text-base font-extrabold text-slate-900">سياسة الاسترداد العامة</h2>
          <p className="text-sm leading-relaxed text-slate-600">
            جميع الباقات تعمل بنظام <strong>الدفع لمرة واحدة بدون تجديد تلقائي</strong>، ولا يتم
            خصم أي مبالغ مستقبلية تلقائياً. لتقديم طلب استرداد مستوفي للشروط أو الاستفسار، يرجى
            مراسلتنا عبر البريد الرسمي:{' '}
            <a
              href={`mailto:${OFFICIAL_SUPPORT_EMAIL}?subject=${encodeURIComponent('طلب ضمان / استرداد — منصة الصفوة التعليمية')}`}
              dir="ltr"
              className="font-mono font-bold text-emerald-700 underline"
            >
              {OFFICIAL_SUPPORT_EMAIL}
            </a>{' '}
            ، وعند قبول الطلب يُعاد المبلغ إلى نفس وسيلة الدفع خلال 5 إلى 10 أيام عمل.
          </p>
          <div className="pt-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/pricing')}>
              استعراض الباقات والأسعار
            </Button>
          </div>
        </Card>
      </main>

      <ComplianceFooter />
    </div>
  );
}