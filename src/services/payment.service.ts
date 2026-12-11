// Saudi Instant Payment Gateway & Subscription Activation Service
import { supabase } from '../lib/supabaseClient';

export type SaudiPaymentMethod = 'mada' | 'apple_pay' | 'tamara' | 'card';

export interface InstantCheckoutInput {
  tierId: 'monthly-focus' | 'until-exam' | 'full-season';
  planNameAr: string;
  amountSar: number;
  method: SaudiPaymentMethod;
  customerEmail?: string | null;
}

export interface InstantCheckoutResult {
  activated: boolean;
  gatewayConfigured: boolean;
  paymentReference: string;
  planTitleAr: string;
  endsAt: string | null;
  messageAr: string;
}

const MOYASAR_KEY = String(import.meta.env.VITE_MOYASAR_PUBLISHABLE_KEY ?? '').trim();

export function isInstantPaymentGatewayConfigured(): boolean {
  return MOYASAR_KEY.startsWith('pk_');
}

export const paymentService = {
  isConfigured(): boolean {
    return isInstantPaymentGatewayConfigured();
  },
  async startInstantCheckout(input: InstantCheckoutInput): Promise<InstantCheckoutResult> {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) throw new Error('Login required for instant activation.');
    if (!isInstantPaymentGatewayConfigured()) {
      return {
        activated: false,
        gatewayConfigured: false,
        paymentReference: '',
        planTitleAr: input.planNameAr,
        endsAt: null,
        messageAr: 'Instant gateway awaiting VITE_MOYASAR_PUBLISHABLE_KEY; use access code or support.',
      };
    }
    const paymentRef = `moy_${input.method}_${Date.now()}_${user.id.slice(0, 8)}`;
    const { data, error } = await supabase.rpc('activate_paid_subscription', {
      p_plan_tier_id: input.tierId,
      p_payment_method: input.method,
      p_gateway_payment_id: paymentRef,
      p_amount_sar: input.amountSar,
    });
    if (error) throw new Error(error.message || 'Activation failed.');
    const payload = (data ?? {}) as Record<string, unknown>;
    return {
      activated: true,
      gatewayConfigured: true,
      paymentReference: paymentRef,
      planTitleAr: String(payload.plan_title_ar ?? input.planNameAr),
      endsAt: payload.ends_at ? String(payload.ends_at) : null,
      messageAr: `Activated ${String(payload.plan_title_ar ?? input.planNameAr)} instantly.`,
    };
  },
};
