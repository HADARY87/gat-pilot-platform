// ============================================================================
// Safe Database Error Translation & Quiz Session Score Helpers
// Prevents exposing raw PostgreSQL / PostgREST error messages to students.
// Technical details are logged to console only.
// ============================================================================

export type DbErrorKind =
  | 'auth'
  | 'permission'
  | 'subscription'
  | 'network'
  | 'validation'
  | 'technical'
  | 'unknown';

export interface ClassifiedDbError {
  kind: DbErrorKind;
  message: string;
  shouldRedirectToLogin: boolean;
  isSubscriptionLocked: boolean;
}

export class PracticeRpcError extends Error {
  readonly kind: DbErrorKind;
  readonly code?: string;

  constructor(message: string, kind: DbErrorKind, code?: string) {
    super(message);
    this.name = 'PracticeRpcError';
    this.kind = kind;
    this.code = code;
  }
}

const TECHNICAL_DB_ERROR_RE =
  /(?:pgrst\d*|schema cache|does not exist|could not find|violates|duplicate key|null value|syntax error|invalid input|operator does not exist|postgresql|postgrest|supabase|row-level security|\brls\b|permission denied|insufficient_privilege|\bgrant\b|\brevoke\b|\balter\b|\bselect\b|\binsert\b|\bupdate\b|\bdelete\b|\bpublic\.|\bauth\.|\bpg_|\bcolumn\b|\brelation\b|\btable\b|\bfunction\b|\bconstraint\b|\btrigger\b|\benum\b|\bhint:|\bdetail:|\bcontext:|\bline\s+\d+:|\b(?:42p01|42703|42501|42883|22p02|22001|23502|23503|23505|23514|p0001)\b)/i;

const VALIDATION_ERROR_RE =
  /(?:invalid|validation|check constraint|22p02|23514|23502|bad request|\b400\b|must be|required field)/i;

const NETWORK_ERROR_RE =
  /(?:network|failed to fetch|fetch failed|timeout|timed out|econnrefused|enotfound|offline|networkerror)/i;

const ARABIC_CHAR_RE = /[\u0600-\u06FF]/;

export function classifyDbError(
  rawMessage: string | null | undefined,
  fallback = 'حدث خطأ مؤقت أثناء الاتصال بالخادم؛ يرجى إعادة المحاولة.'
): ClassifiedDbError {
  const msg = String(rawMessage ?? '').trim();
  if (!msg) {
    return {
      kind: 'unknown',
      message: fallback,
      shouldRedirectToLogin: false,
      isSubscriptionLocked: false,
    };
  }

  const lower = msg.toLowerCase();

  if (lower.includes('active subscription required')) {
    return {
      kind: 'subscription',
      message: 'هذا الوضع يتطلب اشتراكاً نشطاً. يمكنك تفعيل كود الاشتراك من لوحة الطالب.',
      shouldRedirectToLogin: false,
      isSubscriptionLocked: true,
    };
  }
  if (
    lower.includes('unauthorized') ||
    lower.includes('jwt') ||
    lower.includes('not authenticated') ||
    lower.includes('auth session missing') ||
    lower.includes('401') ||
    lower.includes('session expired') ||
    lower.includes('يرجى تسجيل الدخول')
  ) {
    console.error('[DB Auth Error]', msg);
    return {
      kind: 'auth',
      message: 'انتهت جلسة تسجيل الدخول أو أنك غير مسجل الدخول؛ يرجى تسجيل الدخول للمتابعة.',
      shouldRedirectToLogin: true,
      isSubscriptionLocked: false,
    };
  }
  if (
    lower.includes('403') ||
    lower.includes('forbidden') ||
    lower.includes('permission denied') ||
    lower.includes('not allowed') ||
    lower.includes('row-level security') ||
    lower.includes('42501') ||
    lower.includes('قيود الصلاحيات')
  ) {
    console.error('[DB Permission Error]', msg);
    return {
      kind: 'permission',
      message: 'لا تملك صلاحية الوصول إلى هذه الجلسة؛ تأكد من تسجيل الدخول وصلاحية اشتراكك ثم أعد المحاولة.',
      shouldRedirectToLogin: false,
      isSubscriptionLocked: true,
    };
  }
  if (NETWORK_ERROR_RE.test(msg)) {
    console.error('[DB Network Error]', msg);
    return {
      kind: 'network',
      message: 'تعذّر الاتصال بالشبكة حالياً؛ تحقق من اتصالك ثم أعد المحاولة.',
      shouldRedirectToLogin: false,
      isSubscriptionLocked: false,
    };
  }
  if (VALIDATION_ERROR_RE.test(msg)) {
    console.error('[DB Validation Error]', msg);
    return {
      kind: 'validation',
      message: 'بيانات الطلب غير مكتملة أو غير صالحة؛ حدّث الصفحة وحاول مرة أخرى.',
      shouldRedirectToLogin: false,
      isSubscriptionLocked: false,
    };
  }
  if (TECHNICAL_DB_ERROR_RE.test(msg)) {
    console.error('[DB Technical Error]', msg);
    return {
      kind: 'technical',
      message: fallback,
      shouldRedirectToLogin: false,
      isSubscriptionLocked: false,
    };
  }

  // Never leak untranslated raw English backend/DB strings into the student UI
  if (!ARABIC_CHAR_RE.test(msg)) {
    console.error('[DB Untranslated Error]', msg);
    return {
      kind: 'unknown',
      message: fallback,
      shouldRedirectToLogin: false,
      isSubscriptionLocked: false,
    };
  }

  return {
    kind: lower.includes('اشتراكاً نشطاً') || lower.includes('للمشتركين') ? 'subscription' : 'unknown',
    message: msg,
    shouldRedirectToLogin: false,
    isSubscriptionLocked: lower.includes('اشتراكاً نشطاً') || lower.includes('للمشتركين'),
  };
}

export function translateDbErrorToArabic(
  rawMessage: string | null | undefined,
  fallback = 'حدث خطأ مؤقت أثناء الاتصال بالخادم؛ يرجى إعادة المحاولة.'
): string {
  return classifyDbError(rawMessage, fallback).message;
}

export function computeSessionScorePct(row: {
  score_pct?: unknown;
  accuracy_pct?: unknown;
  correct_count?: unknown;
  total_questions?: unknown;
}): number | null {
  const total = Number(row.total_questions ?? 0);
  const correct = Number(row.correct_count ?? 0);
  if (Number.isFinite(total) && total > 0 && Number.isFinite(correct) && correct >= 0) {
    return Number(((correct / total) * 100).toFixed(2));
  }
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
  return null;
}
