import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Mail, Lock, AlertCircle, CheckCircle2 } from 'lucide-react';
import { authService } from '../../services';
import { Button } from '../../components/ui';
import { AuthLayout } from './AuthLayout';
import { mapAuthErrorToArabic } from './authErrors';

export function RegisterPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setNeedsEmailConfirm(false);

    if (!email.trim()) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    if (password.length < 6) {
      setErrorMessage('يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('كلمتا المرور غير متطابقتين.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authService.signUp({
        email: email.trim(),
        password,
        fullName: '',
      });

      if (result.session) {
        navigate('/onboarding', { replace: true });
      } else {
        setNeedsEmailConfirm(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(mapAuthErrorToArabic(msg));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="إنشاء حساب جديد"
      subtitle="انضم إلى منصة الصفوة التعليمية وابدأ بالاختبار التشخيصي المجاني لـ GAT و STEP دون الحاجة لبطاقة دفع"
      footer={
        <p>
          لديك حساب بالفعل؟{' '}
          <Link to="/login" className="font-bold text-teal-700 hover:text-teal-800 hover:underline">
            تسجيل الدخول
          </Link>
        </p>
      }
    >
      {needsEmailConfirm ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-bold text-slate-900">تم إنشاء حسابك بنجاح</h2>
            <p className="text-sm leading-relaxed text-slate-600">
              أرسلنا رابط تفعيل إلى بريدك الإلكتروني{' '}
              <span dir="ltr" className="font-semibold text-slate-800">
                {email}
              </span>
              . بعد التأكيد يمكنك تسجيل الدخول وإكمال ملفك الشخصي.
            </p>
          </div>
          <Button variant="primary" fullWidth onClick={() => navigate('/login')}>
            الانتقال لتسجيل الدخول
          </Button>
        </div>
      ) : (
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
            <label htmlFor="register-email" className="block text-sm font-semibold text-slate-800">
              البريد الإلكتروني
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="register-email"
                type="email"
                dir="ltr"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="register-password" className="block text-sm font-semibold text-slate-800">
              كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="register-password"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6 أحرف على الأقل"
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="register-confirm-password"
              className="block text-sm font-semibold text-slate-800"
            >
              تأكيد كلمة المرور
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="register-confirm-password"
                type="password"
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              fullWidth
              isLoading={isSubmitting}
              startIcon={<UserPlus className="h-4 w-4" />}
            >
              إنشاء الحساب والمتابعة
            </Button>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
