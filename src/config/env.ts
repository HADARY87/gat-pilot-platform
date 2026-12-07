// ============================================================================
// Validated Vite Environment Configuration (Safe Non-Crashing Bootstrap)
// ============================================================================

export interface AppEnv {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
  readonly mediaBaseUrl: string;
  readonly appBaseUrl: string;
}

export interface EnvValidationResult {
  readonly isValid: boolean;
  readonly issues: readonly string[];
}

const NON_ASCII_PATTERN = /[^\x20-\x7E]/;

function validateUrl(
  key: keyof ImportMetaEnv,
  rawValue: unknown,
  fallback?: string
): { value: string; issue: string | null } {
  const candidate =
    typeof rawValue === 'string' && rawValue.trim().length > 0
      ? rawValue.trim()
      : fallback ?? '';

  if (!candidate) {
    return {
      value: fallback ?? 'https://placeholder.invalid',
      issue: `المتغير ${key} مفقود أو فارغ في ملف .env.local.`,
    };
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        value: fallback ?? 'https://placeholder.invalid',
        issue: `المتغير ${key} يجب أن يبدأ بـ http:// أو https://.`,
      };
    }
    if (candidate.includes('your-project-id')) {
      return {
        value: candidate.replace(/\/+$/, ''),
        issue: `المتغير ${key} ما يزال يحتوي على رابط مؤقت؛ يرجى استبداله برابط مشروعك في Supabase.`,
      };
    }
    return { value: candidate.replace(/\/+$/, ''), issue: null };
  } catch {
    return {
      value: fallback ?? 'https://placeholder.invalid',
      issue: `قيمة المتغير ${key} ليست رابطاً صحيحاً (${candidate}).`,
    };
  }
}

function validateSupabaseKey(rawValue: unknown): { value: string; issue: string | null } {
  const trimmed = typeof rawValue === 'string' ? rawValue.trim() : '';

  if (!trimmed) {
    return {
      value: 'missing-supabase-anon-key',
      issue:
        'المتغير VITE_SUPABASE_ANON_KEY فارغ أو مفقود في ملف .env.local. يرجى لصق مفتاح Supabase العام (يبدأ بـ sb_publishable_).',
    };
  }

  if (
    NON_ASCII_PATTERN.test(trimmed) ||
    trimmed.includes('الصق_هنا') ||
    trimmed.includes('your-supabase')
  ) {
    return {
      value: 'placeholder-supabase-anon-key',
      issue:
        'المتغير VITE_SUPABASE_ANON_KEY في ملف .env.local ما يزال يحتوي على نص مؤقت وليس مفتاحاً حقيقياً (يجب أن يبدأ بـ sb_publishable_ أو eyJ...).',
    };
  }

  const looksValidPrefix =
    trimmed.startsWith('sb_publishable_') || trimmed.startsWith('eyJ');

  if (!looksValidPrefix) {
    return {
      value: trimmed,
      issue:
        'صيغة VITE_SUPABASE_ANON_KEY غير مألوفة؛ تأكد من نسخ مفتاح Publishable Key الذي يبدأ بـ sb_publishable_ من لوحة Supabase.',
    };
  }

  return { value: trimmed, issue: null };
}

const defaultOrigin =
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'https://alsafwa-platform.alsafwa-platform.workers.dev';

const rawMediaUrl =
  typeof import.meta.env.VITE_MEDIA_BASE_URL === 'string' &&
  !import.meta.env.VITE_MEDIA_BASE_URL.includes('pub-placeholder') &&
  !import.meta.env.VITE_MEDIA_BASE_URL.includes('placeholder.invalid')
    ? import.meta.env.VITE_MEDIA_BASE_URL
    : '';

const supabaseUrlCheck = validateUrl('VITE_SUPABASE_URL', import.meta.env.VITE_SUPABASE_URL);
const supabaseKeyCheck = validateSupabaseKey(import.meta.env.VITE_SUPABASE_ANON_KEY);
const mediaUrlCheck = validateUrl(
  'VITE_MEDIA_BASE_URL',
  rawMediaUrl,
  `${defaultOrigin}/media`
);
const appUrlCheck = validateUrl(
  'VITE_APP_BASE_URL',
  import.meta.env.VITE_APP_BASE_URL,
  defaultOrigin
);

const issues: string[] = [
  supabaseUrlCheck.issue,
  supabaseKeyCheck.issue,
  mediaUrlCheck.issue,
  appUrlCheck.issue,
].filter((msg): msg is string => Boolean(msg));

export const envValidation: EnvValidationResult = Object.freeze({
  isValid: issues.length === 0,
  issues: Object.freeze(issues),
});

export const env: AppEnv = Object.freeze({
  supabaseUrl: supabaseUrlCheck.value,
  supabaseAnonKey: supabaseKeyCheck.value,
  mediaBaseUrl: mediaUrlCheck.value,
  appBaseUrl: appUrlCheck.value,
});
