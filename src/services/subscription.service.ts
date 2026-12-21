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

const SUBSCRIPTION_COLUMNS =
  'id, user_id, plan_id, payment_provider, payment_reference, status, starts_at, ends_at, created_at';

function attachJoinedPlanMeta(row: Record<string, unknown>): Record<string, unknown> {
  const joinedPlan = row.plans as Record<string, unknown> | null | undefined;
  if (!joinedPlan || typeof joinedPlan !== 'object') {
    return row;
  }
  return {
    ...row,
    plan_title_ar: joinedPlan.title_ar ?? row.plan_title_ar ?? null,
    plan_code: joinedPlan.code ?? row.plan_code ?? null,
    duration_days: joinedPlan.duration_days ?? row.duration_days ?? null,
  };
}

export interface AdminAccessCode extends AccessCode {
  plan_title_ar: string | null;
  duration_days: number | null;
}

function normalizeAccessCodeRow(raw: Record<string, unknown>): AdminAccessCode {
  const rawDuration = raw.duration_days;
  const parsedDuration =
    rawDuration !== null && rawDuration !== undefined && Number.isFinite(Number(rawDuration))
      ? Number(rawDuration)
      : null;

  return {
    id: String(raw.id ?? ''),
    code: String(raw.code ?? ''),
    plan_id: String(raw.plan_id ?? ''),
    plan_title_ar:
      typeof raw.plan_title_ar === 'string' && raw.plan_title_ar.trim().length > 0
        ? raw.plan_title_ar.trim()
        : null,
    duration_days: parsedDuration,
    max_uses: Number(raw.max_uses ?? 1),
    used_count: Number(raw.used_count ?? 0),
    expires_at:
      typeof raw.expires_at === 'string' && raw.expires_at.trim().length > 0
        ? raw.expires_at
        : null,
    created_at: String(raw.created_at ?? ''),
  };
}

export const subscriptionService = {
  async getActivePlans(examId?: UUID): Promise<Plan[]> {
    const { data, error } = await supabase.rpc('get_active_plans', {
      p_exam_id: examId ?? null,
    });

    if (!error) {
      const rows = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
      if (rows.length > 0) {
        return rows.map(mapPlan);
      }
    }

    let directQuery = supabase
      .from('plans')
      .select('id, exam_id, code, title_ar, duration_days, price_sar, is_active, created_at')
      .eq('is_active', true);

    if (examId) {
      directQuery = directQuery.eq('exam_id', examId);
    }

    const direct = await directQuery.order('duration_days', { ascending: true });
    if (direct.error) {
      if (error) throw new Error(error.message);
      throw new Error(direct.error.message);
    }

    return ((direct.data ?? []) as Array<Record<string, unknown>>).map(mapPlan);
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

    let rowsRaw: Array<Record<string, unknown>> = [];

    const primary = await supabase
      .from('subscriptions')
      .select(`${SUBSCRIPTION_COLUMNS}, plans(id, code, title_ar, duration_days)`)
      .eq('user_id', targetUserId)
      .eq('status', 'active')
      .limit(10);

    if (!primary.error) {
      rowsRaw = ((primary.data ?? []) as unknown as Array<Record<string, unknown>>).map(
        attachJoinedPlanMeta
      );
    } else {
      const secondary = await supabase
        .from('subscriptions')
        .select(SUBSCRIPTION_COLUMNS)
        .eq('user_id', targetUserId)
        .eq('status', 'active')
        .limit(10);

      if (!secondary.error) {
        rowsRaw = (secondary.data ?? []) as unknown as Array<Record<string, unknown>>;
      } else {
        const fallback = await supabase
          .from('subscriptions')
          .select('id, user_id, plan_id, status, starts_at, ends_at, created_at')
          .eq('user_id', targetUserId)
          .eq('status', 'active')
          .limit(10);

        if (fallback.error) {
          return null;
        }

        rowsRaw = (fallback.data ?? []) as unknown as Array<Record<string, unknown>>;
      }
    }

    const activeRows = rowsRaw
      .map((raw) => ({
        ...(raw as unknown as Subscription),
        ends_at: String(raw.ends_at ?? ''),
      }))
      .filter((sub) => {
        if (sub.status !== 'active') return false;
        const startMs = sub.starts_at ? new Date(sub.starts_at).getTime() : null;
        const endMs = sub.ends_at ? new Date(sub.ends_at).getTime() : null;
        const startOk = startMs === null || (!Number.isNaN(startMs) && startMs <= nowMs);
        const endOk = endMs === null || (!Number.isNaN(endMs) && endMs > nowMs);
        return startOk && endOk;
      });

    activeRows.sort((a, b) => {
      const aEnd = a.ends_at ? new Date(a.ends_at).getTime() : 0;
      const bEnd = b.ends_at ? new Date(b.ends_at).getTime() : 0;
      if (bEnd !== aEnd) {
        return bEnd - aEnd;
      }
      const aStart = a.starts_at ? new Date(a.starts_at).getTime() : 0;
      const bStart = b.starts_at ? new Date(b.starts_at).getTime() : 0;
      return bStart - aStart;
    });

    return activeRows[0] ?? null;
  },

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
  // Admin-Only Access Code Management (Protected via SECURITY DEFINER RPCs)
  // --------------------------------------------------------------------------

  async listAccessCodes(): Promise<AdminAccessCode[]> {
    const { data, error } = await supabase.rpc('admin_list_access_codes');

    if (error) {
      throw new Error(error.message);
    }

    const rows = Array.isArray(data)
      ? (data as Record<string, unknown>[])
      : data && typeof data === 'object' && Array.isArray((data as Record<string, unknown>).items)
        ? ((data as Record<string, unknown>).items as Record<string, unknown>[])
        : [];

    return rows.map(normalizeAccessCodeRow);
  },

  async createAccessCode(input: CreateAccessCodeInput): Promise<AdminAccessCode> {
    const pCode = input.code.trim().toUpperCase();
    if (!pCode) {
      throw new Error('يرجى إدخال رمز التفعيل.');
    }
    if (!input.plan_id) {
      throw new Error('يرجى اختيار الباقة المرتبطة برمز التفعيل.');
    }
    const pMaxUses = Math.max(1, Number(input.max_uses ?? 1));

    const { data, error } = await supabase.rpc('admin_create_access_code', {
      p_code: pCode,
      p_plan_id: input.plan_id,
      p_max_uses: pMaxUses,
      p_expires_at: input.expires_at ?? null,
    });

    if (error) {
      throw new Error(error.message);
    }

    let payload: unknown = data;
    if (typeof payload === 'string') {
      try {
        payload = JSON.parse(payload) as unknown;
      } catch {
        payload = null;
      }
    }

    if (Array.isArray(payload)) {
      payload = payload[0];
    }

    let rawRow =
      payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null;

    if (rawRow && !('code' in rawRow) && !('id' in rawRow)) {
      const nested =
        rawRow.admin_create_access_code ?? rawRow.access_code ?? rawRow.item ?? rawRow.data;
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        rawRow = nested as Record<string, unknown>;
      }
    }

    if (!rawRow) {
      throw new Error('تعذّر قراءة بيانات رمز التفعيل بعد إنشائه.');
    }

    return normalizeAccessCodeRow({
      ...rawRow,
      code: rawRow.code ?? pCode,
      plan_id: rawRow.plan_id ?? input.plan_id,
      max_uses: rawRow.max_uses ?? pMaxUses,
    });
  },
};
