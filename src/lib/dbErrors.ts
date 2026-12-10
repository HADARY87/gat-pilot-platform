// ============================================================================
// Safe Database Error Translation & Quiz Session Score Helpers
// Prevents exposing raw PostgreSQL / PostgREST error messages to students.
// Technical details are logged to console only.
// ============================================================================

const TECHNICAL_DB_ERROR_RE =
  /(?:pgrst\d*|schema cache|does not exist|could not find|violates|duplicate key|null value|syntax error|invalid input|operator does not exist|postgresql|postgrest|supabase|row-level security|\brls\b|permission denied|insufficient_privilege|\bgrant\b|\brevoke\b|\balter\b|\bselect\b|\binsert\b|\bupdate\b|\bdelete\b|\bpublic\.|\bauth\.|\bpg_|\bcolumn\b|\brelation\b|\btable\b|\bfunction\b|\bconstraint\b|\btrigger\b|\benum\b|\bhint:|\bdetail:|\bcontext:|\bline\s+\d+:|\b(?:42p01|42703|42501|42883|22p02|22001|23502|23503|23505|23514|p0001)\b)/i;

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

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
    console.error('[DB Permission Error]', msg);
    return 'تعذّر الوصول بسبب قيود الصلاحيات؛ تأكد من تسجيل الدخول أو صلاحية الاشتراك ثم أعد المحاولة.';
  }
  if (lower.includes('unauthorized') || lower.includes('jwt') || lower.includes('session')) {
    console.error('[DB Auth Error]', msg);
    return 'انتهت جلسة تسجيل الدخول؛ يرجى تسجيل الدخول مرة أخرى.';
  }
  if (TECHNICAL_DB_ERROR_RE.test(msg)) {
    console.error('[DB Technical Error]', msg);
    return fallback;
  }
  if (lower.includes('network') || lower.includes('failed to fetch') || lower.includes('timeout')) {
    console.error('[DB Network Error]', msg);
    return 'تعذّر الاتصال بالشبكة حالياً؛ تحقق من اتصالك ثم أعد المحاولة.';
  }

  // Never leak untranslated raw English backend/DB strings into the student UI
  if (!ARABIC_CHAR_RE.test(msg)) {
    console.error('[DB Untranslated Error]', msg);
    return fallback;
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