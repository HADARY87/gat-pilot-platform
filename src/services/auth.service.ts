import { translateDbErrorToArabic } from '../lib/dbErrors';
// ============================================================================
// Auth & Profile Service — Isolated Data Access Layer
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import type {
  AuthSessionInfo,
  AuthUser,
  Profile,
  SignInCredentials,
  SignUpCredentials,
  UUID,
  UpdateProfileInput,
} from '../types/domain';

function mapAuthUser(rawUser: { id: string; email?: string | null }): AuthUser {
  return {
    id: rawUser.id,
    email: rawUser.email ?? null,
  };
}

function mapSession(rawSession: {
  access_token: string;
  expires_at?: number;
  user: { id: string; email?: string | null };
}): AuthSessionInfo {
  return {
    user: mapAuthUser(rawSession.user),
    accessToken: rawSession.access_token,
    expiresAt: rawSession.expires_at,
  };
}

async function resolveCurrentUserId(explicitUserId?: UUID): Promise<UUID> {
  if (explicitUserId) {
    return explicitUserId;
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    throw new Error(error?.message ?? 'يرجى تسجيل الدخول للمتابعة.');
  }

  return data.user.id;
}

const PROFILE_COLUMNS =
  'id, full_name, role, target_exam_id, target_exam_date, referral_code, referred_by_profile_id, created_at, updated_at';

export const MIN_PASSWORD_LENGTH = 8;
const MAX_ACTIVE_DEVICES = 2;
const DEVICE_SESSION_KEY_PREFIX = 'alsafwa_device_session_id_';
const SESSION_KICKED_NOTICE_KEY = 'alsafwa_session_kicked_notice';
export const SESSION_KICKED_MESSAGE_AR =
  'تم تسجيل الخروج تلقائياً لتجاوز الحد المسموح به للأجهزة (جهازان كحد أقصى).';

let deviceSessionFallbackCounter = 0;

function generateDeviceSessionId(): string {
  const cryptoApi = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return cryptoApi.randomUUID();
  }
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoApi.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  deviceSessionFallbackCounter = (deviceSessionFallbackCounter + 1) >>> 0;
  const perf = typeof performance !== 'undefined' ? Math.floor(performance.now() * 1000) : 0;
  return `sess_${Date.now().toString(36)}_${perf.toString(36)}_${deviceSessionFallbackCounter.toString(36)}`;
}

function getLocalDeviceSessionId(userId: UUID): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`${DEVICE_SESSION_KEY_PREFIX}${userId}`);
  } catch {
    return null;
  }
}

function setLocalDeviceSessionId(userId: UUID, sessionId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${DEVICE_SESSION_KEY_PREFIX}${userId}`, sessionId);
  } catch {
    // Ignore storage quota errors
  }
}

function clearStudentSessionStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const PRESERVED_THEME_KEYS = new Set(['gat_pilot_theme_v2', 'theme']);
    const SESSION_KEY_PREFIXES = [
      'gat_cbt_session_',
      'gat_quiz_session_',
      'gat_guest_diagnostic_',
      'gat_device_session_',
      'gat_pilot_',
      'gat_',
      DEVICE_SESSION_KEY_PREFIX,
      'alsafwa_guest_diagnostic_',
      'alsafwa_',
    ];

    for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
      const key = window.localStorage.key(i);
      if (!key || PRESERVED_THEME_KEYS.has(key)) continue;
      if (SESSION_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function clearLocalDeviceSessionId(userId?: UUID): void {
  if (typeof window === 'undefined') return;
  try {
    if (userId) {
      window.localStorage.removeItem(`${DEVICE_SESSION_KEY_PREFIX}${userId}`);
    } else {
      for (let i = window.localStorage.length - 1; i >= 0; i -= 1) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith(DEVICE_SESSION_KEY_PREFIX)) {
          window.localStorage.removeItem(key);
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
}

function setSessionKickedNotice(message: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_KICKED_NOTICE_KEY, message);
  } catch {
    // Ignore storage errors
  }
}

async function persistDeviceSessionId(userId: UUID): Promise<string> {
  const sessionId = generateDeviceSessionId();
  setLocalDeviceSessionId(userId, sessionId);

  try {
    const { data } = await supabase.auth.getUser();
    const existingList = Array.isArray(data.user?.user_metadata?.active_session_ids)
      ? (data.user?.user_metadata?.active_session_ids as unknown[]).filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0
        )
      : typeof data.user?.user_metadata?.active_session_id === 'string' &&
          data.user.user_metadata.active_session_id.trim().length > 0
        ? [data.user.user_metadata.active_session_id.trim()]
        : [];

    const nextIds = [...existingList.filter((id) => id !== sessionId), sessionId].slice(
      -MAX_ACTIVE_DEVICES
    );

    await supabase.auth.updateUser({
      data: {
        active_session_id: sessionId,
        active_session_ids: nextIds,
      },
    });
  } catch {
    // Best-effort metadata sync
  }

  return sessionId;
}

function normalizeCaptchaToken(token?: string): string | undefined {
  const trimmed = token?.trim();
  return trimmed ? trimmed : undefined;
}

function isCaptchaAuthError(rawMessage: string | null | undefined): boolean {
  const lower = String(rawMessage ?? '').toLowerCase();
  return (
    lower.includes('captcha') ||
    lower.includes('captcha_token') ||
    lower.includes('captcha protection') ||
    lower.includes('turnstile')
  );
}

export function hasRecoveryUrlParams(search: string, hash: string): boolean {
  try {
    const searchParams = new URLSearchParams(search);
    const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
    if (searchParams.get('type') === 'recovery' || hashParams.get('type') === 'recovery') {
      return true;
    }
    if (searchParams.has('code')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export const authService = {
  async signUp({
    email,
    password,
    fullName,
    captchaToken,
  }: SignUpCredentials): Promise<{ user: AuthUser | null; session: AuthSessionInfo | null }> {
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`يجب أن تتكون كلمة المرور من ${MIN_PASSWORD_LENGTH} أحرف على الأقل.`);
    }

    const cleanEmail = email.trim();
    const cleanFullName = fullName.trim();
    const cleanCaptchaToken = normalizeCaptchaToken(captchaToken);

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        data: {
          full_name: cleanFullName,
        },
        ...(cleanCaptchaToken ? { captchaToken: cleanCaptchaToken } : {}),
      },
    });

    if (error) {
      if (isCaptchaAuthError(error.message)) {
        throw new Error(error.message);
      }
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }

    if (data.session?.user?.id) {
      await persistDeviceSessionId(data.session.user.id);
    }

    return {
      user: data.user ? mapAuthUser(data.user) : null,
      session: data.session ? mapSession(data.session) : null,
    };
  },

  async signInWithPassword({
    email,
    password,
    captchaToken,
  }: SignInCredentials): Promise<AuthSessionInfo> {
    const cleanEmail = email.trim();
    const cleanCaptchaToken = normalizeCaptchaToken(captchaToken);

    // The Turnstile token is always forwarded when present. There is intentionally
    // NO token-less retry here: with Captcha enforced it can never succeed, and it
    // overwrote the real verification error with "no captcha_token found".
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
      ...(cleanCaptchaToken ? { options: { captchaToken: cleanCaptchaToken } } : {}),
    });

    // Server-side fallback is only for clients that could not obtain a token at all
    // (Turnstile blocked/unreachable). A rejected real token is surfaced as-is.
    if (error && !cleanCaptchaToken && isCaptchaAuthError(error.message)) {
      try {
        const fallbackRes = await fetch('/api/auth/fallback-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: cleanEmail,
            password,
          }),
        });

        const fallbackPayload = (await fallbackRes.json().catch(() => null)) as {
          access_token?: string;
          refresh_token?: string;
          error?: string;
        } | null;

        if (!fallbackRes.ok) {
          throw new Error(fallbackPayload?.error || error.message);
        }

        if (fallbackPayload?.access_token && fallbackPayload?.refresh_token) {
          const { data: sessionData, error: setSessionError } = await supabase.auth.setSession({
            access_token: fallbackPayload.access_token,
            refresh_token: fallbackPayload.refresh_token,
          });
          if (setSessionError || !sessionData.session) {
            throw new Error(
              setSessionError?.message ?? 'تعذّر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.'
            );
          }
          await persistDeviceSessionId(sessionData.session.user.id);
          return mapSession(sessionData.session);
        }
      } catch (fallbackErr) {
        if (fallbackErr instanceof Error && fallbackErr.message) {
          throw fallbackErr;
        }
      }
    }

    if (error || !data.session) {
      throw new Error(error?.message ?? 'تعذّر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.');
    }

    await persistDeviceSessionId(data.session.user.id);

    return mapSession(data.session);
  },

  async signInWithOtp(params: { phone?: string; email?: string; captchaToken?: string }): Promise<void> {
    const cleanPhone = params.phone?.trim();
    const cleanEmail = params.email?.trim();
    if (!cleanPhone && !cleanEmail) {
      throw new Error('يرجى إدخال رقم الجوال أو البريد الإلكتروني لإرسال رمز التحقق.');
    }

    const cleanCaptchaToken = normalizeCaptchaToken(params.captchaToken);
    const { error } = cleanPhone
      ? await supabase.auth.signInWithOtp({
          phone: cleanPhone,
          ...(cleanCaptchaToken ? { options: { captchaToken: cleanCaptchaToken } } : {}),
        })
      : await supabase.auth.signInWithOtp({
          email: cleanEmail!,
          ...(cleanCaptchaToken ? { options: { captchaToken: cleanCaptchaToken } } : {}),
        });

    if (error) {
      if (isCaptchaAuthError(error.message)) {
        throw new Error(error.message);
      }
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر إرسال رمز التحقق حالياً.'));
    }
  },

  async signInWithOAuth(provider: 'google' | 'apple'): Promise<void> {
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/dashboard` : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: redirectTo ? { redirectTo } : undefined,
    });
    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر بدء تسجيل الدخول الخارجي.'));
    }
  },

  async verifyActiveDeviceSession(userId: UUID): Promise<'valid' | 'kicked' | 'unknown'> {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || data.user.id !== userId) {
      return 'unknown';
    }

    const remoteIds = Array.isArray(data.user.user_metadata?.active_session_ids)
      ? (data.user.user_metadata.active_session_ids as unknown[]).filter(
          (id): id is string => typeof id === 'string' && id.trim().length > 0
        )
      : [];
    const fallbackSingle =
      typeof data.user.user_metadata?.active_session_id === 'string' &&
      data.user.user_metadata.active_session_id.trim().length > 0
        ? data.user.user_metadata.active_session_id.trim()
        : null;
    const allowedIds = remoteIds.length > 0 ? remoteIds : fallbackSingle ? [fallbackSingle] : [];
    const localSessionId = getLocalDeviceSessionId(userId);

    if (localSessionId && allowedIds.length > 0 && !allowedIds.includes(localSessionId)) {
      return 'kicked';
    }

    if (!localSessionId && allowedIds.length > 0) {
      setLocalDeviceSessionId(userId, allowedIds[allowedIds.length - 1]);
      return 'valid';
    }

    if (!localSessionId && allowedIds.length === 0) {
      await persistDeviceSessionId(userId);
    }

    return 'valid';
  },

  async signOutLocalForDuplicateSession(userId?: UUID): Promise<void> {
    clearLocalDeviceSessionId(userId);
    setSessionKickedNotice(SESSION_KICKED_MESSAGE_AR);
    await supabase.auth.signOut({ scope: 'local' });
  },

  consumeSessionKickedNotice(): string | null {
    if (typeof window === 'undefined') return null;
    try {
      const msg = window.sessionStorage.getItem(SESSION_KICKED_NOTICE_KEY);
      if (msg) {
        window.sessionStorage.removeItem(SESSION_KICKED_NOTICE_KEY);
        return msg;
      }
      return null;
    } catch {
      return null;
    }
  },

  async resendConfirmationEmail(email: string): Promise<void> {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      throw new Error('يرجى إدخال البريد الإلكتروني أولاً.');
    }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
    });

    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }
  },

  async signOut(): Promise<void> {
    clearLocalDeviceSessionId();
    clearStudentSessionStorage();
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }
  },

  async getCurrentSession(): Promise<AuthSessionInfo | null> {
    // Cold load right after a deploy / token refresh can fail transiently.
    // Retry briefly instead of declaring "no session" (false logout/offline).
    let lastError: { message: string } | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const { data, error } = await supabase.auth.getSession();
      if (!error) {
        return data.session ? mapSession(data.session) : null;
      }
      lastError = error;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }
    throw new Error(
      translateDbErrorToArabic(lastError?.message ?? '', 'تعذّر التحقق من صلاحيات الحساب حالياً.')
    );
  },

  async getCurrentUser(): Promise<AuthUser | null> {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      return null;
    }

    return data.user ? mapAuthUser(data.user) : null;
  },

  onAuthStateChange(
    callback: (session: AuthSessionInfo | null, event?: string) => void
  ): { unsubscribe: () => void } {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      callback(session ? mapSession(session) : null, event);
    });

    return {
      unsubscribe: () => subscription.unsubscribe(),
    };
  },

  async getProfile(userId?: UUID): Promise<Profile | null> {
    const targetId = await resolveCurrentUserId(userId);

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', targetId)
      .maybeSingle();

    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }

    return (data as Profile | null) ?? null;
  },

  async updateProfile(updates: UpdateProfileInput, userId?: UUID): Promise<Profile> {
    const targetId = await resolveCurrentUserId(userId);

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (updates.full_name !== undefined) {
      payload.full_name = updates.full_name.trim();
    }
    if (updates.target_exam_id !== undefined) {
      payload.target_exam_id = updates.target_exam_id;
    }
    if (updates.target_exam_date !== undefined) {
      payload.target_exam_date = updates.target_exam_date;
    }

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', targetId)
      .select(PROFILE_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر تحديث الملف الشخصي.');
    }

    return data as Profile;
  },

  async checkIsAdmin(userId?: UUID): Promise<boolean> {
    const targetId = await resolveCurrentUserId(userId);

    const { data, error } = await supabase.rpc('is_admin', {
      p_user_id: targetId,
    });

    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }

    return Boolean(data);
  },

  async resetPasswordForEmail(
    email: string,
    options?: { turnstileUnavailable?: boolean }
  ): Promise<void> {
    const trimmed = email.trim();
    if (!trimmed) {
      throw new Error('يرجى إدخال البريد الإلكتروني أولاً.');
    }

    const redirectTo =
      typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}/login`
        : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo,
    });

    if (error && (isCaptchaAuthError(error.message) || options?.turnstileUnavailable)) {
      const fallbackRes = await fetch('/api/auth/fallback-reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          redirectTo,
        }),
      });

      if (!fallbackRes.ok) {
        const fallbackPayload = (await fallbackRes.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          fallbackPayload?.error || error.message || 'تعذّر إرسال رابط استعادة كلمة المرور.'
        );
      }
      return;
    }

    if (error) {
      throw new Error(error.message || 'تعذّر إرسال رابط استعادة كلمة المرور.');
    }
  },

  async updatePassword(newPassword: string): Promise<void> {
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`يجب أن تتكون كلمة المرور من ${MIN_PASSWORD_LENGTH} أحرف على الأقل.`);
    }

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      throw new Error(
        translateDbErrorToArabic(error.message, 'تعذّر تحديث كلمة المرور حالياً. يرجى المحاولة مرة أخرى.')
      );
    }
  },
};
