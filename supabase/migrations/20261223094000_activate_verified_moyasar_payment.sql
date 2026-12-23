BEGIN;

ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.activate_verified_moyasar_payment(
  p_user_id UUID,
  p_plan_id UUID,
  p_payment_method TEXT,
  p_gateway_payment_id TEXT,
  p_amount_sar NUMERIC
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_reference TEXT := btrim(p_gateway_payment_id);
  v_plan RECORD;
  v_payment RECORD;
  v_subscription RECORD;
  v_new_payment_id UUID;
  v_start TIMESTAMPTZ := now();
  v_end TIMESTAMPTZ;
BEGIN
  IF p_user_id IS NULL OR p_plan_id IS NULL OR v_reference IS NULL
    OR v_reference !~ '^[a-zA-Z0-9_-]{8,64}$' OR p_amount_sar IS NULL OR p_amount_sar <= 0
    OR nullif(btrim(p_payment_method), '') IS NULL THEN
    RAISE EXCEPTION 'Invalid verified payment details.';
  END IF;

  SELECT id, code, title_ar, price_sar, duration_days, is_active INTO v_plan
  FROM public.plans WHERE id = p_plan_id;
  IF NOT FOUND OR v_plan.is_active IS DISTINCT FROM TRUE OR v_plan.price_sar IS DISTINCT FROM p_amount_sar THEN
    RAISE EXCEPTION 'Active plan or price does not match verified payment.';
  END IF;

  -- Reserve the unique gateway reference first. Concurrent calls wait on the same receipt.
  INSERT INTO public.payment_transactions
    (user_id, plan_id, plan_tier_id, amount_sar, payment_method, provider, gateway_payment_id, status)
  VALUES (p_user_id, p_plan_id, v_plan.code, p_amount_sar, p_payment_method, 'moyasar', v_reference, 'paid')
  ON CONFLICT (gateway_payment_id) DO NOTHING
  RETURNING id INTO v_new_payment_id;

  IF v_new_payment_id IS NULL THEN
    SELECT * INTO v_payment FROM public.payment_transactions
    WHERE gateway_payment_id = v_reference FOR UPDATE;
    IF NOT FOUND OR v_payment.user_id IS DISTINCT FROM p_user_id
      OR v_payment.plan_id IS DISTINCT FROM p_plan_id OR v_payment.amount_sar IS DISTINCT FROM p_amount_sar
      OR v_payment.provider IS DISTINCT FROM 'moyasar' OR v_payment.status IS DISTINCT FROM 'paid'
      OR v_payment.subscription_id IS NULL THEN
      RAISE EXCEPTION 'Existing payment requires reconciliation; no second activation was performed.';
    END IF;
    SELECT id, starts_at, ends_at INTO v_subscription FROM public.subscriptions
    WHERE id = v_payment.subscription_id AND user_id = p_user_id AND plan_id = p_plan_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Linked subscription not found; payment requires reconciliation.';
    END IF;
    RETURN jsonb_build_object('status', 'already_activated', 'subscription_id', v_subscription.id,
      'plan_title_ar', v_plan.title_ar, 'starts_at', v_subscription.starts_at, 'ends_at', v_subscription.ends_at);
  END IF;

  v_end := v_start + make_interval(days => CASE WHEN v_plan.duration_days > 0 THEN v_plan.duration_days ELSE 30 END);
  INSERT INTO public.subscriptions (user_id, plan_id, payment_provider, payment_reference, status, starts_at, ends_at, created_at)
  VALUES (p_user_id, p_plan_id, 'moyasar', v_reference, 'active', v_start, v_end, v_start)
  RETURNING id, starts_at, ends_at INTO v_subscription;

  UPDATE public.payment_transactions SET subscription_id = v_subscription.id WHERE id = v_new_payment_id;
  RETURN jsonb_build_object('status', 'activated', 'subscription_id', v_subscription.id,
    'plan_title_ar', v_plan.title_ar, 'starts_at', v_subscription.starts_at, 'ends_at', v_subscription.ends_at);
END;
$$;

REVOKE ALL ON FUNCTION public.activate_verified_moyasar_payment(UUID, UUID, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activate_verified_moyasar_payment(UUID, UUID, TEXT, TEXT, NUMERIC) TO service_role;

COMMIT;
