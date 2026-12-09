import { useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Calendar, CheckCircle2, AlertCircle, LogOut, ShieldCheck } from 'lucide-react';
import { authService } from '../../services';
import { saveGuardianConsent } from '../../lib/privacy';
import { Button } from '../../components/ui';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthContext';
import { mapAuthErrorToArabic } from './authErrors';

function getDefaultTargetExamDate(): string {
  const date = new Date();
  date.setDate(date.getDate() + 60); // PRD 3.1: defaults to +60 days
  return date.toISOString().split('T')[0];
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth();

  const defaultExamDate = useMemo(() => getDefaultTargetExamDate(), []);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [targetExamDate, setTargetExamDate] = useState(
    profile?.target_exam_date ?? defaultExamDate
  );
  const [guardianConsented, setGuardianConsented] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const cleanedName = fullName.trim();
    if (cleanedName.length < 2) {
      setErrorMessage('يرجى إدخال اسمك أو اسمك الأول (حرفين على الأقل).');
      return;
    }

    if (!guardianConsented) {
      setErrorMessage('يرجى تأكيد الموافقة على سياسة الخصوصية وموافقة ولي الأمر للقاصرين.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.updateProfile(
        {
          full_name: cleanedName,
          target_exam_date: targetExamDate || defaultExamDate,
        },
        user?.id
      );

      saveGuardianConsent(
        {
          isMinor: true,
          guardianConsented: true,
          consentedAt: new Date().toISOString(),
        },
        user?.id
      );

      await refreshProfile();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(mapAuthErrorToArabic(msg));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="إعداد ملفك الشخصي"
      subtitle="خطوة سريعة واحدة لنخصّص لك خطتك التدريبية اليومية حسب موعد اختبارك"
      footer={
        <button
          type="button"
          onClick={() => void signOut()}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>تسجيل الخروج واستخدام حساب آخر</span>
        </button>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 ps-3.5 pe-3.5 py-3 text-xs font-medium text-rose-800 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label htmlFor="onboarding-name" className="block text-sm font-semibold text-slate-800">
            الاسم الكامل <span className="text-rose-600">*</span>
          </label>
          <div className="relative">
            <User
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="onboarding-name"
              type="text"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="مثال: عبدالله محمد العتيبي"
              className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="onboarding-date" className="block text-sm font-semibold text-slate-800">
            موعد الاختبار المستهدف <span className="text-xs font-normal text-slate-500">(اختياري)</span>
          </label>
          <div className="relative">
            <Calendar
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="onboarding-date"
              type="date"
              dir="ltr"
              value={targetExamDate}
              onChange={(e) => setTargetExamDate(e.target.value)}
              className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>
          <p className="text-xs text-slate-500">
            تم ضبطه افتراضياً بعد 60 يوماً ويمكنك تعديله في أي وقت.
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-start">
          <label className="flex items-start gap-2.5 text-xs leading-relaxed text-slate-700">
            <input
              type="checkbox"
              checked={guardianConsented}
              onChange={(e) => setGuardianConsented(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 accent-teal-700"
            />
            <span className="inline-flex flex-col gap-0.5">
              <span className="font-bold text-slate-900 inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                الخصوصية وحماية القاصرين (PDPL)
              </span>
              <span>
                أقرّ بموافقة ولي الأمر إذا كان عمري أقل من 18 عاماً، مع العلم أنه لن يُعرض سوى
                الاسم الأول فقط في البطاقات المشتركة.
              </span>
            </span>
          </label>
        </div>

        <div className="pt-2">
          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            isLoading={isSubmitting}
            startIcon={<CheckCircle2 className="h-4 w-4" />}
          >
            حفظ البيانات والدخول للوحة الطالب
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
