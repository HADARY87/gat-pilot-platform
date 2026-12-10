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

export const authService = {
  async signUp({
    email,
    password,
    fullName,
  }: SignUpCredentials): Promise<{ user: AuthUser | null; session: AuthSessionInfo | null }> {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
        },
      },
    });

    if (error) {
      throw new Error(translateDbErrorToArabic(error.message, 'تعذّر التحقق من صلاحيات الحساب حالياً.'));
    }

    return {
      user: data.user ? mapAuthUser(data.user) : null,
      session: data.session ? mapSession(data.session) : null,
    };
  },

  async signInWithPassword({
    email,
    password,
  }: SignInCredentials): Promise<AuthSessionInfo> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (error || !data.session) {
      throw new Error(error?.message ?? 'تعذّر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.');
    }

    return mapSession(data.session);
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
    const { error } = await supabase.auth.signOut();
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
};
