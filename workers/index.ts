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
  SUPABASE_SERVICE_ROLE_KEY?: string;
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
  return VALID_SPA_ROUTES.has(normalized);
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

function buildContentSecurityPolicy(scriptNonce?: string): string {
  const scriptSrc = scriptNonce
    ? `script-src 'self' 'nonce-${scriptNonce}' https://challenges.cloudflare.com`
    : "script-src 'self' https://challenges.cloudflare.com";
  return [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob: https://nujlcdpzzcxpsoaculfk.supabase.co https://*.r2.dev",
    "media-src 'self' blob: https://*.r2.dev",
    "frame-src https://challenges.cloudflare.com",
    "connect-src 'self' https://nujlcdpzzcxpsoaculfk.supabase.co wss://nujlcdpzzcxpsoaculfk.supabase.co https://*.r2.dev https://challenges.cloudflare.com",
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

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const __reqUrl = new URL(request.url);
    if (__reqUrl.hostname === 'gat-pilot-platform.em-karem87.workers.dev') {
      __reqUrl.protocol = 'https:';
      __reqUrl.hostname = 'alsafwa-platform.alsafwa-platform.workers.dev';
      return Response.redirect(__reqUrl.toString(), 301);
    }
    const url = new URL(request.url);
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
      const key = url.pathname.replace(/^\/media\/+/, '');
      if (!key || key.includes('..') || !ALLOWED_MEDIA_EXT_RE.test(key)) {
        return buildNotFoundResponse(request, url.pathname);
      }
      const r2Url = `https://pub-e5a38e70269e406893e6500fa83a298e.r2.dev/${key}`;
      const upstreamReqHeaders = new Headers();
      const rangeHeader = request.headers.get('range');
      if (rangeHeader) {
        upstreamReqHeaders.set('Range', rangeHeader);
      }
      const ifNoneMatch = request.headers.get('if-none-match');
      if (ifNoneMatch) {
        upstreamReqHeaders.set('If-None-Match', ifNoneMatch);
      }

      const upstream = await fetch(r2Url, {
        method: request.method,
        headers: upstreamReqHeaders,
      });

      const headers = new Headers(upstream.headers);
      if (upstream.status !== 304) {
        headers.set('Content-Type', guessMediaContentType(key));
      }
      headers.set('Accept-Ranges', 'bytes');
      headers.set('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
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
      if ((request.method === 'GET' || request.method === 'HEAD') && isValidSpaRoute(url.pathname)) {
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

