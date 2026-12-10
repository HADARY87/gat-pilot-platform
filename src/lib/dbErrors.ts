// ============================================================================
// Safe Database Error Translation & Quiz Session Score Helpers
// Prevents exposing raw PostgreSQL / PostgREST error messages to students.
// ============================================================================

export function translateDbErrorToArabic(
  rawMessage: string | null | undefined,
  fallback = 'حدث خطأ مؤقت أثناء الاتصال بالخادم؛ يرجى إعادة المحاولة.'
): string {
  const msg = String(rawMessage ?? '').trim();
  if (!msg) return fallback;

  const lower = msg.toLowerCase();

  if (lower.includes('active subscription required')) {
    return 'هذا الوضع يتطلب اشتراكاً نشطاً. يمكنك تفعيل كود الاشتراك من لوحة الطالب.';
  }
  if (
    lower.includes('403') ||
    lower.includes('forbidden') ||
    lower.includes('permission denied') ||
    lower.includes('not allowed') ||
    lower.includes('row-level security')
  ) {
    return 'تعذّر الوصول بسبب قيود الصلاحيات؛ تأكد من تسجيل الدخول أو صلاحية الاشتراك ثم أعد المحاولة.';
  }
  if (lower.includes('unauthorized') || lower.includes('jwt') || lower.includes('session')) {
    return 'انتهت جلسة تسجيل الدخول؛ يرجى تسجيل الدخول مرة أخرى.';
  }
  if (
    lower.includes('does not exist') ||
    lower.includes('pgrst') ||
    lower.includes('schema cache') ||
    lower.includes('violates') ||
    lower.includes('syntax error') ||
    lower.includes('postgresql') ||
    lower.includes('invalid input syntax') ||
    lower.includes('22p02') ||
    lower.includes('42703') ||
    lower.includes('42501') ||
    lower.includes('23505') ||
    lower.includes('23503') ||
    lower.includes('grant ') ||
    lower.includes('column ') ||
    lower.includes('relation ') ||
    lower.includes('table ') ||
    lower.includes('pg_')
  ) {
    return fallback;
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('timeout')) {
    return 'تعذّر الاتصال بالشبكة حالياً؛ تحقق من اتصالك ثم أعد المحاولة.';
  }

  return msg;
}

export function computeSessionScorePct(row: {
  score_pct?: unknown;
  accuracy_pct?: unknown;
  correct_count?: unknown;
  total_questions?: unknown;
}): number | null {
  if (row.score_pct !== null && row.score_pct !== undefined && Number.isFinite(Number(row.score_pct))) {
    return Number(row.score_pct);
  }
  if (
    row.accuracy_pct !== null &&
    row.accuracy_pct !== undefined &&
    Number.isFinite(Number(row.accuracy_pct))
  ) {
    return Number(row.accuracy_pct);
  }
  const total = Number(row.total_questions ?? 0);
  const correct = Number(row.correct_count ?? 0);
  if (Number.isFinite(total) && total > 0 && Number.isFinite(correct)) {
    return Number(((correct / total) * 100).toFixed(2));
  }
  return null;
}