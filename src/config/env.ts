// ============================================================================
// Validated Vite Environment Configuration
// ============================================================================

export interface AppEnv {
  readonly supabaseUrl: string;
  readonly supabaseAnonKey: string;
  readonly mediaBaseUrl: string;
  readonly appBaseUrl: string;
}

function readRequiredString(key: keyof ImportMetaEnv): string {
  const rawValue = import.meta.env[key];
  const trimmed = typeof rawValue === 'string' ? rawValue.trim() : '';

  if (!trimmed) {
    throw new Error(
      `[Config Error] Missing required environment variable "${key}". Check your .env.local file.`
    );
  }

  return trimmed;
}

function normalizeBaseUrl(key: keyof ImportMetaEnv, fallback?: string): string {
  const rawValue = import.meta.env[key];
  const candidate =
    typeof rawValue === 'string' && rawValue.trim().length > 0
      ? rawValue.trim()
      : fallback ?? '';

  if (!candidate) {
    throw new Error(
      `[Config Error] Missing required URL environment variable "${key}". Check your .env.local file.`
    );
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new Error(
      `[Config Error] Environment variable "${key}" must be a valid http(s) URL. Received: "${candidate}".`
    );
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(
      `[Config Error] Environment variable "${key}" must start with http:// or https://.`
    );
  }

  return candidate.replace(/\/+$/, '');
}

const defaultOrigin =
  typeof window !== 'undefined' && window.location?.origin
    ? window.location.origin
    : 'http://localhost:5173';

export const env: AppEnv = Object.freeze({
  supabaseUrl: normalizeBaseUrl('VITE_SUPABASE_URL'),
  supabaseAnonKey: readRequiredString('VITE_SUPABASE_ANON_KEY'),
  mediaBaseUrl: normalizeBaseUrl('VITE_MEDIA_BASE_URL'),
  appBaseUrl: normalizeBaseUrl('VITE_APP_BASE_URL', defaultOrigin),
});
