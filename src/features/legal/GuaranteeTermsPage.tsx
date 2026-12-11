import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Award, CheckCircle2, Gauge, Info, ShieldCheck } from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import { GuaranteeTrackerCard } from '../../components/GuaranteeTrackerCard';
import { OFFICIAL_SUPPORT_EMAIL } from '../../config/brand';
import { useAuth } from '../auth';

export function GuaranteeTermsPage() {
  const navigate = useNavigate();
  const { session } = useAuth();

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-[#F8FAFC] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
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
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <div className="space-y-2.5 text-start">
          <Badge variant="warning" size="md" icon={<Award className="h-3.5 w-3.5" />}>
            شفافية كاملة — شروط مكتوبة وواضحة
          </Badge>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            شروط الضمان الذهبي والاسترداد
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            نؤمن في «منصة الصفوة التعليمية» بالصدق الأكاديمي الكامل مع طلابنا؛ لذلك نضع
            توضيحاً صريحاً حول طبيعة المؤشرات التدريبية وشروط ضمان الاسترداد.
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
                تعرض المنصة <strong>«نطاقاً متوقعاً للدرجة»</strong> (تقديراً تدريبياً مبنياً على
                دقتك وسرعتك داخل جلسات التدريب والمحاكاة)، <strong>ولا تعد بدرجة رسمية ثابتة</strong>{' '}
                في اختبارات هيئة تقويم التعليم والتدريب، إذ تعتمد الدرجة الرسمية على أداء الطالب يوم
                الاختبار الفعلي.
              </p>
            </div>
          </div>
        </Card>

        <Card padding="md" className="space-y-3 text-start">
          <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
            <h2>شروط استحقاق ضمان التحسن والاسترداد (باقة موسم كامل + ضمان)</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            لضمان العدالة والجدية، يسري ضمان استرداد كامل قيمة الاشتراك في باقة{' '}
            <strong>«موسم كامل + ضمان (149 ر.س)»</strong> إذا لم يحقق الطالب تحسناً ملموساً في
            نتيجته الفعلية بعد الالتزام بالشروط المكتوبة التالية:
          </p>
          <ul className="space-y-2.5 text-sm leading-relaxed text-slate-700">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>إكمال الاختبار التشخيصي الأولي بالكامل داخل المنصة قبل بدء الخطة.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                الالتزام الفعلي بالتدريب لمدة لا تقل عن <strong>21 يوماً</strong> خلال فترة الاشتراك
                وحل ما لا يقل عن <strong>300 سؤال تدريبي</strong> في الاختبار المستهدف (GAT أو STEP).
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
                إرفاق ما يثبت عدم تحسن الدرجة مقارنة بالمحاولة السابقة (أو مقارنة بنتيجة التشخيص).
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
