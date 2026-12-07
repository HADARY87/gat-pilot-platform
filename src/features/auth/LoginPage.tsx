import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Mail, Lock, AlertCircle } from 'lucide-react';
import { authService } from '../../services';
import { Button } from '../../components/ui';
import { AuthLayout } from './AuthLayout';
import { mapAuthErrorToArabic } from './authErrors';

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authService.signInWithPassword({
        email: email.trim(),
        password,
      });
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
      title="تسجيل الدخول"
      subtitle="أهلاً بعودتك إلى منصة الصفوة التعليمية — تابع خطتك اليومية ومصفوفة سرعتك ودقتك"
      footer={
        <p>
          ليس لديك حساب بعد؟{' '}
          <Link
            to="/register"
            className="font-bold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:underline"
          >
            أنشئ حساباً مجانياً
          </Link>
        </p>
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
          <label htmlFor="login-email" className="block text-sm font-semibold text-slate-800">
            البريد الإلكتروني
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="login-email"
              type="email"
              dir="ltr"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.com"
              className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800">
            كلمة المرور
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="login-password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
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
            startIcon={<LogIn className="h-4 w-4" />}
          >
            دخول إلى المنصة
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
}
