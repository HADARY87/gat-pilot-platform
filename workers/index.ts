// ============================================================================
// Cloudflare Worker: Static SPA Assets + Media Proxy + Security Headers
// ============================================================================

import { handleMoyasarPaymentVerification } from './payment-webhook';

interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetFetcher;
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  SUPABASE_ANON_KEY?: string;
  VITE_SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  MOYASAR_SECRET_KEY?: string;
  MOYASAR_WEBHOOK_SECRET?: string;
}

const VALID_SPA_ROUTES = new Set<string>([
  '/',
  '/diagnostic',
  '/pricing',
  '/privacy',
  '/guarantee',
  '/report',
  '/login',
  '/register',
  '/onboarding',
  '/dashboard',
  '/practice',
  '/practice/diagnostic',
  '/practice/daily-plan',
  '/mistakes',
  '/practice/mistakes',
  '/practice/cbt',
  '/cbt',
  '/practice/sprint',
  '/skills',
  '/admin',
]);

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.replace(/\/+$/, '');
  }
  return pathname || '/';
}

function isValidSpaRoute(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  if (VALID_SPA_ROUTES.has(normalized)) {
    return true;
  }
  if (/^\/skills\/[^/]+$/.test(normalized)) {
    return true;
  }
  if (/^\/report\/[^/]+$/.test(normalized)) {
    return true;
  }
  return false;
}

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

const R2_PUBLIC_ORIGIN = 'https://pub-e5a38e70269e406893e6500fa83a298e.r2.dev';

function buildContentSecurityPolicy(scriptNonce?: string): string {
  const scriptSrc = scriptNonce
    ? `script-src 'self' 'nonce-${scriptNonce}' https://challenges.cloudflare.com`
    : "script-src 'self' https://challenges.cloudflare.com";
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    `img-src 'self' data: blob: https://nujlcdpzzcxpsoaculfk.supabase.co ${R2_PUBLIC_ORIGIN}`,
    `media-src 'self' blob: ${R2_PUBLIC_ORIGIN}`,
    "frame-src https://challenges.cloudflare.com",
    `connect-src 'self' https://nujlcdpzzcxpsoaculfk.supabase.co wss://nujlcdpzzcxpsoaculfk.supabase.co ${R2_PUBLIC_ORIGIN} https://challenges.cloudflare.com`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ].join('; ');
}

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function applySecurityHeaders(headers: Headers, scriptNonce?: string): void {
  for (const [key, value] of Object.entries(BASE_SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  headers.set('Content-Security-Policy', buildContentSecurityPolicy(scriptNonce));
}

function injectScriptNonce(html: string, nonce: string): string {
  return html.replace(/<script(\s|>)/gi, `<script nonce="${nonce}"$1`);
}

function buildNotFoundResponse(request: Request, pathname: string): Response {
  const headers = new Headers();
  applySecurityHeaders(headers);
  headers.set('Cache-Control', 'no-store');

  const accept = request.headers.get('accept') || '';
  const looksLikeAssetFile = /\.[a-z0-9]{1,8}$/i.test(pathname);
  const wantsHtml = accept.includes('text/html') && !looksLikeAssetFile;

  if (!wantsHtml) {
    headers.set('Content-Type', 'text/plain; charset=utf-8');
    return new Response(request.method === 'HEAD' ? null : '404 Not Found', {
      status: 404,
      statusText: 'Not Found',
      headers,
    });
  }

  headers.set('Content-Type', 'text/html; charset=utf-8');
  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>404 — الصفحة غير موجودة | منصة الصفوة التعليمية</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #F8FAFC; color: #0F172A; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; }
      .card { max-width: 440px; width: 100%; background: #FFFFFF; border: 1px solid #E2E8F0; border-radius: 20px; padding: 32px; text-align: center; box-shadow: 0 12px 32px rgba(15, 23, 42, 0.06); }
      .code { font-size: 48px; font-weight: 800; color: #059669; margin: 0 0 8px; direction: ltr; }
      h1 { font-size: 20px; margin: 0 0 10px; }
      p { font-size: 14px; color: #475569; line-height: 1.7; margin: 0 0 24px; }
      a { display: inline-block; background: #059669; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; padding: 10px 22px; border-radius: 12px; }
      a:hover { background: #047857; }
    </style>
  </head>
  <body>
    <main class="card">
      <div class="code">404</div>
      <h1>الصفحة غير موجودة</h1>
      <p>الرابط الذي طلبته غير متوفر أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية لمتابعة تدريبك.</p>
      <a href="/">العودة إلى الرئيسية</a>
    </main>
  </body>
</html>`;

  return new Response(request.method === 'HEAD' ? null : html, {
    status: 404,
    statusText: 'Not Found',
    headers,
  });
}

const ALLOWED_MEDIA_EXT_RE = /\.(?:svg|png|jpe?g|webp|mp3|mp4|m4a|wav)$/i;

function guessMediaContentType(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith('.svg')) return 'image/svg+xml; charset=utf-8';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  return 'application/octet-stream';
}

function resolveMediaCacheControl(key: string): string {
  const lower = key.toLowerCase();
  if (
    lower.endsWith('.mp3') ||
    lower.endsWith('.m4a') ||
    lower.endsWith('.wav') ||
    lower.endsWith('.mp4')
  ) {
    return 'public, max-age=300, must-revalidate';
  }
  if (
    lower.endsWith('.svg') ||
    lower.endsWith('.png') ||
    lower.endsWith('.jpg') ||
    lower.endsWith('.jpeg') ||
    lower.endsWith('.webp')
  ) {
    return 'public, max-age=31536000, immutable';
  }
  return 'public, max-age=86400, stale-while-revalidate=604800';
}

function parseByteRangeHeader(
  rangeHeader: string
): { valid: true; start: number; end: number | null; normalized: string } | { valid: false } {
  const match = /^bytes=(\d+)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) {
    return { valid: false };
  }
  const start = Number(match[1]);
  const end = match[2] !== '' ? Number(match[2]) : null;
  if (!Number.isSafeInteger(start) || start < 0) {
    return { valid: false };
  }
  if (end !== null && (!Number.isSafeInteger(end) || end < start)) {
    return { valid: false };
  }
  return {
    valid: true,
    start,
    end,
    normalized: end !== null ? `bytes=${start}-${end}` : `bytes=${start}-`,
  };
}

function buildRangeNotSatisfiableResponse(contentRange = 'bytes */*'): Response {
  const headers = new Headers({
    'Content-Range': contentRange,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'no-store',
  });
  applySecurityHeaders(headers);
  return new Response('Range Not Satisfiable', {
    status: 416,
    statusText: 'Range Not Satisfiable',
    headers,
  });
}

const FALLBACK_LOGIN_WINDOW_MS = 15 * 60 * 1000;
const FALLBACK_LOGIN_MAX_ATTEMPTS = 8;
const FALLBACK_RESET_WINDOW_MS = 5 * 60 * 1000;
const FALLBACK_RESET_MAX_ATTEMPTS = 15;
const fallbackLoginAttempts = new Map<string, { count: number; resetAt: number }>();
const fallbackResetAttempts = new Map<string, { count: number; resetAt: number }>();

function checkScopedRateLimit(
  store: Map<string, { count: number; resetAt: number }>,
  clientIp: string,
  normalizedEmail: string,
  windowMs: number,
  maxAttempts: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (store.size > 2000) {
    for (const [k, entry] of store.entries()) {
      if (entry.resetAt <= now) {
        store.delete(k);
      }
    }
  }

  const key = `${clientIp}::${normalizedEmail}`;
  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= maxAttempts) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

async function parseJsonObject(request: Request): Promise<Record<string, unknown> | Response> {
  if (request.method !== 'POST') {
    return jsonNoStoreResponse({ error: 'Method Not Allowed' }, 405, { Allow: 'POST' });
  }
  let parsedBody: unknown;
  try {
    parsedBody = await request.json();
  } catch {
    return jsonNoStoreResponse({ error: 'Invalid request payload' }, 400);
  }
  if (!parsedBody || typeof parsedBody !== 'object') {
    return jsonNoStoreResponse({ error: 'Invalid request payload' }, 400);
  }
  return parsedBody as Record<string, unknown>;
}

function jsonNoStoreResponse(body: unknown, status: number, extraHeaders?: Record<string, string>): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  applySecurityHeaders(headers);
  return new Response(JSON.stringify(body), { status, headers });
}

function deriveSupabaseUrlFromServiceRoleJwt(jwt: string): string {
  const trimmed = jwt.trim();
  if (!trimmed) return '';
  const parts = trimmed.split('.');
  if (parts.length !== 3 || !parts[1]) return '';
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as { ref?: unknown };
    if (typeof payload.ref === 'string' && /^[a-z0-9]{10,40}$/i.test(payload.ref)) {
      return `https://${payload.ref}.supabase.co`;
    }
  } catch {
    // Ignore malformed JWT
  }
  return '';
}

// Public project URL (non-secret; already present in the CSP). Used only as a last resort.
const DEFAULT_SUPABASE_PROJECT_URL = 'https://nujlcdpzzcxpsoaculfk.supabase.co';

function readEnvString(env: WorkerEnv, names: readonly string[]): string {
  const bag = env as unknown as Record<string, unknown>;
  for (const name of names) {
    const value = bag[name];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
}

const SERVICE_ROLE_KEY_NAMES = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_KEY',
  'SUPABASE_SECRET_KEY',
  'SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_ROLE',
] as const;

const ANON_KEY_NAMES = [
  'SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
] as const;

function resolveServiceRoleKey(env: WorkerEnv): string {
  return readEnvString(env, SERVICE_ROLE_KEY_NAMES);
}

function resolveAnonKey(env: WorkerEnv): string {
  return readEnvString(env, ANON_KEY_NAMES);
}

function buildSupabaseKeyHeaders(key: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: key,
  };
  if (key.split('.').length === 3) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function resolveServerSupabaseUrl(env: WorkerEnv): string {
  const direct = readEnvString(env, ['SUPABASE_URL', 'VITE_SUPABASE_URL']).replace(/\/+$/, '');
  if (/^https:\/\//i.test(direct)) return direct;
  const derived = deriveSupabaseUrlFromServiceRoleJwt(resolveServiceRoleKey(env));
  if (derived) return derived;
  return DEFAULT_SUPABASE_PROJECT_URL;
}

async function handleFallbackLogin(request: Request, env: WorkerEnv): Promise<Response> {
  const bodyOrError = await parseJsonObject(request);
  if (bodyOrError instanceof Response) return bodyOrError;

  const rawEmail = bodyOrError.email;
  const rawPassword = bodyOrError.password;
  if (typeof rawEmail !== 'string' || typeof rawPassword !== 'string') {
    return jsonNoStoreResponse({ error: 'Email and password are required' }, 400);
  }

  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || rawPassword.length === 0) {
    return jsonNoStoreResponse({ error: 'Valid email and password are required' }, 400);
  }

  const rate = checkScopedRateLimit(
    fallbackLoginAttempts,
    getClientIp(request),
    normalizedEmail,
    FALLBACK_LOGIN_WINDOW_MS,
    FALLBACK_LOGIN_MAX_ATTEMPTS
  );
  if (!rate.allowed) {
    return jsonNoStoreResponse(
      { error: 'Too many login attempts. Please try again later.' },
      429,
      { 'Retry-After': String(rate.retryAfterSec) }
    );
  }

  const supabaseUrl = resolveServerSupabaseUrl(env);
  const supabaseKey = resolveServiceRoleKey(env) || resolveAnonKey(env);
  if (!supabaseKey) {
    return jsonNoStoreResponse(
      { error: 'Authentication service unavailable', code: 'server_auth_key_missing' },
      503
    );
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: buildSupabaseKeyHeaders(supabaseKey),
      body: JSON.stringify({
        email: normalizedEmail,
        password: rawPassword,
      }),
    });
  } catch {
    return jsonNoStoreResponse({ error: 'Authentication service unreachable' }, 502);
  }

  let upstreamData: Record<string, unknown> | null;
  try {
    upstreamData = (await upstreamRes.json()) as Record<string, unknown>;
  } catch {
    upstreamData = null;
  }

  if (!upstreamRes.ok || !upstreamData) {
    const rawMsg = String(
      upstreamData?.error_description || upstreamData?.msg || upstreamData?.error || ''
    );
    const lower = rawMsg.toLowerCase();
    if (lower.includes('invalid login credentials') || lower.includes('invalid_grant')) {
      return jsonNoStoreResponse({ error: 'Invalid login credentials' }, 401);
    }
    if (lower.includes('email not confirmed')) {
      return jsonNoStoreResponse({ error: 'Email not confirmed' }, 400);
    }
    if (lower.includes('captcha')) {
      return jsonNoStoreResponse({ error: 'captcha protection: request disallowed' }, 403);
    }
    return jsonNoStoreResponse({ error: 'Authentication failed' }, upstreamRes.status >= 400 ? upstreamRes.status : 401);
  }

  if (
    typeof upstreamData.access_token !== 'string' ||
    typeof upstreamData.refresh_token !== 'string' ||
    !upstreamData.user ||
    typeof upstreamData.user !== 'object'
  ) {
    return jsonNoStoreResponse({ error: 'Authentication failed' }, 502);
  }

  return jsonNoStoreResponse(
    {
      access_token: upstreamData.access_token,
      refresh_token: upstreamData.refresh_token,
      expires_in: upstreamData.expires_in,
      token_type: upstreamData.token_type,
      user: upstreamData.user,
    },
    200
  );
}

const ALLOWED_APP_ORIGINS = new Set<string>([
  'https://alsafwa-platform.alsafwa-platform.workers.dev',
]);

function resolveSafeResetRedirectTo(rawRedirectTo: unknown, requestOrigin: string): string | undefined {
  if (typeof rawRedirectTo !== 'string') return undefined;
  const trimmed = rawRedirectTo.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return undefined;
    }
    if (parsed.origin === requestOrigin || ALLOWED_APP_ORIGINS.has(parsed.origin)) {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

async function handleFallbackResetPassword(request: Request, env: WorkerEnv): Promise<Response> {
  const bodyOrError = await parseJsonObject(request);
  if (bodyOrError instanceof Response) return bodyOrError;

  const rawEmail = bodyOrError.email;
  const rawRedirectTo = bodyOrError.redirectTo;
  if (typeof rawEmail !== 'string') {
    return jsonNoStoreResponse({ error: 'Valid email is required' }, 400);
  }

  const normalizedEmail = rawEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    return jsonNoStoreResponse({ error: 'Valid email is required' }, 400);
  }

  const rate = checkScopedRateLimit(
    fallbackResetAttempts,
    getClientIp(request),
    normalizedEmail,
    FALLBACK_RESET_WINDOW_MS,
    FALLBACK_RESET_MAX_ATTEMPTS
  );
  if (!rate.allowed) {
    return jsonNoStoreResponse(
      { error: 'Too many requests. Please try again later.' },
      429,
      { 'Retry-After': String(rate.retryAfterSec) }
    );
  }

  const requestOrigin = new URL(request.url).origin;
  const safeRedirectTo = resolveSafeResetRedirectTo(rawRedirectTo, requestOrigin);

  const supabaseUrl = resolveServerSupabaseUrl(env);
  const anonKey = resolveAnonKey(env);
  if (!anonKey) {
    return jsonNoStoreResponse(
      { error: 'Password recovery service unavailable', code: 'server_auth_key_missing' },
      503
    );
  }

  // Use the endpoint that requests email delivery. Generating an admin link does not send it.
  const recoveryUrl = new URL(`${supabaseUrl}/auth/v1/recover`);
  if (safeRedirectTo) recoveryUrl.searchParams.set('redirect_to', safeRedirectTo);
  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(recoveryUrl.toString(), {
      method: 'POST',
      headers: buildSupabaseKeyHeaders(anonKey),
      body: JSON.stringify({ email: normalizedEmail }),
    });
  } catch {
    return jsonNoStoreResponse(
      { error: 'Password recovery service unreachable', code: 'upstream_unreachable' },
      502
    );
  }

  if (!upstreamRes.ok) {
    const data = (await upstreamRes.json().catch(() => null)) as Record<string, unknown> | null;
    const lower = String(data?.error_description || data?.msg || data?.message || data?.error || '').toLowerCase();
    if (upstreamRes.status === 429 || lower.includes('rate limit') || lower.includes('too many')) {
      return jsonNoStoreResponse({ error: 'Too many requests. Please try again later.' }, 429);
    }
    if (lower.includes('captcha')) {
      return jsonNoStoreResponse({ error: 'captcha protection: request disallowed' }, 403);
    }
    if (data?.code === 'user_not_found' || lower.includes('user not found') || lower.includes('email not found')) {
      // Keep the response identical to successful requests to avoid disclosing account existence.
      return jsonNoStoreResponse({ ok: true }, 200);
    }
    if (upstreamRes.status === 401 || upstreamRes.status === 403) {
      return jsonNoStoreResponse(
        { error: 'Password recovery service unavailable', code: 'server_anon_key_rejected' },
        503
      );
    }
    if (upstreamRes.status >= 500) {
      return jsonNoStoreResponse(
        { error: 'Password recovery service unreachable', code: 'upstream_error' },
        502
      );
    }
    return jsonNoStoreResponse({ error: 'Unable to process password recovery request' }, 400);
  }

  return jsonNoStoreResponse({ ok: true }, 200);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parseGeminiJsonPayload(rawText: string): Record<string, unknown> | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === 'object') {
      return parsed[0] as Record<string, unknown>;
    }
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, unknown>;
    }
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        const sliced = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
        if (sliced && typeof sliced === 'object') {
          return sliced as Record<string, unknown>;
        }
      } catch {
        return null;
      }
    }
  }
  return null;
}


// ----------------------------------------------------------------------------
// STEP content factory: set-based generation specs + shared helpers.
// Mirrors FACTORY_SET_SPECS in src/services/aiMediaService.ts (the service
// re-validates every gate before insert; the Worker only shapes generation).
// ----------------------------------------------------------------------------

type FactorySetKind =
  | 'listening_dialogue'
  | 'listening_lecture'
  | 'listening_announcement'
  | 'reading_set';

interface FactorySetSpec {
  durationSec: [number, number] | null;
  questionCount: [number, number];
  stimulusWords: [number, number];
  batchPrefix: 'STEP-LF' | 'STEP-RD';
  stimulusLabel: string;
}

const FACTORY_SET_SPECS: Record<FactorySetKind, FactorySetSpec> = {
  listening_dialogue: {
    durationSec: [40, 60],
    questionCount: [3, 4],
    stimulusWords: [90, 150],
    batchPrefix: 'STEP-LF',
    stimulusLabel: 'a natural two-speaker dialogue (label turns "Man:" / "Woman:" or names)',
  },
  listening_lecture: {
    durationSec: [60, 120],
    questionCount: [4, 5],
    stimulusWords: [130, 300],
    batchPrefix: 'STEP-LF',
    stimulusLabel: 'a short academic lecture/talk by one speaker',
  },
  listening_announcement: {
    durationSec: [30, 50],
    questionCount: [2, 3],
    stimulusWords: [65, 125],
    batchPrefix: 'STEP-LF',
    stimulusLabel: 'a public announcement (airport, campus, event, service notice)',
  },
  reading_set: {
    durationSec: null,
    questionCount: [4, 5],
    stimulusWords: [180, 320],
    batchPrefix: 'STEP-RD',
    stimulusLabel: 'one self-contained reading passage',
  },
};

function isFactorySetKind(value: unknown): value is FactorySetKind {
  return (
    value === 'listening_dialogue' ||
    value === 'listening_lecture' ||
    value === 'listening_announcement' ||
    value === 'reading_set'
  );
}

/** STEP bundle weights: Reading 40 / Grammar 30 / Listening 20 / Compositional 10. */
function stepBundleWeight(sectionSlug: string, setKind: FactorySetKind | null): string {
  const slug = sectionSlug.toLowerCase();
  if (setKind === 'reading_set' || slug.includes('reading')) return 'Reading (40% of STEP)';
  if (setKind !== null || slug.includes('listening')) return 'Listening (20% of STEP)';
  if (slug.includes('grammar') || slug.includes('structure')) return 'Grammar (30% of STEP)';
  if (slug.includes('composition') || slug.includes('analysis')) {
    return 'Compositional Analysis (10% of STEP)';
  }
  return 'STEP general';
}

function makeFactorySetCode(batchPrefix: string): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(36).padStart(2, '0'))
    .join('')
    .toUpperCase()
    .slice(0, 6);
  return `${batchPrefix}-${Date.now().toString(36).toUpperCase()}${rand}`;
}

/** Same normalization + FNV-1a hash as the client service / importer. */
function factoryContentHash(
  stem: string,
  optionA: string,
  optionB: string,
  optionC: string,
  optionD: string
): string {
  const normalize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[^\p{L}\p{N}\s]/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const normalized = [stem, optionA, optionB, optionC, optionD].map(normalize).join('|');
  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `q_${(hash >>> 0).toString(16).padStart(8, '0')}_${normalized.length}`;
}

interface FactorySharedStimulus {
  listening_script: string | null;
  passage_text: string | null;
  audio_url: string | null;
  batch_label: string | null;
}

/** Normalizes one generated question, forcing the shared set stimulus onto it. */
function normalizeFactoryQuestion(
  raw: Record<string, unknown>,
  shared: FactorySharedStimulus,
  difficultyLevel: number,
  questionType: string
): Record<string, unknown> {
  const stem = String(raw.stem_ar ?? '');
  const optionA = String(raw.option_a ?? '');
  const optionB = String(raw.option_b ?? '');
  const optionC = String(raw.option_c ?? '');
  const optionD = String(raw.option_d ?? '');
  return {
    stem_ar: stem,
    passage_text:
      shared.passage_text ??
      (raw.passage_text && raw.passage_text !== 'null' ? String(raw.passage_text) : null),
    listening_script:
      shared.listening_script ??
      (raw.listening_script && raw.listening_script !== 'null'
        ? String(raw.listening_script)
        : null),
    audio_url: shared.audio_url,
    batch_label: shared.batch_label,
    content_hash: factoryContentHash(stem, optionA, optionB, optionC, optionD),
    option_a: optionA,
    option_b: optionB,
    option_c: optionC,
    option_d: optionD,
    correct_option: String(raw.correct_option ?? 'A'),
    difficulty_level: difficultyLevel,
    question_type: questionType,
    explanation_ar: String(raw.explanation_ar ?? ''),
    quick_trick_ar: String(raw.quick_trick_ar ?? ''),
    distractor_explanations:
      raw.distractor_explanations && typeof raw.distractor_explanations === 'object'
        ? raw.distractor_explanations
        : {},
  };
}

async function handleAdminGenerateReplacementQuestion(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  const bodyOrError = await parseJsonObject(request);
  if (bodyOrError instanceof Response) return bodyOrError;

  const authHeader = request.headers.get('authorization') || '';
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const userJwt = bearerMatch?.[1]?.trim() || '';
  if (!userJwt) {
    return jsonNoStoreResponse({ error: 'Unauthorized: missing Bearer token' }, 401);
  }

  const supabaseUrl = resolveServerSupabaseUrl(env);
  const serviceRoleKey = resolveServiceRoleKey(env);
  const anonKey = resolveAnonKey(env);
  if (!serviceRoleKey) {
    return jsonNoStoreResponse(
      { error: 'Server configuration missing SUPABASE_SERVICE_ROLE_KEY' },
      500
    );
  }

  // 1. Verify authenticated user via Supabase Auth
  let userId: string;
  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey || serviceRoleKey,
        Authorization: `Bearer ${userJwt}`,
      },
    });
    if (!userRes.ok) {
      return jsonNoStoreResponse({ error: 'Unauthorized: invalid or expired session' }, 401);
    }
    const userJson = (await userRes.json()) as { id?: unknown };
    userId = typeof userJson?.id === 'string' ? userJson.id.trim() : '';
    if (!userId) {
      return jsonNoStoreResponse({ error: 'Unauthorized: user not found' }, 401);
    }
  } catch {
    return jsonNoStoreResponse({ error: 'Failed to verify session with Supabase Auth' }, 500);
  }

  // 2. Confirm admin authorization via public.is_admin RPC
  try {
    const adminCheckRes = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
      method: 'POST',
      headers: buildSupabaseKeyHeaders(serviceRoleKey),
      body: JSON.stringify({ p_user_id: userId }),
    });
    if (!adminCheckRes.ok) {
      return jsonNoStoreResponse({ error: 'Failed to verify admin authorization' }, 500);
    }
    const isAdmin = (await adminCheckRes.json()) as unknown;
    if (isAdmin !== true) {
      return jsonNoStoreResponse({ error: 'Forbidden: admin access required' }, 403);
    }
  } catch {
    return jsonNoStoreResponse({ error: 'Failed to verify admin authorization' }, 500);
  }

  // 3. Validate slot parameters
  const examId = typeof bodyOrError.exam_id === 'string' ? bodyOrError.exam_id.trim() : '';
  const sectionId = typeof bodyOrError.section_id === 'string' ? bodyOrError.section_id.trim() : '';
  const skillId = typeof bodyOrError.skill_id === 'string' ? bodyOrError.skill_id.trim() : '';
  const rawDifficulty = Number(bodyOrError.difficulty_level ?? 2);
  const difficultyLevel: 1 | 2 | 3 = rawDifficulty === 1 ? 1 : rawDifficulty === 3 ? 3 : 2;
  const questionType =
    typeof bodyOrError.question_type === 'string' && bodyOrError.question_type.trim()
      ? bodyOrError.question_type.trim()
      : 'mcq';

  // Set-based generation (STEP long-form listening / reading sets). Absent or
  // mode != 'set' keeps the original single-question behaviour.
  const isSetMode = bodyOrError.mode === 'set';
  const setKind: FactorySetKind | null = isFactorySetKind(bodyOrError.set_kind)
    ? bodyOrError.set_kind
    : null;
  if (isSetMode && !setKind) {
    return jsonNoStoreResponse(
      {
        error:
          'mode=set requires set_kind: listening_dialogue | listening_lecture | listening_announcement | reading_set',
      },
      400
    );
  }

  if (!UUID_RE.test(examId) || !UUID_RE.test(sectionId) || !UUID_RE.test(skillId)) {
    return jsonNoStoreResponse(
      { error: 'Valid exam_id, section_id, and skill_id UUIDs are required' },
      400
    );
  }

  const geminiApiKey = readEnvString(env, ['GEMINI_API_KEY']);
  if (!geminiApiKey) {
    return jsonNoStoreResponse(
      { error: 'GEMINI_API_KEY is not configured on Worker' },
      500
    );
  }

  // 4. Fetch exam / section / skill context & sample stems from Supabase
  const adminHeaders = buildSupabaseKeyHeaders(serviceRoleKey);
  const fetchRest = async (path: string) => {
    const res = await fetch(`${supabaseUrl}/rest/v1/${path}`, {
      method: 'GET',
      headers: adminHeaders,
    });
    if (!res.ok) return [];
    const json = (await res.json().catch(() => [])) as unknown;
    return Array.isArray(json) ? (json as Record<string, unknown>[]) : [];
  };

  const [examRows, sectionRows, skillRows, sampleRows] = await Promise.all([
    fetchRest(`exams?id=eq.${examId}&select=id,slug,title_ar&limit=1`),
    fetchRest(`sections?id=eq.${sectionId}&select=id,slug,title_ar&limit=1`),
    fetchRest(`skills?id=eq.${skillId}&select=id,slug,title_ar,axis_ar&limit=1`),
    fetchRest(
      `questions?skill_id=eq.${skillId}&is_published=eq.true&select=stem_ar,question_type,difficulty_level&limit=2`
    ),
  ]);

  const examInfo = examRows[0];
  const sectionInfo = sectionRows[0];
  const skillInfo = skillRows[0];
  if (!examInfo || !sectionInfo || !skillInfo) {
    return jsonNoStoreResponse({ error: 'Target exam, section, or skill not found' }, 400);
  }

  const examSlug = String(examInfo.slug ?? 'gat').toLowerCase();
  const difficultyLabel = difficultyLevel === 1 ? 'Easy (1)' : difficultyLevel === 3 ? 'Hard (3)' : 'Medium (2)';
  const sampleText =
    sampleRows.length > 0
      ? sampleRows
          .map((s, idx) => `Example ${idx + 1}: ${String(s.stem_ar ?? '').slice(0, 220)}`)
          .join('\n')
      : 'No sample available.';

  const sectionSlug = String(sectionInfo.slug ?? '');
  const bundleWeight = stepBundleWeight(sectionSlug, setKind);
  const setSpec = setKind ? FACTORY_SET_SPECS[setKind] : null;
  const isListeningSet = setKind !== null && setKind !== 'reading_set';
  const batchLabel = setSpec ? makeFactorySetCode(setSpec.batchPrefix) : null;
  // Listening audio is produced later from the script; until then the set
  // carries this clearly-non-real placeholder, which blocks publishing.
  const todoAudioUrl =
    isListeningSet && batchLabel ? `TODO://step-audio/${batchLabel}.mp3` : null;

  const sharedRules = `Strict Quality Rules:
1. STEP level: CEFR A2-B2 style, natural exam English for stem, options, passage and script; NEVER place a leading "?" or "." at the start of an English sentence. Exactly ONE defensible correct answer; the 3 distractors plausible and of similar length to the correct option; never refer to unseen material.
2. All 4 options (option_a, option_b, option_c, option_d) MUST be distinct, plausible, and non-empty.
3. "correct_option" MUST be exactly one of "A", "B", "C", or "D", and MUST strictly match the correct option text. Vary the correct letter across questions: no letter may be correct for more than 60% of a set, and never the same letter for every question.
4. "distractor_explanations" MUST contain concise Arabic explanations for ALL 3 incorrect options (keys from A/B/C/D excluding correct_option), each naming the trap. NEVER write "صحيح" or "correct" inside distractor_explanations.
5. Provide a clear Arabic "explanation_ar" and a concise 1-line Arabic "quick_trick_ar" for every question.`;

  const questionJsonShape = `{
      "stem_ar": "...",
      "option_a": "...",
      "option_b": "...",
      "option_c": "...",
      "option_d": "...",
      "correct_option": "A",
      "explanation_ar": "...",
      "quick_trick_ar": "...",
      "distractor_explanations": { "B": "...", "C": "...", "D": "..." }
    }`;

  const prompt =
    setSpec && setKind
      ? `You are a senior Saudi assessment item writer for STEP (Standardized Test of English Proficiency), bundle: ${bundleWeight}.
Generate ONE complete ${setKind.replace(/_/g, ' ')} set matching this exact slot:
- Exam: ${String(examInfo.title_ar ?? '')} (slug: ${examSlug})
- Section: ${String(sectionInfo.title_ar ?? '')} (slug: ${sectionSlug})
- Skill: ${String(skillInfo.title_ar ?? '')} (slug: ${String(skillInfo.slug ?? '')}, axis: ${String(skillInfo.axis_ar ?? '')})
- Difficulty Level: ${difficultyLabel}

Set requirements:
- Write ${setSpec.stimulusLabel} of ${setSpec.stimulusWords[0]}-${setSpec.stimulusWords[1]} words${
          setSpec.durationSec
            ? `, sized for ${setSpec.durationSec[0]}-${setSpec.durationSec[1]} seconds of natural speech (about 130-150 words per minute)`
            : ''
        }. Count the words before answering; stay inside the range.
- Write ${setSpec.questionCount[0]}-${setSpec.questionCount[1]} questions, ALL answerable only from that single shared ${
          isListeningSet ? 'listening script' : 'passage'
        }.
${
  isListeningSet
    ? '- Mix question types: main idea/gist, specific detail, and inference from what was said. Do not ask about anything not stated or clearly implied in the script.'
    : '- Spread question types: main idea, specific detail, inference, vocabulary-in-context, and pronoun/reference.'
}
- Every question shares the identical ${isListeningSet ? 'listening_script' : 'passage_text'}; put it ONCE at the top level, not inside each question.

Style reference from existing published items in this skill:
${sampleText}

${sharedRules}

Return ONLY a valid JSON object with these exact keys:
{
  "${isListeningSet ? 'listening_script' : 'passage_text'}": "...",
  "questions": [
    ${questionJsonShape}
  ]
}`
      : `You are a senior Saudi assessment item writer for ${String(examInfo.title_ar ?? examSlug.toUpperCase())} (${examSlug.toUpperCase()})${examSlug === 'step' ? `, bundle: ${bundleWeight}` : ''}.
Generate EXACTLY ONE high-quality replacement question matching this exact slot:
- Exam: ${String(examInfo.title_ar ?? '')} (slug: ${examSlug})
- Section: ${String(sectionInfo.title_ar ?? '')} (slug: ${sectionSlug})
- Skill: ${String(skillInfo.title_ar ?? '')} (slug: ${String(skillInfo.slug ?? '')}, axis: ${String(skillInfo.axis_ar ?? '')})
- Difficulty Level: ${difficultyLabel}
- Question Type: ${questionType}

Style reference from existing published items in this skill:
${sampleText}

${sharedRules}
6. For STEP Reading/Inference questions, ALWAYS include a complete self-contained "passage_text" of 150-220 words; never refer to a missing passage. For STEP Listening questions, ALWAYS include a self-contained "listening_script" of 90-150 words (a 40-60 second dialogue or talk) and make the question answerable only from that script; set "passage_text" to null. For other STEP bundles set both to null.
7. For GAT / Tahsili questions: write clear Saudi assessment Arabic with KaTeX $...$ math formatting where needed, and set "passage_text"/"listening_script" to null unless the item truly needs one. If question_type is "comparison", include "القيمة الأولى" and "القيمة الثانية" clearly in stem_ar and standard comparison options.

Return ONLY a valid JSON object with these exact keys:
{
  "stem_ar": "...",
  "passage_text": null,
  "listening_script": null,
  "option_a": "...",
  "option_b": "...",
  "option_c": "...",
  "option_d": "...",
  "correct_option": "A",
  "difficulty_level": ${difficultyLevel},
  "question_type": "${questionType}",
  "explanation_ar": "...",
  "quick_trick_ar": "...",
  "distractor_explanations": {
    "B": "...",
    "C": "...",
    "D": "..."
  }
}`;


  const configuredModel = readEnvString(env, ['GEMINI_MODEL']);
  const primaryModel =
    configuredModel && configuredModel.toLowerCase() !== 'gemini-2.0-flash'
      ? configuredModel
      : 'gemini-3.8-flash';
  const models = Array.from(new Set([primaryModel, 'gemini-3.5-flash-lite']));

  let generatedObj: Record<string, unknown> | null = null;
  let lastUpstreamErr = 'Gemini generation failed';

  for (const model of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ role: 'user', parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.65,
                responseMimeType: 'application/json',
              },
            }),
          }
        );

        if (!geminiRes.ok) {
          const errBody = await geminiRes.text().catch(() => '');
          lastUpstreamErr = `Gemini ${model} HTTP ${geminiRes.status}: ${errBody.slice(0, 200)}`;
          if ((geminiRes.status === 503 || geminiRes.status === 429) && attempt === 0) {
            await new Promise((resolve) => setTimeout(resolve, 450));
            continue;
          }
          break;
        }

        const geminiJson = (await geminiRes.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const parsed = parseGeminiJsonPayload(rawText);
        if (parsed) {
          generatedObj = parsed;
          break;
        }
        lastUpstreamErr = `Gemini ${model} returned unparseable JSON`;
        break;
      } catch (err) {
        lastUpstreamErr = err instanceof Error ? err.message : String(err);
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 450));
          continue;
        }
      }
    }
    if (generatedObj) {
      break;
    }
  }

  if (!generatedObj) {
    return jsonNoStoreResponse({ error: lastUpstreamErr }, 500);
  }

  if (setSpec && setKind && batchLabel) {
    const shared: FactorySharedStimulus = {
      listening_script:
        isListeningSet && generatedObj.listening_script
          ? String(generatedObj.listening_script).trim()
          : null,
      passage_text:
        !isListeningSet && generatedObj.passage_text
          ? String(generatedObj.passage_text).trim()
          : null,
      audio_url: todoAudioUrl,
      batch_label: batchLabel,
    };
    const rawQuestions = Array.isArray(generatedObj.questions)
      ? (generatedObj.questions as Record<string, unknown>[])
      : [];
    return jsonNoStoreResponse(
      {
        set: {
          set_kind: setKind,
          batch_label: batchLabel,
          listening_script: shared.listening_script,
          passage_text: shared.passage_text,
          audio_url: shared.audio_url,
        },
        questions: rawQuestions.map((raw) =>
          normalizeFactoryQuestion(raw, shared, difficultyLevel, questionType)
        ),
      },
      200
    );
  }

  // Single-question mode. A listening item gets its own batch_label and the
  // TODO audio placeholder so it, too, cannot publish before real audio.
  const singleScript =
    generatedObj.listening_script && generatedObj.listening_script !== 'null'
      ? String(generatedObj.listening_script).trim()
      : null;
  const singleBatchLabel = singleScript ? makeFactorySetCode('STEP-LF') : null;
  return jsonNoStoreResponse(
    {
      question: normalizeFactoryQuestion(
        generatedObj,
        {
          listening_script: singleScript,
          passage_text: null,
          audio_url: singleBatchLabel
            ? `TODO://step-audio/${singleBatchLabel}.mp3`
            : null,
          batch_label: singleBatchLabel,
        },
        difficultyLevel,
        questionType
      ),
    },
    200
  );
}

function buildArchiveDeleteError(
  step: string,
  status: number,
  error: string,
  detail?: string
): Response {
  const safeStatus = status >= 400 && status < 600 ? status : 500;
  const safeDetail = detail ? detail.slice(0, 240) : undefined;
  console.error(
    JSON.stringify({
      fn: 'handleAdminArchiveAndDeleteUser',
      step,
      status: safeStatus,
      error,
      ...(safeDetail ? { detail: safeDetail } : {}),
    })
  );
  return jsonNoStoreResponse(
    {
      error,
      step,
      status: safeStatus,
      ...(safeDetail ? { detail: safeDetail } : {}),
    },
    safeStatus
  );
}

async function handleAdminArchiveAndDeleteUser(
  request: Request,
  env: WorkerEnv
): Promise<Response> {
  const bodyOrError = await parseJsonObject(request);
  if (bodyOrError instanceof Response) return bodyOrError;

  const authHeader = request.headers.get('authorization') || '';
  const bearerMatch = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const userJwt = bearerMatch?.[1]?.trim() || '';
  if (!userJwt) {
    return buildArchiveDeleteError('auth_header', 401, 'Unauthorized: missing Bearer token');
  }

  const rawIdentifier =
    typeof bodyOrError.identifier === 'string' ? bodyOrError.identifier.trim() : '';
  if (!rawIdentifier) {
    return buildArchiveDeleteError('validate_input', 400, 'User identifier or email is required');
  }

  const supabaseUrl = resolveServerSupabaseUrl(env);
  const serviceRoleKey = resolveServiceRoleKey(env);
  const anonKey = resolveAnonKey(env);
  if (!serviceRoleKey) {
    return buildArchiveDeleteError(
      'env_config',
      500,
      'Server configuration missing SUPABASE_SERVICE_ROLE_KEY'
    );
  }

  const adminAuthHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
  };

  let callerId: string;
  try {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: anonKey || serviceRoleKey,
        Authorization: `Bearer ${userJwt}`,
      },
    });
    if (!userRes.ok) {
      const detail = await userRes.text().catch(() => '');
      return buildArchiveDeleteError(
        'verify_session',
        401,
        'Unauthorized: invalid session',
        detail
      );
    }
    const userJson = (await userRes.json()) as { id?: unknown };
    callerId = typeof userJson?.id === 'string' ? userJson.id.trim() : '';
    if (!callerId) {
      return buildArchiveDeleteError('verify_session', 401, 'Unauthorized: user not found');
    }
  } catch (err) {
    return buildArchiveDeleteError(
      'verify_session',
      500,
      'Failed to verify session',
      err instanceof Error ? err.message : String(err)
    );
  }

  // Confirm admin authorization cleanly across differing rpc/is_admin signatures or profiles.role fallback
  let isCallerAdmin: boolean | null = null;
  let lastAuthCheckStatus = 500;
  let lastAuthCheckDetail = '';

  try {
    const rpcWithIdRes = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
      method: 'POST',
      headers: adminAuthHeaders,
      body: JSON.stringify({ p_user_id: callerId }),
    });
    if (rpcWithIdRes.ok) {
      const val = (await rpcWithIdRes.json().catch(() => null)) as unknown;
      if (typeof val === 'boolean') {
        isCallerAdmin = val;
      }
    } else {
      lastAuthCheckStatus = rpcWithIdRes.status;
      lastAuthCheckDetail = await rpcWithIdRes.text().catch(() => '');
    }

    if (isCallerAdmin === null) {
      const rpcNoArgsRes = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey || serviceRoleKey,
          Authorization: `Bearer ${userJwt}`,
        },
        body: JSON.stringify({}),
      });
      if (rpcNoArgsRes.ok) {
        const val = (await rpcNoArgsRes.json().catch(() => null)) as unknown;
        if (typeof val === 'boolean') {
          isCallerAdmin = val;
        }
      } else {
        lastAuthCheckStatus = rpcNoArgsRes.status;
        lastAuthCheckDetail = await rpcNoArgsRes.text().catch(() => '');
      }
    }

    if (isCallerAdmin === null) {
      let profCheckRes = await fetch(
        `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(callerId)}&select=id,role,is_active&limit=1`,
        { method: 'GET', headers: adminAuthHeaders }
      );
      if (!profCheckRes.ok && profCheckRes.status === 400) {
        profCheckRes = await fetch(
          `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(callerId)}&select=id,role&limit=1`,
          { method: 'GET', headers: adminAuthHeaders }
        );
      }
      if (profCheckRes.ok) {
        const rows = (await profCheckRes.json().catch(() => [])) as Array<{
          role?: string;
          is_active?: boolean | null;
        }>;
        const row = rows[0];
        const callerRole = String(row?.role ?? '').trim().toLowerCase();
        isCallerAdmin =
          (callerRole === 'admin' || callerRole === 'super_admin') &&
          row?.is_active !== false;
      } else {
        lastAuthCheckStatus = profCheckRes.status;
        lastAuthCheckDetail = await profCheckRes.text().catch(() => '');
      }
    }
  } catch (err) {
    return buildArchiveDeleteError(
      'admin_auth',
      500,
      'Failed to verify admin permissions',
      err instanceof Error ? err.message : String(err)
    );
  }

  if (isCallerAdmin === null) {
    return buildArchiveDeleteError(
      'admin_auth',
      500,
      'Failed to verify admin permissions',
      `status=${lastAuthCheckStatus} ${lastAuthCheckDetail}`
    );
  }
  if (!isCallerAdmin) {
    return buildArchiveDeleteError('admin_auth', 403, 'Forbidden: admin access required');
  }

  let targetUserId = UUID_RE.test(rawIdentifier) ? rawIdentifier : '';
  let targetEmail = '';

  const assertNotAdminAccount = async (uid: string): Promise<Response | null> => {
    const profRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(uid)}&select=id,role&limit=1`,
      { method: 'GET', headers: adminAuthHeaders }
    );
    if (!profRes.ok) {
      const detail = await profRes.text().catch(() => '');
      return buildArchiveDeleteError(
        'check_target_profile',
        500,
        'Failed to inspect target profile role',
        detail
      );
    }
    const rows = (await profRes.json().catch(() => [])) as Array<{
      id?: string;
      role?: string;
    }>;
    const roleNorm = String(rows[0]?.role ?? '').trim().toLowerCase();
    if (roleNorm === 'admin' || roleNorm === 'super_admin') {
      return buildArchiveDeleteError(
        'protect_admin',
        403,
        'Cannot archive or delete an admin account'
      );
    }

    const authUserRes = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(uid)}`,
      { method: 'GET', headers: adminAuthHeaders }
    );
    if (authUserRes.ok) {
      const authUser = (await authUserRes.json().catch(() => ({}))) as {
        email?: string;
        app_metadata?: Record<string, unknown>;
        user_metadata?: Record<string, unknown>;
      };
      if (!targetEmail && typeof authUser?.email === 'string') {
        targetEmail = authUser.email.trim();
      }
      const metaRole = String(
        authUser?.app_metadata?.role ?? authUser?.user_metadata?.role ?? ''
      )
        .trim()
        .toLowerCase();
      if (metaRole === 'admin' || metaRole === 'super_admin') {
        return buildArchiveDeleteError(
          'protect_admin',
          403,
          'Cannot archive or delete an admin account'
        );
      }
    }
    return null;
  };

  if (!targetUserId) {
    for (let page = 1; page <= 5; page += 1) {
      const authListRes = await fetch(
        `${supabaseUrl}/auth/v1/admin/users?page=${page}&per_page=1000`,
        { method: 'GET', headers: adminAuthHeaders }
      );
      if (!authListRes.ok) {
        const detail = await authListRes.text().catch(() => '');
        return buildArchiveDeleteError(
          'lookup_auth_user',
          500,
          'Failed to query auth users by email',
          detail
        );
      }
      const authData = (await authListRes.json().catch(() => ({}))) as {
        users?: Array<{ id?: string; email?: string }>;
      };
      const users = authData.users ?? [];
      const matched = users.find(
        (u) => String(u?.email ?? '').trim().toLowerCase() === rawIdentifier.toLowerCase()
      );
      if (matched?.id) {
        targetUserId = String(matched.id).trim();
        targetEmail = String(matched.email ?? rawIdentifier).trim();
        break;
      }
      if (users.length < 1000) break;
    }
  }

  if (targetUserId) {
    const guardError = await assertNotAdminAccount(targetUserId);
    if (guardError) return guardError;
  }

  const archiveIdentifier = targetUserId || rawIdentifier;
  let rpcRes: Response;
  try {
    rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/admin_archive_and_reset_account`, {
      method: 'POST',
      headers: adminAuthHeaders,
      body: JSON.stringify({ p_identifier: archiveIdentifier }),
    });
  } catch {
    return buildArchiveDeleteError('archive_rpc', 502, 'Archive could not be confirmed; Auth account was not deleted');
  }
  if (!rpcRes.ok) {
    return buildArchiveDeleteError('archive_rpc', 502, 'Archive failed; Auth account was not deleted');
  }
  const archivePayload = (await rpcRes.json().catch(() => null)) as Record<string, unknown> | null;
  const archivedUserId = typeof archivePayload?.archived_user_id === 'string'
    ? archivePayload.archived_user_id.trim() : '';
  const archiveId = typeof archivePayload?.archive_id === 'string' ? archivePayload.archive_id.trim() : '';
  if (
    archivePayload?.ok === false || !archiveId || !UUID_RE.test(archivedUserId) ||
    (targetUserId && targetUserId.toLowerCase() !== archivedUserId.toLowerCase())
  ) {
    return buildArchiveDeleteError('archive_receipt', 502, 'Archive was not confirmed for this user; Auth account was not deleted');
  }
  targetUserId = archivedUserId;
  const guardError = await assertNotAdminAccount(targetUserId);
  if (guardError) return guardError;
  if (!targetEmail && typeof archivePayload?.email === 'string') {
    targetEmail = archivePayload.email.trim();
  }

  const delRes = await fetch(
    `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`,
    {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    }
  );
  if (!delRes.ok && delRes.status !== 404) {
    const errText = await delRes.text().catch(() => '');
    return buildArchiveDeleteError(
      'delete_auth_user',
      500,
      `Failed to remove user from Auth: ${delRes.status}`,
      errText
    );
  }

  // Verify GET /auth/v1/admin/users/{id} returns 404 so user is genuinely removed from auth.users
  const verifyRes = await fetch(
    `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`,
    {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    }
  );
  if (verifyRes.status !== 404) {
    const verifyDetail = await verifyRes.text().catch(() => '');
    return buildArchiveDeleteError(
      'verify_auth_deleted',
      500,
      `User still present or unverifiable in auth.users after DELETE (HTTP ${verifyRes.status})`,
      verifyDetail
    );
  }

  return jsonNoStoreResponse(
    {
      ok: true,
      archive_id: archiveId,
      archived_user_id: targetUserId,
      email: targetEmail || null,
      auth_user_deleted: true,
    },
    200
  );
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const __reqUrl = new URL(request.url);
    if (__reqUrl.hostname === 'gat-pilot-platform.em-karem87.workers.dev') {
      __reqUrl.protocol = 'https:';
      __reqUrl.hostname = 'alsafwa-platform.alsafwa-platform.workers.dev';
      return Response.redirect(__reqUrl.toString(), 301);
    }
    const url = new URL(request.url);
    if (url.pathname === '/api/admin/archive-and-delete-user') {
      return handleAdminArchiveAndDeleteUser(request, env);
    }
    if (url.pathname === '/api/admin/generate-replacement-question') {
      return handleAdminGenerateReplacementQuestion(request, env);
    }
    if (url.pathname === '/api/auth/fallback-login') {
      return handleFallbackLogin(request, env);
    }
    if (url.pathname === '/api/auth/fallback-reset-password') {
      return handleFallbackResetPassword(request, env);
    }
    if (url.pathname === '/api/payments/webhook') {
      const paymentRes = await handleMoyasarPaymentVerification(request, {
        SUPABASE_URL: env.SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY,
        MOYASAR_SECRET_KEY: env.MOYASAR_SECRET_KEY,
        MOYASAR_WEBHOOK_SECRET: env.MOYASAR_WEBHOOK_SECRET,
      });
      const paymentHeaders = new Headers(paymentRes.headers);
      applySecurityHeaders(paymentHeaders);
      return new Response(paymentRes.body, {
        status: paymentRes.status,
        statusText: paymentRes.statusText,
        headers: paymentHeaders,
      });
    }

    if (url.pathname.startsWith('/media/')) {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        const methodHeaders = new Headers({ Allow: 'GET, HEAD' });
        applySecurityHeaders(methodHeaders);
        return new Response('Method Not Allowed', { status: 405, headers: methodHeaders });
      }
      const rawKey = url.pathname.replace(/^\/media\/+/, '');
      const UNSAFE_PATH_RE = /(?:%2e|%2f|%5c|\\|\.\.)/i;
      if (!rawKey || UNSAFE_PATH_RE.test(rawKey)) {
        return buildNotFoundResponse(request, url.pathname);
      }

      let decodedKey: string;
      try {
        decodedKey = decodeURIComponent(rawKey);
      } catch {
        return buildNotFoundResponse(request, url.pathname);
      }

      if (
        !decodedKey ||
        decodedKey.includes('%') ||
        UNSAFE_PATH_RE.test(decodedKey) ||
        decodedKey.startsWith('/') ||
        !ALLOWED_MEDIA_EXT_RE.test(decodedKey)
      ) {
        return buildNotFoundResponse(request, url.pathname);
      }

      const key = decodedKey
        .split('/')
        .map((segment) => encodeURIComponent(segment))
        .join('/');
      const r2Url = `${R2_PUBLIC_ORIGIN}/${key}`;
      const upstreamReqHeaders = new Headers();
      const rangeHeader = request.headers.get('range');
      if (rangeHeader) {
        const parsedRange = parseByteRangeHeader(rangeHeader);
        if (!parsedRange.valid) {
          return buildRangeNotSatisfiableResponse('bytes */*');
        }
        upstreamReqHeaders.set('Range', parsedRange.normalized);
      }
      const ifNoneMatch = request.headers.get('if-none-match');
      if (ifNoneMatch) {
        upstreamReqHeaders.set('If-None-Match', ifNoneMatch);
      }

      const upstream = await fetch(r2Url, {
        method: request.method,
        headers: upstreamReqHeaders,
      });

      if (upstream.status === 416) {
        const upstreamContentRange = upstream.headers.get('content-range') || 'bytes */*';
        return buildRangeNotSatisfiableResponse(upstreamContentRange);
      }

      const headers = new Headers(upstream.headers);
      if (upstream.status !== 304) {
        headers.set('Content-Type', guessMediaContentType(key));
      }
      headers.set('Accept-Ranges', 'bytes');
      headers.set('Cache-Control', resolveMediaCacheControl(key));
      if (!headers.get('etag')) {
        const len = headers.get('content-length') || '0';
        const mod = headers.get('last-modified') || '';
        headers.set('ETag', `W/"${key.length}-${len}-${mod.length}"`);
      }
      applySecurityHeaders(headers);
      return new Response(
        request.method === 'HEAD' || upstream.status === 304 ? null : upstream.body,
        {
          status: upstream.status,
          statusText: upstream.statusText,
          headers,
        }
      );
    }

    let response = await env.ASSETS.fetch(request);

    if (response.status === 404) {
      const accept = request.headers.get('accept') || '';
      const isApiPath = url.pathname === '/api' || url.pathname.startsWith('/api/');
      const hasStaticExtension = /\.[a-z0-9]{1,8}$/i.test(url.pathname);
      const acceptsHtml = accept.includes('text/html');
      if (
        (request.method === 'GET' || request.method === 'HEAD') &&
        !isApiPath &&
        !hasStaticExtension &&
        acceptsHtml &&
        isValidSpaRoute(url.pathname)
      ) {
        const indexRequest = new Request(new URL('/index.html', url.origin), {
          method: request.method,
          headers: request.headers,
        });
        response = await env.ASSETS.fetch(indexRequest);
      } else {
        return buildNotFoundResponse(request, url.pathname);
      }
    }

    const contentType = response.headers.get('content-type') || '';
    const isHtml = contentType.includes('text/html');
    const isSw = url.pathname === '/sw.js' || url.pathname === '/registerSW.js';
    const isHtmlOrSw = isHtml || url.pathname === '/' || url.pathname === '/index.html' || isSw;

    const headers = new Headers(response.headers);
    if (isHtmlOrSw) {
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    }

    if (isHtml) {
      const nonce = generateNonce();
      applySecurityHeaders(headers, nonce);
      headers.delete('content-length');
      const body =
        request.method === 'HEAD' ? null : injectScriptNonce(await response.text(), nonce);
      return new Response(body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    }

    applySecurityHeaders(headers);

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  },
};

