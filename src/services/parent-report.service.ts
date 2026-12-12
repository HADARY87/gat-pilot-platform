import { supabase } from '../lib/supabaseClient';

export interface ParentReportPayload {
  student_first_name?: string | null;
  student_name?: string | null;
  questions_solved?: number | null;
  accuracy_pct?: number | null;
  study_minutes?: number | null;
  predicted_score?: number | null;
  period_hours?: number | null;
  parent_share_expires_at?: string | null;
  expires_at?: string | null;
  expired?: boolean | null;
}

function applyExpiryGuard(payload: ParentReportPayload | null): ParentReportPayload | null {
  if (!payload) return null;
  if (payload.expired) {
    return { expired: true };
  }
  const rawExpiry = payload.parent_share_expires_at ?? payload.expires_at ?? null;
  if (rawExpiry) {
    const expiryMs = Date.parse(rawExpiry);
    if (!Number.isNaN(expiryMs) && expiryMs <= Date.now()) {
      return { expired: true, parent_share_expires_at: rawExpiry };
    }
  }
  return payload;
}

export const parentReportService = {
  async getPublicReport(shareToken: string): Promise<ParentReportPayload | null> {
    const cleanToken = shareToken.trim();
    if (!cleanToken) return null;

    const { data: rpcData, error: rpcError } = await supabase.rpc('get_public_parent_report', {
      p_share_token: cleanToken,
    });

    if (!rpcError && rpcData) {
      const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as ParentReportPayload | null;
      if (row) return applyExpiryGuard(row);
    }

    const { data, error } = await supabase.rpc('get_parent_report', {
      p_share_token: cleanToken,
    });

    if (error || !data) return null;
    const payload = (Array.isArray(data) ? data[0] : data) as ParentReportPayload | null;
    return applyExpiryGuard(payload ?? null);
  },
};