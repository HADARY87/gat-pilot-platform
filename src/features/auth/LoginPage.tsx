import { applyPageSeo } from '../../lib/pageSeo';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogIn, Mail, Lock, AlertCircle, RefreshCw, CheckCircle2, Compass, Eye, EyeOff } from 'lucide-react';
import { authService } from '../../services';
import { hasRecoveryUrlParams } from '../../services/auth.service';
import { Button } from '../../components/ui';
import { useAuth } from './AuthContext';
import { AuthLayout } from './AuthLayout';
import { isEmailNotConfirmedError, mapAuthErrorToArabic } from './authErrors';
import { isTurnstileEnabled, TurnstileWidget } from './TurnstileWidget';

const RESEND_COOLDOWN_SEC = 60;

const ALLOWED_REDIRECT_PREFIXES = ['/pricing', '/dashboard', '/practice', '/mistakes', '/sprint', '/cbt', '/onboarding', '/guarantee', '/privacy'];

function resolveSafeRedirectTarget(rawState: unknown): string {
  if (!rawState || typeof rawState !== 'object') return '/dashboard';
  const candidate = (rawState as { redirectTo?: unknown }).redirectTo;
  if (typeof candidate !== 'string') return '/dashboard';
  const trimmed = candidate.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/dashboard';
  const cleanPath = trimmed.split('?')[0].split('#')[0];
  const isAllowed = ALLOWED_REDIRECT_PREFIXES.some(
    (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)
  );
  return isAllowed ? trimmed : '/dashboard';
}

export function LoginPage() {
  useEffect(() => { applyPageSeo({ title: 'تسجيل الدخول | منصة الصفوة التعليمية', description: 'سجّل الدخول إلى حسابك في منصة الصفوة التعليمية لمتابعة خطتك التدريبية ونتائجك.', path: '/login' }); }, []);
  const location = useLocation();
  const navigate = useNavigate();
  const {
    sessionConflictMessage,
    clearSessionConflictMessage,
    isPasswordRecovery,
    clearPasswordRecovery,
  } = useAuth();
  const isRecoveryMode =
    isPasswordRecovery ||
    (typeof window !== 'undefined' &&
      hasRecoveryUrlParams(window.location.search, window.location.hash));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const captchaTokenRef = useRef<string | null>(null);
  const submitInFlightRef = useRef(false);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const [turnstileUnavailable, setTurnstileUnavailable] = useState(false);

  const handleTurnstileToken = useCallback((token: string | null) => {
    const clean = typeof token === 'string' && token.trim() ? token.trim() : null;
    captchaTokenRef.current = clean;
    // A real token proves Turnstile works now, even if an earlier transient
    // error-callback flagged it unavailable. Without this, a valid token was
    // silently dropped and Supabase saw "no captcha_token found".
    if (clean) {
      setTurnstileUnavailable(false);
    }
  }, []);

  const handleTurnstileUnavailable = useCallback((unavailable: boolean) => {
    // Never discard a token we already hold because of a late unavailability signal.
    if (unavailable && captchaTokenRef.current) return;
    setTurnstileUnavailable(unavailable);
  }, []);
  const [kickedNotice, setKickedNotice] = useState<string | null>(
    () => sessionConflictMessage || authService.consumeSessionKickedNotice()
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [needsEmailConfirm, setNeedsEmailConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldownSec, setResendCooldownSec] = useState(0);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (sessionConflictMessage) {
      setKickedNotice(sessionConflictMessage);
      clearSessionConflictMessage();
    }
  }, [sessionConflictMessage, clearSessionConflictMessage]);

  useEffect(() => {
    if (resendCooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldownSec]);

  async function handleForgotPassword() {
    if (isSendingReset) return;
    setResetFeedback(null);
    setErrorMessage(null);

    if (!email.trim()) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني أولاً لإرسال رابط استعادة كلمة المرور.');
      return;
    }

    setIsSendingReset(true);
    try {
      await authService.resetPasswordForEmail(email.trim(), { turnstileUnavailable });
      setResetFeedback({
        type: 'success',
        text: 'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني. تفقد البريد الوارد ومجلد الرسائل غير المرغوب فيها (Spam).',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setResetFeedback({
        type: 'error',
        text: mapAuthErrorToArabic(msg) || 'تعذّر إرسال رابط استعادة كلمة المرور حالياً.',
      });
    } finally {
      setIsSendingReset(false);
    }
  }

  async function handleResendConfirmation() {
    if (isResending || resendCooldownSec > 0 || !email.trim()) return;
    setIsResending(true);
    setResendFeedback(null);
    try {
      await authService.resendConfirmationEmail(email.trim());
      setResendCooldownSec(RESEND_COOLDOWN_SEC);
      setResendFeedback({
        type: 'success',
        text: 'تم إعادة إرسال رابط التأكيد إلى بريدك الإلكتروني. تفقد البريد الوارد ومجلد الرسائل غير المرغوب فيها (Spam).',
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

  async function handleUpdateRecoveredPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isUpdatingPassword) return;
    setRecoveryFeedback(null);
    setErrorMessage(null);

    if (newPassword.length < 8) {
      setRecoveryFeedback({
        type: 'error',
        text: 'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.',
      });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setRecoveryFeedback({
        type: 'error',
        text: 'كلمتا المرور غير متطابقتين.',
      });
      return;
    }

    setIsUpdatingPassword(true);
    try {
      await authService.updatePassword(newPassword);
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/login');
      }
      setNewPassword('');
      setConfirmNewPassword('');
      clearPasswordRecovery();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setRecoveryFeedback({
        type: 'error',
        text: mapAuthErrorToArabic(msg) || 'تعذّر تحديث كلمة المرور حالياً. يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Turnstile tokens are single-use: a double submit would spend the token on the
    // first request and send an already-consumed token on the second.
    if (submitInFlightRef.current) return;
    setErrorMessage(null);
    setKickedNotice(null);
    setNeedsEmailConfirm(false);
    setResendFeedback(null);

    if (!email.trim() || !password) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }

    // Snapshot the token synchronously from the ref so a re-render or widget reset
    // cannot clear it before signInWithPassword consumes it. Always forward a held
    // token, regardless of the unavailability flag.
    const activeCaptchaToken = captchaTokenRef.current ?? undefined;

    if (isTurnstileEnabled && !turnstileUnavailable && !activeCaptchaToken) {
      setErrorMessage('يرجى إكمال التحقق الأمني قبل تسجيل الدخول.');
      return;
    }

    submitInFlightRef.current = true;
    setIsSubmitting(true);
    try {
      await authService.signInWithPassword({
        email: email.trim(),
        password,
        captchaToken: activeCaptchaToken,
      });
      const redirectTarget = resolveSafeRedirectTarget(location.state);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (isEmailNotConfirmedError(msg)) {
        setNeedsEmailConfirm(true);
        setErrorMessage(
          'حسابك بانتظار تأكيد البريد الإلكتروني. افتح رسالة التفعيل في بريدك (أو مجلد الرسائل غير المرغوب فيها Spam) ثم حاول الدخول مجدداً.'
        );
      } else {
        setErrorMessage(mapAuthErrorToArabic(msg));
      }
    } finally {
      submitInFlightRef.current = false;
      setIsSubmitting(false);
      // Clear only AFTER the request has consumed the token (it is single-use),
      // then request a fresh one for any retry.
      if (isTurnstileEnabled && activeCaptchaToken) {
        captchaTokenRef.current = null;
        setTurnstileResetKey((k) => k + 1);
      }
    }
  }

  if (isRecoveryMode) {
    return (
      <AuthLayout
        title="تعيين كلمة مرور جديدة"
        subtitle="أدخل كلمة المرور الجديدة لحسابك في منصة الصفوة التعليمية وأكّدها للمتابعة"
        footer={
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                window.history.replaceState(null, '', '/login');
              }
              clearPasswordRecovery();
            }}
            className="font-bold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:underline"
          >
            العودة إلى تسجيل الدخول
          </button>
        }
      >
        <form onSubmit={handleUpdateRecoveredPassword} className="space-y-4" noValidate>
          {recoveryFeedback ? (
            <div
              role="alert"
              className={[
                'flex items-start gap-2.5 rounded-xl border ps-3.5 pe-3.5 py-3 text-xs font-medium sm:text-sm',
                recoveryFeedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-800',
              ].join(' ')}
            >
              {recoveryFeedback.type === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
              )}
              <span>{recoveryFeedback.text}</span>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label htmlFor="recovery-new-password" className="block text-sm font-semibold text-slate-800">
              كلمة المرور الجديدة
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="recovery-new-password"
                type={showNewPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((prev) => !prev)}
                aria-label={showNewPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                aria-pressed={showNewPassword}
                className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              >
                {showNewPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="recovery-confirm-password" className="block text-sm font-semibold text-slate-800">
              تأكيد كلمة المرور الجديدة
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="recovery-confirm-password"
                type={showConfirmNewPassword ? 'text' : 'password'}
                dir="ltr"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="••••••••"
                className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
              />
              <button
                type="button"
                onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                aria-label={showConfirmNewPassword ? 'إخفاء تأكيد كلمة المرور' : 'إظهار تأكيد كلمة المرور'}
                aria-pressed={showConfirmNewPassword}
                className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
              >
                {showConfirmNewPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            isLoading={isUpdatingPassword}
            startIcon={<CheckCircle2 className="h-4 w-4" />}
          >
            حفظ كلمة المرور الجديدة
          </Button>
        </form>
      </AuthLayout>
    );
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
        {kickedNotice ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 ps-3.5 pe-3.5 py-3 text-xs font-semibold text-amber-950 sm:text-sm"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>{kickedNotice}</span>
          </div>
        ) : null}

        {errorMessage ? (
          <div
            role="alert"
            className={[
              'space-y-3 rounded-xl border ps-3.5 pe-3.5 py-3 text-xs font-medium sm:text-sm',
              needsEmailConfirm
                ? 'border-amber-300 bg-amber-50 text-amber-950'
                : 'border-rose-200 bg-rose-50 text-rose-800',
            ].join(' ')}
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle
                className={`mt-0.5 h-4 w-4 shrink-0 ${
                  needsEmailConfirm ? 'text-amber-600' : 'text-rose-600'
                }`}
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>

            {needsEmailConfirm ? (
              <div className="space-y-2 pt-0.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  fullWidth
                  isLoading={isResending}
                  disabled={resendCooldownSec > 0 || !email.trim()}
                  startIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => void handleResendConfirmation()}
                >
                  {resendCooldownSec > 0
                    ? `إعادة إرسال رابط التأكيد (${resendCooldownSec} ث)`
                    : 'إعادة إرسال رابط التأكيد الآن'}
                </Button>

                {resendFeedback ? (
                  <p
                    className={`flex items-start gap-1.5 text-xs font-semibold ${
                      resendFeedback.type === 'success' ? 'text-emerald-800' : 'text-rose-700'
                    }`}
                  >
                    {resendFeedback.type === 'success' ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                    ) : null}
                    <span>{resendFeedback.text}</span>
                  </p>
                ) : null}
              </div>
            ) : null}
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
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="block text-sm font-semibold text-slate-800">
              كلمة المرور
            </label>
            <button
              type="button"
              onClick={() => void handleForgotPassword()}
              disabled={isSendingReset}
              className="text-xs font-bold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] hover:underline disabled:opacity-50"
            >
              {isSendingReset ? 'جارٍ الإرسال...' : 'نسيت كلمة المرور؟'}
            </button>
          </div>
          {resetFeedback ? (
            <p
              role="status"
              className={
                resetFeedback.type === 'success'
                  ? 'rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800'
                  : 'rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700'
              }
            >
              {resetFeedback.text}
            </p>
          ) : null}
          <div className="relative">
            <Lock
              className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[52px] w-full rounded-xl border border-slate-300 bg-white ps-10 pe-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--brand-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring)]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              aria-pressed={showPassword}
              title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              className="absolute end-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <TurnstileWidget onToken={handleTurnstileToken} resetKey={turnstileResetKey} onUnavailable={handleTurnstileUnavailable} />

        <div className="space-y-2.5 pt-2">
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

          <Link
            to="/diagnostic"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 text-xs font-extrabold text-emerald-900 transition-colors hover:bg-emerald-100 sm:text-sm"
          >
            <Compass className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>اعرف تقديرك التدريبي مجاناً (بدون تسجيل)</span>
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
