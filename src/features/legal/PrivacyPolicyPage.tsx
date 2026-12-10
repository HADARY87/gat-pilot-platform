import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Gauge, Lock, ShieldCheck, UserCheck, BellOff, Trash2 } from 'lucide-react';
import { Badge, Button, Card, ComplianceFooter } from '../../components/ui';
import { OFFICIAL_SUPPORT_EMAIL } from '../../config/brand';
import { useAuth } from '../auth';

export function PrivacyPolicyPage() {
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
          <Badge variant="primary" size="md" icon={<ShieldCheck className="h-3.5 w-3.5" />}>
            متوافقة مع نظام حماية البيانات الشخصية السعودي (PDPL)
          </Badge>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            سياسة الخصوصية وحماية البيانات
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            تلتزم «منصة الصفوة التعليمية» بحماية خصوصية الطلاب وأولياء الأمور ومعالجة البيانات
            بالحد الأدنى اللازم فقط لتقديم تجربة تدريبية تعليمية آمنة وشفافة.
          </p>
        </div>

        <div className="space-y-4">
          <Card padding="md" className="space-y-2 text-start">
            <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <UserCheck className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <h2>1. حماية بيانات الطلاب القاصرين والحد الأدنى للبيانات</h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              نجمع فقط البيانات الضرورية لعمل الحساب (البريد الإلكتروني، الاسم الأول/المعرّف، سجل
              التدريب والأخطاء) دون كشف أي معلومات حساسة لطرف خارجي.
            </p>
          </Card>

          <Card padding="md" className="space-y-2 text-start">
            <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Lock className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <h2>2. عدم بيع أو مشاركة البيانات مع أي طرف ثالث</h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              لا تقوم منصة الصفوة التعليمية ببيع أو تأجير أو مشاركة بيانات الطلاب مع
              أي جهة إعلانية أو تسويقية أو طرف ثالث. تُحفظ البيانات ضمن بيئة مشفّرة ومحميّة بسياسات
              عزل صارمة على مستوى الصفوف (Row Level Security).
            </p>
          </Card>

          <Card padding="md" className="space-y-2 text-start">
            <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <BellOff className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <h2>3. التحكم الكامل في التذكير اليومي ورابط المتابعة العام</h2>
            </div>
            <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-slate-600">
              <li>
                التذكير اليومي للطالب (وفق التوقيت المفضّل للطالب، افتراضياً{' '}
                <span dir="ltr" className="font-en font-semibold">
                  19:00
                </span>{' '}
                بتوقيت السعودية){' '}
                <strong>اختياري بالكامل</strong> ولا يُفعّل إلا بعد موافقة صريحة (PDPL)، ويمكن
                إيقافه في أي لحظة من لوحة الطالب.
              </li>
              <li>
                <strong>رابط المتابعة العام:</strong> يقتصر عرض البيانات عبر أي رابط متابعة
                مفعّل على المؤشرات التدريبية العامة (التقدّم، المحاولات، ومهارات الأولوية) دون
                كشف بيانات اتصال أو هوية حساسة، ويكون مقيداً بمدة صلاحية محددة ويمكن تعطيله أو
                إلغاؤه فوراً من الحساب؛ وتخضع أي مشاركة إضافية تخص الطلبة القاصرين لمراجعة مختصة
                وإجراءات موافقة مناسبة وفق نظام حماية البيانات الشخصية السعودي (PDPL).
              </li>
            </ul>
          </Card>

          <Card padding="md" className="space-y-2 text-start">
            <div className="flex items-center gap-2 text-base font-extrabold text-slate-900">
              <Trash2 className="h-5 w-5 text-emerald-600" aria-hidden="true" />
              <h2>4. حقوق الوصول والتصحيح وحذف البيانات</h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">
              يحق للطالب في أي وقت طلب الاطلاع على بياناته المسجّلة أو تصحيحها أو طلب
              حذف الحساب والبيانات المرتبطة به نهائياً وفق أحكام نظام حماية البيانات الشخصية السعودي
              (PDPL) عبر التواصل على البريد الرسمي للدعم وحماية البيانات:{' '}
              <a
                href={`mailto:${OFFICIAL_SUPPORT_EMAIL}?subject=${encodeURIComponent('طلب خصوصية / حذف بيانات — منصة الصفوة التعليمية')}`}
                dir="ltr"
                className="font-mono font-bold text-emerald-700 underline"
              >
                {OFFICIAL_SUPPORT_EMAIL}
              </a>
              .
            </p>
          </Card>
        </div>
      </main>

      <ComplianceFooter />
    </div>
  );
}
