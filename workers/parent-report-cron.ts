// ============================================================================
// Cloudflare Worker: Static SPA Assets + Daily 9:00 AM KSA Parent Report Cron
// Cron: "0 6 * * *" (06:00 UTC = 09:00 AM Asia/Riyadh)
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
  WHATSAPP_API_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
}

interface ScheduledController {
  cron: string;
  scheduledTime: number;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface SubscriptionRow {
  id: string;
  user_id: string;
  parent_name: string;
  parent_whatsapp: string | null;
  parent_email: string | null;
  is_locked_by_parent: boolean;
  daily_send_hour_ksa: number;
  last_sent_at?: string | null;
}

interface AttemptRow {
  is_correct: boolean;
  time_spent_sec: number | null;
}

interface ProfileRow {
  full_name: string | null;
}

function normalizeSaudiPhone(rawPhone: string): string {
  let digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('96605') && digits.length === 13) digits = `966${digits.slice(4)}`;
  else if (digits.startsWith('05') && digits.length === 10) digits = `966${digits.slice(1)}`;
  else if (digits.startsWith('5') && digits.length === 9) digits = `966${digits}`;
  return digits.length >= 10 ? digits : '';
}

function buildDailyReportMessage(params: {
  studentName: string;
  questionsSolved: number;
  accuracyPct: number;
  studyMinutes: number;
  predictedScore: number;
}): string {
  const firstName = (params.studentName || 'طالبنا').trim().split(/\s+/)[0] || 'طالبنا';

  if (params.questionsSolved === 0) {
    return [
      `منصة الصفوة التعليمية — تذكير الطالب اليومي (9:00 صباحاً)`,
      `صباح الخير ${firstName}`,
      `- خطتك اليوم بانتظارك: ابدأ بجلسة إنقاذ سريعة لمدة 5 دقائق للحفاظ على الالتزام.`,
      `- يمكنك إيقاف هذا التذكير في أي وقت من لوحة الطالب.`,
    ].join('\n');
  }

  return [
    `منصة الصفوة التعليمية — تذكير الطالب اليومي (9:00 صباحاً)`,
    `صباح الخير ${firstName}، إليك ملخص إنجازك في آخر 24 ساعة:`,
    `- الأسئلة المحلولة: ${params.questionsSolved}`,
    `- نسبة الدقة: ${params.accuracyPct}%`,
    `- وقت التدريب: ${params.studyMinutes} دقيقة`,
    `- التقدير التدريبي: ${params.predictedScore} / 100`,
    `- واصل خطتك اليومية ومراجعة أخطائك المستحقة — يمكنك إيقاف التذكير في أي وقت.`,
  ].join('\n');
}

async function sendWhatsAppMessage(
  env: WorkerEnv,
  toPhone: string,
  body: string
): Promise<boolean> {
  if (!env.WHATSAPP_API_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    return false;
  }
  const cleanPhone = normalizeSaudiPhone(toPhone);
  if (!cleanPhone) return false;

  const res = await fetch(
    `https://graph.facebook.com/v20.0/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body },
      }),
    }
  );
  return res.ok;
}

async function sendResendEmail(
  env: WorkerEnv,
  toEmail: string,
  _studentName: string,
  body: string
): Promise<boolean> {
  if (!env.RESEND_API_KEY || !toEmail.includes('@')) {
    return false;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.RESEND_FROM_EMAIL || 'منصة الصفوة التعليمية <alsafwa.platform87@gmail.com>',
      reply_to: 'alsafwa.platform87@gmail.com',
      to: [toEmail],
      subject: `منصة الصفوة التعليمية - تذكير الطالب اليومي (9:00 AM)`,
      text: body,
    }),
  });
  return res.ok;
}

async function runDailyParentReports(env: WorkerEnv): Promise<void> {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    console.log(
      '[parent-report-cron] Skipped: configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY secrets in Cloudflare Workers to enable automated 9:00 AM KSA delivery.'
    );
    return;
  }

  const headers = {
    apikey: env.SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };

  const subsRes = await fetch(
    `${env.SUPABASE_URL}/rest/v1/parent_report_subscriptions?is_enabled=eq.true&pdpl_consent_accepted=eq.true&select=id,user_id,parent_name,parent_whatsapp,parent_email,is_locked_by_parent,daily_send_hour_ksa,last_sent_at&limit=15`,
    { headers }
  );

  if (!subsRes.ok) {
    console.error('[parent-report-cron] Failed to load subscriptions:', subsRes.status);
    return;
  }

  const subscriptions = (await subsRes.json()) as SubscriptionRow[];
  const nowMs = Date.now();
  const sinceIso = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();
  const currentHourKsa = (new Date(nowMs).getUTCHours() + 3) % 24;

  const todayIsoDate = new Date().toISOString().slice(0, 10);

  for (const sub of subscriptions) {
    void todayIsoDate;
    try {
      const existingRes = await fetch(
        `${env.SUPABASE_URL}/rest/v1/parent_report_logs?user_id=eq.${encodeURIComponent(sub.user_id)}&delivery_status=eq.sent&created_at=gte.${todayIsoDate}T00:00:00Z&select=id&limit=1`,
        { headers }
      );
      if (existingRes.ok) {
        const existingRows = (await existingRes.json()) as Array<{ id: string }>;
        if (Array.isArray(existingRows) && existingRows.length > 0) {
          continue;
        }
      }
    } catch {
      // Proceed if dedup check encounters a transient network hiccup
    }
    try {
      // Idempotency guard: skip if already sent within the last 20 hours
      if (sub.last_sent_at) {
        const lastSentMs = Date.parse(sub.last_sent_at);
        if (!Number.isNaN(lastSentMs) && nowMs - lastSentMs < 20 * 60 * 60 * 1000) {
          continue;
        }
      }

      // Respect configured KSA send hour when specified
      if (
        typeof sub.daily_send_hour_ksa === 'number' &&
        sub.daily_send_hour_ksa >= 0 &&
        sub.daily_send_hour_ksa <= 23 &&
        sub.daily_send_hour_ksa !== currentHourKsa
      ) {
        continue;
      }

      const [attemptsRes, profileRes] = await Promise.all([
        fetch(
          `${env.SUPABASE_URL}/rest/v1/question_attempts?user_id=eq.${sub.user_id}&created_at=gte.${encodeURIComponent(sinceIso)}&select=is_correct,time_spent_sec`,
          { headers }
        ),
        fetch(
          `${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${sub.user_id}&select=full_name&limit=1`,
          { headers }
        ),
      ]);

      const attempts = attemptsRes.ok ? ((await attemptsRes.json()) as AttemptRow[]) : [];
      const profiles = profileRes.ok ? ((await profileRes.json()) as ProfileRow[]) : [];
      const studentName = profiles[0]?.full_name?.trim() || 'طالبنا';

      const questionsSolved = attempts.length;
      const correctCount = attempts.filter((a) => a.is_correct).length;
      const accuracyPct =
        questionsSolved > 0 ? Math.round((correctCount / questionsSolved) * 100) : 0;
      const totalSec = attempts.reduce((sum, a) => sum + Number(a.time_spent_sec ?? 45), 0);
      const studyMinutes = Math.max(0, Math.round(totalSec / 60));
      const predictedScore =
        questionsSolved > 0 ? Math.min(99, Math.max(0, Math.round(accuracyPct * 0.96))) : 0;

      const messageBody = buildDailyReportMessage({
        studentName,
        questionsSolved,
        accuracyPct,
        studyMinutes,
        predictedScore,
      });

      let deliveryStatus = 'prepared';
      let deliveryChannel = sub.parent_whatsapp ? 'whatsapp' : 'email';

      if (sub.parent_whatsapp) {
        const sentWa = await sendWhatsAppMessage(env, sub.parent_whatsapp, messageBody);
        if (sentWa) {
          deliveryStatus = 'sent';
          deliveryChannel = 'whatsapp';
        }
      }

      if (deliveryStatus !== 'sent' && sub.parent_email) {
        const sentEmail = await sendResendEmail(env, sub.parent_email, studentName, messageBody);
        if (sentEmail) {
          deliveryStatus = 'sent';
          deliveryChannel = 'email';
        }
      }

      await fetch(`${env.SUPABASE_URL}/rest/v1/parent_report_logs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          subscription_id: sub.id,
          user_id: sub.user_id,
          exam_slug: 'gat',
          period_hours: 24,
          questions_solved: questionsSolved,
          accuracy_pct: accuracyPct,
          study_minutes: studyMinutes,
          predicted_score: predictedScore,
          message_body: messageBody,
          delivery_channel: deliveryChannel,
          delivery_status: deliveryStatus,
        }),
      });

      await fetch(
        `${env.SUPABASE_URL}/rest/v1/parent_report_subscriptions?id=eq.${sub.id}`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({
            last_sent_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }),
        }
      );
    } catch (err) {
      console.error(`[parent-report-cron] Error processing user ${sub.user_id}:`, err);
      const errorDetail = err instanceof Error ? err.message : String(err);
      try {
        await fetch(`${env.SUPABASE_URL}/rest/v1/parent_report_logs`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            subscription_id: sub.id,
            user_id: sub.user_id,
            exam_slug: 'gat',
            period_hours: 24,
            questions_solved: 0,
            accuracy_pct: 0,
            study_minutes: 0,
            predicted_score: 0,
            message_body: `Failed to process daily report: ${errorDetail}`.slice(0, 1000),
            delivery_channel: sub.parent_whatsapp ? 'whatsapp' : 'email',
            delivery_status: 'failed',
          }),
        });
      } catch (logErr) {
        console.error(
          `[parent-report-cron] Failed to record error log for user ${sub.user_id}:`,
          logErr
        );
      }
    }
  }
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
  if (VALID_SPA_ROUTES.has(normalized)) {
    return true;
  }
  // Support dynamic public parent report links (/report/:token)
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

  async scheduled(
    _controller: ScheduledController,
    env: WorkerEnv,
    ctx: ExecutionContext
  ): Promise<void> {
    ctx.waitUntil(runDailyParentReports(env));
  },
};

