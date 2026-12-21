import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Mail, Lock, AlertCircle, CheckCircle2, RefreshCw, MailCheck, Compass, Award, Eye, EyeOff } from 'lucide-react';
import { authService } from '../../services';
import { readGuestDiagnosticResult } from '../../services/diagnostic.service';
import { Button } from '../../components/ui';
import { AuthLayout } from './AuthLayout';
import { mapAuthErrorToArabic } from './authErrors';
import { isTurnstileEnabled, TurnstileWidget } from './TurnstileWidget';

const RESEND_COOLDOWN_SEC = 60;

export function RegisterPage() {
  const [firstName, setFirstName] = useState<string>('');
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [turnstileUnavailable, setTurnstileUnavailable] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [guestDiagnostic] = useState(() => readGuestDiagnosticResult());

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldownSec]);

  async function handleResendConfirmation() {
    if (isResending || resendCooldownSec > 0 || !email.trim()) return;
    setIsResending(true);
    setResendFeedback(null);
    try {
      await authService.resendConfirmationEmail(email.trim());
      setResendCooldownSec(RESEND_COOLDOWN_SEC);
      setResendFeedback({
        type: 'success',
        text: 'تم إعادة إرسال رابط التأكيد بنجاح — تفقد بريدك الوارد ومجلد الرسائل غير المرغوب فيها (Spam).',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setResendFeedback({
        type: 'error',
        text: mapAuthErrorToArabic(msg),
      });
    } finally {
      setIsResending(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setNeedsEmailConfirm(false);
    setResendFeedback(null);

    if (!email.trim()) {
      setErrorMessage('يرجى إدخال بريد إلكتروني صحيح.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('كلمتا المرور غير متطابقتين.');
      return;
    }

    if (isTurnstileEnabled && !turnstileUnavailable && !captchaToken) {
      setErrorMessage('يرجى إكمال التحقق الأمني قبل إنشاء الحساب.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await authService.signUp({
        email: email.trim(),
        password,
        fullName: '',
        captchaToken: turnstileUnavailable ? undefined : (captchaToken ?? undefined),
      });

      if (result.session) {
        navigate('/onboarding', { replace: true });
      } else {
        setNeedsEmailConfirm(true);
        setResendCooldownSec(RESEND_COOLDOWN_SEC);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setErrorMessage(mapAuthErrorToArabic(msg));
    } finally {
      setIsSubmitting(false);
      if (isTurnstileEnabled) {
        setCaptchaToken(null);
        setTurnstileResetKey((k) => k + 1);
      }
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
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <MailCheck className="h-7 w-7" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">
              خطوة أخيرة: افتح بريدك الإلكتروني لتأكيد حسابك
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              أرسلنا رابط التفعيل إلى بريدك الإلكتروني:
            </p>
            <p
              dir="ltr"
              className="mx-auto inline-block rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-mono text-sm font-bold text-slate-900"
            >
              {email.trim()}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-3 text-start text-xs leading-relaxed text-amber-950">
            <p className="font-bold">لم تجد الرسالة في البريد الوارد؟</p>
            <p className="mt-1">
              يرجى مراجعة مجلد <strong>الرسائل غير المرغوب فيها (Spam / Junk)</strong> أو تبويب
              الترويجيات، ثم الضغط على رابط التأكيد لتفعيل حسابك مباشرة.
            </p>
          </div>

          {resendFeedback ? (
            <div
              role="status"
              className={[
                'flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-start text-xs font-semibold',
                resendFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800',
              ].join(' ')}
            >
              {resendFeedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              )}
              <span>{resendFeedback.text}</span>
            </div>
          ) : null}

          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              fullWidth
              isLoading={isResending}
              disabled={resendCooldownSec > 0}
              startIcon={<RefreshCw className="h-4 w-4" />}
              onClick={() => void handleResendConfirmation()}
            >
              {resendCooldownSec > 0
                ? `إعادة إرسال رابط التأكيد (${resendCooldownSec} ث)`
                : 'إعادة إرسال رابط التأكيد'}
            </Button>

            <Button variant="primary" fullWidth onClick={() => navigate('/login')}>
              الانتقال لتسجيل الدخول
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5 text-right">الاسم الأول (إلزامي)</label>
            <input
              type="text"
              required
              minLength={2}
              placeholder="أدخل اسمك الأول"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-right focus:border-emerald-600 focus:outline-none"
            />
          </div>
          {guestDiagnostic ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/90 ps-3.5 pe-3.5 py-3 text-start text-xs font-medium text-emerald-950">
              <Award className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>
                نتيجتك التشخيصية محفوظة مؤقتاً (نطاق{' '}
                <strong className="font-en">
                  {guestDiagnostic.scoreRangeMin}–{guestDiagnostic.scoreRangeMax}
                </strong>{' '}
                في {guestDiagnostic.examTitleAr}) — أكمل إنشاء حسابك المجاني لحفظها وتفعيل خطتك
                اليومية.
              </span>
            </div>
          ) : null}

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
                type={showPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8 أحرف على الأقل"
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                aria-pressed={showPassword}
                title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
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
                type={showConfirmPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                aria-label={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                aria-pressed={showConfirmPassword}
                title={showConfirmPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                {showConfirmPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <TurnstileWidget onToken={setCaptchaToken} resetKey={turnstileResetKey} onUnavailable={setTurnstileUnavailable} />

          <div className="space-y-2.5 pt-2">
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

            {!guestDiagnostic ? (
              <Link
                to="/diagnostic"
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 text-xs font-extrabold text-emerald-900 transition-colors hover:bg-emerald-100 sm:text-sm"
              >
                <Compass className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>اعرف تقديرك التدريبي مجاناً (بدون تسجيل)</span>
              </Link>
            ) : null}
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
