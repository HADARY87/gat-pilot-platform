-- ============================================================================
-- Instant Payment Subscription Activation RPC (SECURITY DEFINER)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES public.plans(id) ON DELETE SET NULL,
  plan_tier_id TEXT NOT NULL,
  amount_sar NUMERIC(10, 2) NOT NULL CHECK (amount_sar >= 0),
  payment_method TEXT NOT NULL,
  provider TEXT NOT NULL DEFAULT 'moyasar',
  gateway_payment_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'paid',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own payment transactions" ON public.payment_transactions;
CREATE POLICY "Users can view own payment transactions"
ON public.payment_transactions
FOR SELECT
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.activate_paid_subscription(
  p_plan_tier_id TEXT,
  p_payment_method TEXT,
  p_gateway_payment_id TEXT,
  p_amount_sar NUMERIC DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_plan RECORD;
  v_duration_days INTEGER;
  v_amount NUMERIC(10, 2);
  v_starts_at TIMESTAMPTZ := NOW();
  v_ends_at TIMESTAMPTZ;
  v_sub_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to activate subscription.';
  END IF;

  IF p_gateway_payment_id IS NULL OR LENGTH(TRIM(p_gateway_payment_id)) < 6 THEN
    RAISE EXCEPTION 'Invalid payment reference.';
  END IF;

  -- Idempotency guard: if this payment reference was already processed for this user, return active subscription
  IF EXISTS (
    SELECT 1 FROM public.payment_transactions
    WHERE gateway_payment_id = TRIM(p_gateway_payment_id)
      AND user_id = v_uid
      AND status = 'paid'
  ) THEN
    SELECT id, expires_at INTO v_sub_id, v_ends_at
    FROM public.subscriptions
    WHERE user_id = v_uid AND status = 'active'
    ORDER BY expires_at DESC NULLS LAST
    LIMIT 1;

    RETURN jsonb_build_object(
      'status', 'already_activated',
      'subscription_id', v_sub_id,
      'ends_at', v_ends_at
    );
  END IF;

  SELECT id, title_ar, duration_days, price_sar
  INTO v_plan
  FROM public.plans
  WHERE is_active = true
    AND (LOWER(code) = LOWER(p_plan_tier_id) OR LOWER(title_ar) LIKE '%' || LOWER(p_plan_tier_id) || '%')
  ORDER BY price_sar ASC
  LIMIT 1;

  v_duration_days := COALESCE(
    v_plan.duration_days,
    CASE p_plan_tier_id
      WHEN 'monthly-focus' THEN 30
      WHEN 'until-exam' THEN 90
      WHEN 'full-season' THEN 365
      ELSE 30
    END
  );

  v_amount := COALESCE(
    p_amount_sar,
    v_plan.price_sar,
    CASE p_plan_tier_id
      WHEN 'monthly-focus' THEN 49
      WHEN 'until-exam' THEN 99
      WHEN 'full-season' THEN 149
      ELSE 49
    END
  );

  v_ends_at := v_starts_at + make_interval(days => v_duration_days);

  INSERT INTO public.payment_transactions (
    user_id, plan_id, plan_tier_id, amount_sar, payment_method, provider, gateway_payment_id, status
  )
  VALUES (
    v_uid, v_plan.id, p_plan_tier_id, v_amount, p_payment_method, 'moyasar', TRIM(p_gateway_payment_id), 'paid'
  );

  INSERT INTO public.subscriptions (
    user_id, plan_id, status, starts_at, expires_at, created_at
  )
  VALUES (
    v_uid, v_plan.id, 'active', v_starts_at, v_ends_at, v_starts_at
  )
  RETURNING id INTO v_sub_id;

  RETURN jsonb_build_object(
    'status', 'activated',
    'subscription_id', v_sub_id,
    'plan_title_ar', COALESCE(v_plan.title_ar, p_plan_tier_id),
    'starts_at', v_starts_at,
    'ends_at', v_ends_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.activate_paid_subscription(TEXT, TEXT, TEXT, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.activate_paid_subscription(TEXT, TEXT, TEXT, NUMERIC) TO authenticated;