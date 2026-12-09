// ============================================================================
// Subscription, Seasonal Plans & Access Code Service — Isolated Data Access Layer
// ============================================================================

import { supabase } from '../lib/supabaseClient';
import type {
  AccessCode,
  CreateAccessCodeInput,
  Plan,
  RedeemAccessCodeResult,
  Subscription,
  UUID,
} from '../types/domain';

async function resolveUserId(explicitUserId?: UUID): Promise<UUID> {
  if (explicitUserId) {
    return explicitUserId;
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error(error?.message ?? 'يرجى تسجيل الدخول للتحقق من الاشتراك.');
  }

  return user.id;
}

function mapPlan(row: Record<string, unknown>): Plan {
  return {
    ...(row as unknown as Plan),
    price_sar: Number(row.price_sar ?? 0),
  };
}

const PLAN_COLUMNS = 'id, exam_id, code, title_ar, duration_days, price_sar, is_active, created_at';
const SUBSCRIPTION_COLUMNS =
  'id, user_id, exam_id, plan_id, status, access_code_used, starts_at, expires_at, created_at';
const ACCESS_CODE_COLUMNS =
  'id, code, plan_id, max_uses, used_count, expires_at, created_at';

export const subscriptionService = {
  async getActivePlans(examId?: UUID): Promise<Plan[]> {
    let query = supabase
      .from('plans')
      .select(PLAN_COLUMNS)
      .eq('is_active', true)
      .order('price_sar', { ascending: true });

    if (examId) {
      query = query.eq('exam_id', examId);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return ((data ?? []) as Record<string, unknown>[]).map(mapPlan);
  },

  async hasActiveSubscription(userId?: UUID): Promise<boolean> {
    const targetUserId = await resolveUserId(userId);

    const { data, error } = await supabase.rpc('has_active_subscription', {
      p_user_id: targetUserId,
    });

    if (error) {
      throw new Error(error.message);
    }

    return Boolean(data);
  },

  async getCurrentSubscription(userId?: UUID): Promise<Subscription | null> {
    const targetUserId = await resolveUserId(userId);
    const nowMs = Date.now();

    const { data, error } = await supabase
      .from('subscriptions')
      .select(SUBSCRIPTION_COLUMNS)
      .eq('user_id', targetUserId)
      .eq('status', 'active')
      .limit(10);

    if (error) {
      // Safe fallback if optional columns like ends_at differ in schema: return null without 400 crash
      if (/column .* does not exist|schema cache|400/i.test(error.message)) {
        return null;
      }
      throw new Error(error.message);
    }

    const activeRows = ((data ?? []) as unknown as Array<Record<string, unknown>>)
      .map((raw) => ({
        ...(raw as unknown as Subscription),
        ends_at: String(raw.ends_at ?? raw.expires_at ?? ''),
      }))
      .filter((sub) => {
        const startOk = !sub.starts_at || new Date(sub.starts_at).getTime() <= nowMs;
        const endOk = !sub.ends_at || new Date(sub.ends_at).getTime() > nowMs;
        return startOk && endOk;
      });

    activeRows.sort((a, b) => {
      const aEnd = a.ends_at ? new Date(a.ends_at).getTime() : 0;
      const bEnd = b.ends_at ? new Date(b.ends_at).getTime() : 0;
      return bEnd - aEnd;
    });

    return activeRows[0] ?? null;
  },

  /**
   * Redeems a pilot access code atomically via `redeem_access_code` SECURITY DEFINER RPC.
   */
  async redeemAccessCode(code: string): Promise<RedeemAccessCodeResult> {
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) {
      throw new Error('يرجى إدخال رمز التفعيل.');
    }

    const { data, error } = await supabase.rpc('redeem_access_code', {
      p_code: normalizedCode,
    });

    if (error || !data) {
      throw new Error(error?.message ?? 'رمز التفعيل غير صالح أو منتهي الصلاحية.');
    }

    const raw = data as Record<string, unknown>;
    return {
      plan_title_ar: String(raw.plan_title_ar ?? ''),
      starts_at: String(raw.starts_at ?? ''),
      ends_at: String(raw.ends_at ?? ''),
    };
  },

  // --------------------------------------------------------------------------
  // Admin-Only Access Code Management (Protected by RLS)
  // --------------------------------------------------------------------------

  async listAccessCodes(): Promise<AccessCode[]> {
    const { data, error } = await supabase
      .from('access_codes')
      .select(ACCESS_CODE_COLUMNS)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return (data ?? []) as AccessCode[];
  },

  async createAccessCode(input: CreateAccessCodeInput): Promise<AccessCode> {
    const payload = {
      code: input.code.trim().toUpperCase(),
      plan_id: input.plan_id,
      max_uses: input.max_uses ?? 1,
      expires_at: input.expires_at ?? null,
    };

    const { data, error } = await supabase
      .from('access_codes')
      .insert(payload)
      .select(ACCESS_CODE_COLUMNS)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'تعذّر إنشاء رمز التفعيل.');
    }

    return data as AccessCode;
  },
};
