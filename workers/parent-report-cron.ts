// ============================================================================
// Cloudflare Worker: Static SPA Assets + Daily 9:00 AM KSA Parent Report Cron
// Cron: "0 6 * * *" (06:00 UTC = 09:00 AM Asia/Riyadh)
// ============================================================================

interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetFetcher;
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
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
  const firstName = (params.studentName || 'ط·ط§ظ„ط¨ظ†ط§').trim().split(/\s+/)[0] || 'ط·ط§ظ„ط¨ظ†ط§';

  if (params.questionsSolved === 0) {
    return [
      `ظ…ظ†طµط© ط§ظ„طµظپظˆط© ط§ظ„طھط¹ظ„ظٹظ…ظٹط© â€” طھط°ظƒظٹط± ط§ظ„ط·ط§ظ„ط¨ ط§ظ„ظٹظˆظ…ظٹ (9:00 طµط¨ط§ط­ط§ظ‹)`,
      `طµط¨ط§ط­ ط§ظ„ط®ظٹط± ${firstName} ًں‘‹`,
      `â€¢ ط®ط·طھظƒ ط§ظ„ظٹظˆظ… ط¨ط§ظ†طھط¸ط§ط±ظƒ: ط§ط¨ط¯ط£ ط¨ط¬ظ„ط³ط© ط¥ظ†ظ‚ط§ط° ط³ط±ظٹط¹ط© ظ„ظ…ط¯ط© 5 ط¯ظ‚ط§ط¦ظ‚ ظ„طھط­ط§ظپط¸ ط¹ظ„ظ‰ ط­ظ…ط§ط³ظƒ ظˆط§ظ„طھط²ط§ظ…ظƒ.`,
      `â€¢ ظٹظ…ظƒظ†ظƒ ط¥ظٹظ‚ط§ظپ ظ‡ط°ط§ ط§ظ„طھط°ظƒظٹط± ظپظٹ ط£ظٹ ظˆظ‚طھ ظ…ظ† ظ„ظˆط­ط© ط§ظ„ط·ط§ظ„ط¨.`,
    ].join('\n');
  }

  return [
    `ظ…ظ†طµط© ط§ظ„طµظپظˆط© ط§ظ„طھط¹ظ„ظٹظ…ظٹط© â€” طھط°ظƒظٹط± ط§ظ„ط·ط§ظ„ط¨ ط§ظ„ظٹظˆظ…ظٹ (9:00 طµط¨ط§ط­ط§ظ‹)`,
    `طµط¨ط§ط­ ط§ظ„ط®ظٹط± ${firstName} ًں‘‹ ط¥ظ„ظٹظƒ ظ…ظ„ط®طµ ط¥ظ†ط¬ط§ط²ظƒ ظپظٹ ط¢ط®ط± 24 ط³ط§ط¹ط©:`,
    `â€¢ ط§ظ„ط£ط³ط¦ظ„ط© ط§ظ„ظ…ط­ظ„ظˆظ„ط©: ${params.questionsSolved} ط³ط¤ط§ظ„ط§ظ‹`,
    `â€¢ ظ†ط³ط¨ط© ط§ظ„ط¯ظ‚ط©: ${params.accuracyPct}%`,
    `â€¢ ظˆظ‚طھ ط§ظ„طھط¯ط±ظٹط¨: ${params.studyMinutes} ط¯ظ‚ظٹظ‚ط©`,
    `â€¢ ط§ظ„طھظ‚ط¯ظٹط± ط§ظ„طھط¯ط±ظٹط¨ظٹ ط§ظ„ظ…طھظˆظ‚ط¹: ${params.predictedScore} / 100`,
    `â€¢ ظˆط§طµظ„ ط®ط·طھظƒ ط§ظ„ظٹظˆظ…ظٹط© ظˆظ…ط±ط§ط¬ط¹ط© ط£ط®ط·ط§ط¦ظƒ ط§ظ„ظ…ط³طھط­ظ‚ط© â€” ظٹظ…ظƒظ†ظƒ ط¥ظٹظ‚ط§ظپ ط§ظ„طھط°ظƒظٹط± ظپظٹ ط£ظٹ ظˆظ‚طھ.`,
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
  studentName: string,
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
      from: env.RESEND_FROM_EMAIL || 'ظ…ظ†طµط© ط§ظ„طµظپظˆط© ط§ظ„طھط¹ظ„ظٹظ…ظٹط© <alsafwa.platform87@gmail.com>',
      reply_to: 'alsafwa.platform87@gmail.com',
      to: [toEmail],
      subject: `ظ…ظ†طµط© ط§ظ„طµظپظˆط© ط§ظ„طھط¹ظ„ظٹظ…ظٹط© â€” طھط°ظƒظٹط± ط§ظ„ط·ط§ظ„ط¨ ط§ظ„ظٹظˆظ…ظٹ (9:00 طµط¨ط§ط­ط§ظ‹)`,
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
    `${env.SUPABASE_URL}/rest/v1/parent_report_subscriptions?is_enabled=eq.true&pdpl_consent_accepted=eq.true&select=*`,
    { headers }
  );

  if (!subsRes.ok) {
    console.error('[parent-report-cron] Failed to load subscriptions:', subsRes.status);
    return;
  }

  const subscriptions = (await subsRes.json()) as SubscriptionRow[];
  const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  for (const sub of subscriptions) {
    try {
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
      const studentName = profiles[0]?.full_name?.trim() || 'ط·ط§ظ„ط¨ظ†ط§';

      const questionsSolved = attempts.length;
      const correctCount = attempts.filter((a) => a.is_correct).length;
      const accuracyPct =
        questionsSolved > 0 ? Math.round((correctCount / questionsSolved) * 100) : 0;
      const totalSec = attempts.reduce((sum, a) => sum + Number(a.time_spent_sec ?? 45), 0);
      const studyMinutes = Math.max(0, Math.round(totalSec / 60));
      const predictedScore =
        questionsSolved > 0 ? Math.min(99, Math.max(40, Math.round(accuracyPct * 0.96))) : 0;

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
    }
  }
}

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https://*.r2.dev https://i.ytimg.com https://*.supabase.co",
  "media-src 'self' blob: https://*.r2.dev",
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.r2.dev",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
};

function guessMediaContentType(key: string): string {
  const lower = key.toLowerCase();
  if (lower.endsWith('.svg')) return 'image/svg+xml; charset=utf-8';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.mp4')) return 'video/mp4';
  return 'application/octet-stream';
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/media/')) {
      const key = url.pathname.replace(/^\/media\/+/, '');
      if (!key) {
        return new Response('Not found', { status: 404 });
      }
      const r2Url = `https://pub-e5a38e70269e406893e6500fa83a298e.r2.dev/${key}`;
      const upstream = await fetch(r2Url, { method: request.method });
      const headers = new Headers(upstream.headers);
      headers.set('Content-Type', guessMediaContentType(key));
      headers.set('Cache-Control', 'public, max-age=3600');
      for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
        headers.set(k, v);
      }
      return new Response(request.method === 'HEAD' ? null : upstream.body, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers,
      });
    }

    const response = await env.ASSETS.fetch(request);
    const contentType = response.headers.get('content-type') || '';
    const isHtmlOrSw =
      contentType.includes('text/html') ||
      url.pathname === '/' ||
      url.pathname === '/index.html' ||
      url.pathname === '/sw.js' ||
      url.pathname === '/registerSW.js';

    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      headers.set(key, value);
    }

    if (isHtmlOrSw) {
      headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
    }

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

