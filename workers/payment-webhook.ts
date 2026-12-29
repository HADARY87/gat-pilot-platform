// ============================================================================
// Cloudflare Worker: Server-Side Moyasar Payment Verification & Webhook (S-02)
// Verifies payments authoritatively against Moyasar REST API + Supabase plans
// before activating paid subscriptions via SUPABASE_SERVICE_ROLE_KEY.
// ============================================================================

export type PaymentWebhookEnv = Record<string, string | undefined>;

interface MoyasarPaymentMetadata {
  user_id?: string;
  plan_id?: string;
  plan_tier_id?: string;
  tier_id?: string;
}

interface MoyasarPaymentSource {
  type?: string;
  company?: string;
}

interface MoyasarPaymentRecord {
  id?: string;
  status?: string;
  amount?: number;
  currency?: string;
  source?: MoyasarPaymentSource;
  metadata?: MoyasarPaymentMetadata;
}

interface WebhookRequestBody {
  id?: string;
  payment_id?: string;
  plan_id?: string;
  secret_token?: string;
  type?: string;
  data?: {
    id?: string;
    payment_id?: string;
    metadata?: MoyasarPaymentMetadata;
  };
  metadata?: MoyasarPaymentMetadata;
}

interface PlanRow {
  id: string;
  code: string;
  title_ar: string;
  duration_days: number;
  price_sar: number | string;
  is_active: boolean;
}

interface ActivationRpcResponse {
  status?: string;
  subscription_id?: string;
  plan_title_ar?: string;
  starts_at?: string;
  ends_at?: string | null;
}

const PAYMENT_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i += 1) {
    diff |= (bytesA[i] ?? 0) ^ (bytesB[i] ?? 0);
  }
  return diff === 0;
}

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://alsafwa-platform.alsafwa-platform.workers.dev',
  'https://alsafwa.edu.sa',
  'https://www.alsafwa.edu.sa',
]);

function resolveAllowedOrigin(request: Request, env?: PaymentWebhookEnv): string | null {
  const origin = (request.headers.get('origin') || '').trim();
  if (!origin) return null;

  if (DEFAULT_ALLOWED_ORIGINS.has(origin)) {
    return origin;
  }
  const extraOrigin = (env?.ALLOWED_ORIGIN || env?.APP_ORIGIN || '').trim();
  if (extraOrigin && origin === extraOrigin) {
    return origin;
  }
  // Allow localhost strictly for local development
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return origin;
  }
  return null;
}

function buildCorsHeaders(request: Request, env?: PaymentWebhookEnv): Record<string, string> {
  const allowedOrigin = resolveAllowedOrigin(request, env);
  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Moyasar-Signature',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
  };
  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }
  return headers;
}

function jsonResponse(
  request: Request,
  status: number,
  body: Record<string, unknown>,
  env?: PaymentWebhookEnv
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...buildCorsHeaders(request, env),
    },
  });
}

async function resolveAuthenticatedUserId(
  supabaseUrl: string,
  serviceRoleKey: string,
  bearerToken: string
): Promise<string | null> {
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: 'GET',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${bearerToken}`,
      },
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as { id?: string };
    return typeof payload.id === 'string' && UUID_RE.test(payload.id) ? payload.id : null;
  } catch {
    return null;
  }
}

async function fetchActivePlan(
  supabaseUrl: string,
  serviceRoleKey: string,
  planIdentifier: string
): Promise<PlanRow | null> {
  const cleanId = planIdentifier.trim();
  if (!cleanId) return null;

  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  const filter = UUID_RE.test(cleanId)
    ? `id=eq.${encodeURIComponent(cleanId)}`
    : `code=ilike.${encodeURIComponent(cleanId)}`;

  const res = await fetch(
    `${supabaseUrl}/rest/v1/plans?is_active=eq.true&${filter}&select=id,code,title_ar,duration_days,price_sar,is_active&limit=1`,
    { method: 'GET', headers }
  );

  if (!res.ok) return null;
  const rows = (await res.json()) as PlanRow[];
  return rows[0] ?? null;
}

export async function handleMoyasarPaymentVerification(
  request: Request,
  env: PaymentWebhookEnv
): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: buildCorsHeaders(request, env) });
  }

  if (request.method !== 'POST') {
    return jsonResponse(request, 405, {
      verified: false,
      activated: false,
      message_ar: 'طريقة الطلب غير مدعومة؛ يجب استخدام POST.',
    });
  }

  const moyasarSecretKey = (env.MOYASAR_SECRET_KEY ?? '').trim();
  const webhookSecret = (env.MOYASAR_WEBHOOK_SECRET ?? '').trim();
  const supabaseUrl = (env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const serviceRoleKey = (env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();

  if (!moyasarSecretKey || !supabaseUrl || !serviceRoleKey) {
    return jsonResponse(request, 503, {
      verified: false,
      activated: false,
      message_ar: 'خدمة التحقق من الدفع غير مهيأة بالكامل على الخادم حالياً.',
    });
  }

  let body: WebhookRequestBody;
  try {
    body = (await request.json()) as WebhookRequestBody;
  } catch {
    return jsonResponse(request, 400, {
      verified: false,
      activated: false,
      message_ar: 'صيغة طلب التحقق غير صالحة.',
    });
  }

  // Determine authentication mode: Moyasar Webhook (secret_token) vs. Frontend Verification (Bearer JWT)
  const providedSecret = typeof body.secret_token === 'string' ? body.secret_token.trim() : '';
  const authHeader = request.headers.get('authorization') ?? '';
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ')
    ? authHeader.slice(7).trim()
    : '';

  const isWebhookCall = providedSecret.length > 0 || Boolean(body.type && body.data);
  let authenticatedUserId: string | null = null;

  if (isWebhookCall) {
    if (!webhookSecret || !providedSecret || !timingSafeEqual(providedSecret, webhookSecret)) {
      return jsonResponse(request, 401, {
        verified: false,
        activated: false,
        message_ar: 'فشل التحقق من توقيع Webhook.',
      });
    }
  } else if (bearerToken) {
    authenticatedUserId = await resolveAuthenticatedUserId(supabaseUrl, serviceRoleKey, bearerToken);
    if (!authenticatedUserId) {
      return jsonResponse(request, 401, {
        verified: false,
        activated: false,
        message_ar: 'جلسة المستخدم غير صالحة؛ يرجى تسجيل الدخول والمحاولة مجدداً.',
      });
    }
  } else {
    return jsonResponse(request, 401, {
      verified: false,
      activated: false,
      message_ar: 'التحقق من الهوية مطلوب لإتمام عملية الدفع.',
    });
  }

  // Extract & validate payment_id format
  const rawPaymentId = (
    body.payment_id ??
    body.data?.id ??
    body.data?.payment_id ??
    body.id ??
    ''
  ).trim();

  if (!PAYMENT_ID_RE.test(rawPaymentId)) {
    return jsonResponse(request, 400, {
      verified: false,
      activated: false,
      message_ar: 'معرّف عملية الدفع غير صالح أو غير موجود.',
    });
  }

  // Fetch authoritative payment record directly from Moyasar API using HTTP Basic Auth
  const basicAuth = btoa(`${moyasarSecretKey}:`);
  let moyasarPayment: MoyasarPaymentRecord;
  try {
    const moyasarRes = await fetch(
      `https://api.moyasar.com/v1/payments/${encodeURIComponent(rawPaymentId)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Basic ${basicAuth}`,
          Accept: 'application/json',
        },
      }
    );

    if (!moyasarRes.ok) {
      return jsonResponse(request, 502, {
        verified: false,
        activated: false,
        payment_reference: rawPaymentId,
        message_ar: 'تعذّر التحقق من عملية الدفع لدى بوابة ميسّر.',
      });
    }

    moyasarPayment = (await moyasarRes.json()) as MoyasarPaymentRecord;
  } catch {
    return jsonResponse(request, 502, {
      verified: false,
      activated: false,
      payment_reference: rawPaymentId,
      message_ar: 'حدث خطأ أثناء الاتصال ببوابة الدفع للتحقق من العملية.',
    });
  }

  // Handle authoritative Moyasar refund events (`status === 'refunded'`)
  const status = String(moyasarPayment.status ?? '').toLowerCase();
  const currency = String(moyasarPayment.currency ?? '').toUpperCase();
  if (status === 'refunded') {
    const refundHeaders = {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    };
    const metaUserIdForRefund =
      typeof moyasarPayment.metadata?.user_id === 'string'
        ? moyasarPayment.metadata.user_id.trim()
        : '';

    try {
      await fetch(
        `${supabaseUrl}/rest/v1/payment_transactions?gateway_payment_id=eq.${encodeURIComponent(rawPaymentId)}`,
        {
          method: 'PATCH',
          headers: refundHeaders,
          body: JSON.stringify({ status: 'refunded' }),
        }
      );
      if (UUID_RE.test(metaUserIdForRefund)) {
        await fetch(
          `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(metaUserIdForRefund)}&status=eq.active`,
          {
            method: 'PATCH',
            headers: refundHeaders,
            body: JSON.stringify({ status: 'cancelled' }),
          }
        );
      }
    } catch (refundErr) {
      console.error('[payment-webhook] Failed to apply refund revocation:', refundErr);
    }

    return jsonResponse(request, 200, {
      verified: true,
      activated: false,
      refunded: true,
      payment_reference: rawPaymentId,
      message_ar: 'تم توثيق استرداد عملية الدفع وإلغاء الاشتراك المرتبط بها.',
    });
  }

  if (status !== 'paid' || currency !== 'SAR') {
    return jsonResponse(request, 402, {
      verified: false,
      activated: false,
      payment_reference: rawPaymentId,
      message_ar: 'عملية الدفع غير مكتملة أو غير مدفوعة بالريال السعودي.',
    });
  }

  // Extract user_id & plan_id from authoritative Moyasar metadata
  const metadata = moyasarPayment.metadata ?? {};
  const metaUserId = typeof metadata.user_id === 'string' ? metadata.user_id.trim() : '';
  const metaPlanId = String(
    metadata.plan_id ?? metadata.plan_tier_id ?? metadata.tier_id ?? body.plan_id ?? ''
  ).trim();

  if (!UUID_RE.test(metaUserId) || !metaPlanId) {
    return jsonResponse(request, 422, {
      verified: false,
      activated: false,
      payment_reference: rawPaymentId,
      message_ar: 'بيانات المستخدم أو الباقة مفقودة في تفاصيل عملية الدفع.',
    });
  }

  // If called by a logged-in student from the frontend, ensure metadata.user_id matches the caller
  if (authenticatedUserId && authenticatedUserId !== metaUserId) {
    return jsonResponse(request, 403, {
      verified: false,
      activated: false,
      payment_reference: rawPaymentId,
      message_ar: 'لا يمكن تفعيل عملية دفع لا تخص حسابك.',
    });
  }

  // Query public.plans via Supabase REST API to verify plan is active and amount matches strictly in Halalas
  const activePlan = await fetchActivePlan(supabaseUrl, serviceRoleKey, metaPlanId);
  if (!activePlan) {
    return jsonResponse(request, 422, {
      verified: false,
      activated: false,
      payment_reference: rawPaymentId,
      message_ar: 'الباقة المحددة غير موجودة أو غير مفعّلة حالياً.',
    });
  }

  const expectedAmountSar = Number(activePlan.price_sar);
  const expectedAmountHalalas = Math.round(expectedAmountSar * 100);
  const paidAmountHalalas = Number(moyasarPayment.amount ?? -1);

  if (
    !Number.isFinite(expectedAmountHalalas) ||
    expectedAmountHalalas <= 0 ||
    paidAmountHalalas !== expectedAmountHalalas
  ) {
    return jsonResponse(request, 422, {
      verified: false,
      activated: false,
      payment_reference: rawPaymentId,
      message_ar: 'قيمة الدفع لا تطابق سعر الباقة المعتمد.',
    });
  }

  const paymentMethod = String(
    moyasarPayment.source?.company ?? moyasarPayment.source?.type ?? 'card'
  ).toLowerCase();

  // Record the verified payment and its subscription in one database transaction.
  try {
    const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/activate_verified_moyasar_payment`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_user_id: metaUserId,
        p_plan_id: activePlan.id,
        p_payment_method: paymentMethod,
        p_gateway_payment_id: rawPaymentId,
        p_amount_sar: expectedAmountSar,
      }),
    });

    if (!rpcRes.ok) throw new Error(`Atomic activation RPC returned ${rpcRes.status}.`);
    const activationData = (await rpcRes.json()) as ActivationRpcResponse;
    if (
      (activationData?.status !== 'activated' && activationData?.status !== 'already_activated') ||
      !UUID_RE.test(activationData.subscription_id ?? '')
    ) {
      throw new Error('Atomic activation RPC did not confirm a linked subscription.');
    }

    return jsonResponse(request, 200, {
      verified: true,
      activated: true,
      payment_reference: rawPaymentId,
      subscription_id: activationData.subscription_id ?? null,
      plan_title_ar: activationData.plan_title_ar ?? activePlan.title_ar,
      ends_at: activationData.ends_at ?? null,
      message_ar: `تم التحقق من الدفع وتفعيل باقة «${activationData.plan_title_ar ?? activePlan.title_ar}» بنجاح.`,
    });
  } catch (err) {
    console.error('[payment-webhook] Subscription activation failed:', err);
    return jsonResponse(request, 500, {
      verified: true,
      activated: false,
      payment_reference: rawPaymentId,
      message_ar: 'تم تأكيد الدفع ولكن تعذّر تفعيل الاشتراك تلقائياً؛ يرجى التواصل مع الدعم بالرقم المرجعي.',
    });
  }
}
