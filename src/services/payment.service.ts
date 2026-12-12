// Saudi Instant Payment Gateway & Server-Verified Subscription Service
// Security: Paid subscriptions are NEVER self-activated from the browser via RPC.
// Activation occurs strictly after server-side gateway/webhook verification.
import { supabase } from '../lib/supabaseClient';

export type SaudiPaymentMethod = 'mada' | 'apple_pay' | 'tamara' | 'card';

export type PaymentVerificationStatus =
  | 'unconfigured'
  | 'pending_server_verification'
  | 'verified'
  | 'failed';

export interface InstantCheckoutInput {
  tierId: 'monthly-focus' | 'until-exam' | 'full-season';
  planId?: string;
  paymentId?: string;
  planNameAr: string;
  amountSar: number;
  method: SaudiPaymentMethod;
  customerEmail?: string | null;
}

export interface VerifyPaymentInput {
  paymentId: string;
  planId: string;
  planNameAr?: string;
}

export interface InstantCheckoutResult {
  activated: boolean;
  gatewayConfigured: boolean;
  paymentReference: string;
  planTitleAr: string;
  endsAt: string | null;
  messageAr: string;
  verificationStatus?: PaymentVerificationStatus;
  checkoutUrl?: string | null;
}

interface ServerPaymentResponse {
  activated?: boolean;
  verified?: boolean;
  payment_reference?: string;
  plan_title_ar?: string;
  ends_at?: string | null;
  checkout_url?: string | null;
  message_ar?: string;
}

const MOYASAR_KEY = String(import.meta.env.VITE_MOYASAR_PUBLISHABLE_KEY ?? '').trim();
const PAYMENT_VERIFICATION_ENDPOINT =
  String(import.meta.env.VITE_PAYMENT_VERIFICATION_ENDPOINT ?? '').trim() ||
  '/api/payments/webhook';

export function isInstantPaymentGatewayConfigured(): boolean {
  return MOYASAR_KEY.startsWith('pk_');
}

export const paymentService = {
  isConfigured(): boolean {
    return isInstantPaymentGatewayConfigured();
  },

  async verifyPayment({
    paymentId,
    planId,
    planNameAr = '',
  }: VerifyPaymentInput): Promise<InstantCheckoutResult> {
    const {
      data: { session },
      error: authError,
    } = await supabase.auth.getSession();

    if (authError || !session?.user) {
      throw new Error('يرجى تسجيل الدخول أولاً للتحقق من عملية الدفع.');
    }

    const cleanPaymentId = paymentId.trim();
    const cleanPlanId = planId.trim();

    try {
      const response = await fetch(PAYMENT_VERIFICATION_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          payment_id: cleanPaymentId,
          plan_id: cleanPlanId,
          metadata: {
            user_id: session.user.id,
            plan_id: cleanPlanId,
          },
        }),
      });

      const contentType = response.headers.get('content-type') ?? '';
      const payload = contentType.includes('application/json')
        ? ((await response.json()) as ServerPaymentResponse)
        : {};

      const isServerVerified = Boolean(response.ok && payload.verified && payload.activated);
      return {
        activated: isServerVerified,
        gatewayConfigured: isInstantPaymentGatewayConfigured(),
        paymentReference: payload.payment_reference ?? cleanPaymentId,
        planTitleAr: payload.plan_title_ar ?? planNameAr,
        endsAt: payload.ends_at ?? null,
        verificationStatus: isServerVerified ? 'verified' : 'pending_server_verification',
        checkoutUrl: payload.checkout_url ?? null,
        messageAr:
          payload.message_ar ??
          (isServerVerified
            ? `تم التحقق من الدفع وتفعيل باقة «${payload.plan_title_ar ?? planNameAr}» بنجاح.`
            : 'عملية الدفع قيد التحقق عبر الخادم؛ سيتم تفعيل الاشتراك فور تأكيد البوابة.'),
      };
    } catch {
      return {
        activated: false,
        gatewayConfigured: isInstantPaymentGatewayConfigured(),
        paymentReference: cleanPaymentId,
        planTitleAr: planNameAr,
        endsAt: null,
        verificationStatus: 'failed',
        checkoutUrl: null,
        messageAr:
          'تعذّر الاتصال بخادم التحقق من الدفع حالياً؛ يرجى المحاولة لاحقاً أو التواصل مع الدعم.',
      };
    }
  },

  async startInstantCheckout(input: InstantCheckoutInput): Promise<InstantCheckoutResult> {
    const {
      data: { session },
      error: authError,
    } = await supabase.auth.getSession();

    if (authError || !session?.user) {
      throw new Error('يرجى تسجيل الدخول أولاً لإتمام عملية الدفع.');
    }

    if (!isInstantPaymentGatewayConfigured()) {
      return {
        activated: false,
        gatewayConfigured: false,
        paymentReference: '',
        planTitleAr: input.planNameAr,
        endsAt: null,
        verificationStatus: 'unconfigured',
        checkoutUrl: null,
        messageAr:
          'بوابة الدفع المباشر قيد التهيئة حالياً؛ يمكنك التفعيل فوراً عبر كود الاشتراك من لوحة الطالب أو التواصل مع الدعم الرسمي.',
      };
    }

    const effectivePlanId = input.planId?.trim() || input.tierId;

    // If a Moyasar payment_id was returned by the gateway callback, verify it authoritatively via the server
    if (input.paymentId?.trim()) {
      return this.verifyPayment({
        paymentId: input.paymentId.trim(),
        planId: effectivePlanId,
        planNameAr: input.planNameAr,
      });
    }

    const clientRequestRef = `req_${input.method}_${Date.now()}_${session.user.id.slice(0, 8)}`;

    try {
      const response = await fetch(PAYMENT_VERIFICATION_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          payment_id: clientRequestRef,
          plan_id: effectivePlanId,
          payment_method: input.method,
          amount_sar: input.amountSar,
          customer_email: input.customerEmail ?? session.user.email ?? null,
          metadata: {
            user_id: session.user.id,
            plan_id: effectivePlanId,
          },
        }),
      });

      if (!response.ok) {
        return {
          activated: false,
          gatewayConfigured: true,
          paymentReference: clientRequestRef,
          planTitleAr: input.planNameAr,
          endsAt: null,
          verificationStatus: 'pending_server_verification',
          checkoutUrl: null,
          messageAr:
            'يتطلب تفعيل الباقة المدفوعة تحققاً آمناً عبر خادم الدفع (Webhook). يرجى إكمال التحقق عبر الخادم أو استخدام كود التفعيل من لوحة الطالب.',
        };
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        return {
          activated: false,
          gatewayConfigured: true,
          paymentReference: clientRequestRef,
          planTitleAr: input.planNameAr,
          endsAt: null,
          verificationStatus: 'pending_server_verification',
          checkoutUrl: null,
          messageAr:
            'تم استلام الطلب وهو بانتظار التحقق من بوابة الدفع عبر الخادم قبل تفعيل الاشتراك.',
        };
      }

      const payload = (await response.json()) as ServerPaymentResponse;
      const isServerVerified = Boolean(payload.verified && payload.activated);

      return {
        activated: isServerVerified,
        gatewayConfigured: true,
        paymentReference: payload.payment_reference ?? clientRequestRef,
        planTitleAr: payload.plan_title_ar ?? input.planNameAr,
        endsAt: payload.ends_at ?? null,
        verificationStatus: isServerVerified ? 'verified' : 'pending_server_verification',
        checkoutUrl: payload.checkout_url ?? null,
        messageAr:
          payload.message_ar ??
          (isServerVerified
            ? `تم التحقق من الدفع وتفعيل باقة «${payload.plan_title_ar ?? input.planNameAr}» بنجاح.`
            : 'سيتم تفعيل اشتراكك تلقائياً فور تأكيد عملية الدفع من بوابة الدفع عبر الخادم.'),
      };
    } catch {
      return {
        activated: false,
        gatewayConfigured: true,
        paymentReference: clientRequestRef,
        planTitleAr: input.planNameAr,
        endsAt: null,
        verificationStatus: 'failed',
        checkoutUrl: null,
        messageAr:
          'تعذّر الاتصال بخادم التحقق من الدفع حالياً. لا يتم تفعيل الاشتراكات المدفوعة إلا بعد التحقق الخادمي؛ يرجى المحاولة لاحقاً أو استخدام كود التفعيل.',
      };
    }
  },
};
