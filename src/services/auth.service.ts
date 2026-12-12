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

const DEVICE_SESSION_KEY_PREFIX = 'alsafwa_device_session_id_';
const SESSION_KICKED_NOTICE_KEY = 'alsafwa_session_kicked_notice';
export const SESSION_KICKED_MESSAGE_AR =
  'تم تسجيل الخروج تلقائياً لأنه تم الدخول إلى حسابك من جهاز آخر.';

function generateDeviceSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 14)}`;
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
    await supabase.auth.updateUser({
      data: {
        active_session_id: sessionId,
      },
    });
  } catch {
    // Best-effort metadata sync
  }

  return sessionId;
}

export const authService = {
  async signUp({
    email,
    password,
    fullName,
    captchaToken,
  }: SignUpCredentials): Promise<{ user: AuthUser | null; session: AuthSessionInfo | null }> {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
        ...(captchaToken ? { captchaToken } : {}),
      },
    });

    if (error) {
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
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });

    if (error || !data.session) {
      throw new Error(error?.message ?? 'تعذّر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.');
    }

    await persistDeviceSessionId(data.session.user.id);

    return mapSession(data.session);
  },

  async verifyActiveDeviceSession(userId: UUID): Promise<'valid' | 'kicked' | 'unknown'> {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user || data.user.id !== userId) {
      return 'unknown';
    }

    const remoteSessionId =
      typeof data.user.user_metadata?.active_session_id === 'string' &&
      data.user.user_metadata.active_session_id.trim().length > 0
        ? data.user.user_metadata.active_session_id.trim()
        : null;
    const localSessionId = getLocalDeviceSessionId(userId);

    if (localSessionId && remoteSessionId && localSessionId !== remoteSessionId) {
      return 'kicked';
    }

    if (!localSessionId && remoteSessionId) {
      // Adopt existing session ID for users already logged in prior to this feature
      setLocalDeviceSessionId(userId, remoteSessionId);
      return 'valid';
    }

    if (!localSessionId && !remoteSessionId) {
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
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }
  },

  async getCurrentSession(): Promise<AuthSessionInfo | null> {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }

    return data.session ? mapSession(data.session) : null;
  },

  async getCurrentUser(): Promise<AuthUser | null> {
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      return null;
    }

    return data.user ? mapAuthUser(data.user) : null;
  },

  onAuthStateChange(
    callback: (session: AuthSessionInfo | null) => void
  ): { unsubscribe: () => void } {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      callback(session ? mapSession(session) : null);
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

  async resetPasswordForEmail(email: string): Promise<void> {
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

    if (error) {
      throw new Error(error.message || 'تعذّر إرسال رابط استعادة كلمة المرور.');
    }
  },
};
