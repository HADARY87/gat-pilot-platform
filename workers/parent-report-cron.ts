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

function buildDailyReportMessage(params: {
  parentName: string;
  studentName: string;
  questionsSolved: number;
  accuracyPct: number;
  studyMinutes: number;
  predictedScore: number;
}): string {
  const greeting = params.parentName ? `السلام عليكم ${params.parentName}،` : 'السلام عليكم ولي الأمر الفاضل،';

  if (params.questionsSolved === 0) {
    return [
      greeting,
      `ملخص آخر 24 ساعة للطالب (${params.studentName}):`,
      `• لم يُسجَّل نشاط تدريبي خلال آخر 24 ساعة.`,
      `• تذكير لطيف: جلسة إنقاذ سريعة لمدة 5 دقائق اليوم تحافظ على استمرارية الطالب وحماسه بإذن الله.`,
      `— التقرير التلقائي اليومي (9:00 صباحاً بتوقيت السعودية)`,
    ].join('\n');
  }

  return [
    greeting,
    `ملخص إنجاز آخر 24 ساعة للطالب (${params.studentName}):`,
    `• الأسئلة المحلولة: ${params.questionsSolved} سؤالاً`,
    `• نسبة الدقة: ${params.accuracyPct}%`,
    `• وقت التدريب: ${params.studyMinutes} دقيقة`,
    `• التقدير التدريبي المتوقع: ${params.predictedScore} / 100`,
    `— التقرير التلقائي اليومي (9:00 صباحاً بتوقيت السعودية)`,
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
  const cleanPhone = toPhone.replace(/\D/g, '');
  if (cleanPhone.length < 9) return false;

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
      from: env.RESEND_FROM_EMAIL || 'reports@gat-pilot.sa',
      to: [toEmail],
      subject: `التقرير اليومي لولي الأمر (آخر 24 ساعة) — ${studentName}`,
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
    `${env.SUPABASE_URL}/rest/v1/parent_report_subscriptions?is_locked_by_parent=eq.true&select=*`,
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
          `${env.SUPABASE_URL}/rest/v1/attempts?user_id=eq.${sub.user_id}&created_at=gte.${encodeURIComponent(sinceIso)}&select=is_correct,time_spent_sec`,
          { headers }
        ),
        fetch(
          `${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${sub.user_id}&select=full_name&limit=1`,
          { headers }
        ),
      ]);

      const attempts = attemptsRes.ok ? ((await attemptsRes.json()) as AttemptRow[]) : [];
      const profiles = profileRes.ok ? ((await profileRes.json()) as ProfileRow[]) : [];
      const studentName = profiles[0]?.full_name?.trim() || 'الطالب';

      const questionsSolved = attempts.length;
      const correctCount = attempts.filter((a) => a.is_correct).length;
      const accuracyPct =
        questionsSolved > 0 ? Math.round((correctCount / questionsSolved) * 100) : 0;
      const totalSec = attempts.reduce((sum, a) => sum + Number(a.time_spent_sec ?? 45), 0);
      const studyMinutes = Math.max(0, Math.round(totalSec / 60));
      const predictedScore =
        questionsSolved > 0 ? Math.min(99, Math.max(40, Math.round(accuracyPct * 0.96))) : 0;

      const messageBody = buildDailyReportMessage({
        parentName: sub.parent_name,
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

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const response = await env.ASSETS.fetch(request);
    const url = new URL(request.url);
    const contentType = response.headers.get('content-type') || '';
    const isHtmlOrSw =
      contentType.includes('text/html') ||
      url.pathname === '/' ||
      url.pathname === '/index.html' ||
      url.pathname === '/sw.js' ||
      url.pathname === '/registerSW.js';

    if (!isHtmlOrSw) {
      return response;
    }

    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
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
