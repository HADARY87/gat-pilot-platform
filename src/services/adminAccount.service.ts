import { supabase } from '../lib/supabaseClient';

export interface ArchivedAccountResult {
  ok: boolean;
  archive_id?: string;
  archived_user_id?: string;
  email?: string | null;
  auth_user_deleted?: boolean;
}

export async function archiveAndResetAccountForTest(identifier: string): Promise<ArchivedAccountResult> {
  const clean = identifier.trim();
  if (!clean) {
    throw new Error('يرجى إدخال البريد الإلكتروني أو معرّف المستخدم.');
  }

  let accessToken: string;
  try {
    const { data } = await supabase.auth.getSession();
    accessToken = data?.session?.access_token ?? '';
  } catch {
    accessToken = '';
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch('/api/admin/archive-and-delete-user', {
    method: 'POST',
    headers,
    body: JSON.stringify({ identifier: clean }),
  });

  const payload = (await res.json().catch(() => ({}))) as ArchivedAccountResult & {
    error?: string;
    step?: string;
    status?: number;
    detail?: string;
  };
  if (!res.ok || !payload?.ok || payload.auth_user_deleted === false) {
    const baseMsg = payload?.error || `تعذر أرشفة وحذف الحساب (HTTP ${res.status}).`;
    const extraParts = [
      payload?.step ? `المرحلة: ${payload.step}` : '',
      typeof payload?.status === 'number' ? `الحالة: ${payload.status}` : '',
      payload?.detail ? payload.detail : '',
    ].filter(Boolean);
    throw new Error(extraParts.length > 0 ? `${baseMsg} (${extraParts.join(' | ')})` : baseMsg);
  }

  return payload;
}
