BEGIN;

CREATE TABLE IF NOT EXISTS public.security_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  blocked_until TIMESTAMPTZ NULL
);

ALTER TABLE public.security_rate_limits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No direct client access to security_rate_limits" ON public.security_rate_limits;
CREATE POLICY "No direct client access to security_rate_limits"
  ON public.security_rate_limits
  FOR ALL
  TO anon, authenticated
  USING (FALSE)
  WITH CHECK (FALSE);

REVOKE ALL ON TABLE public.security_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.security_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_bucket_key TEXT,
  p_max_attempts INTEGER DEFAULT 10,
  p_window_seconds INTEGER DEFAULT 60,
  p_block_seconds INTEGER DEFAULT 300
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_key TEXT := LEFT(TRIM(COALESCE(p_bucket_key, '')), 200);
  v_now TIMESTAMPTZ := NOW();
  v_row public.security_rate_limits%ROWTYPE;
BEGIN
  IF v_key = '' THEN
    RETURN FALSE;
  END IF;

  SELECT *
  INTO v_row
  FROM public.security_rate_limits
  WHERE bucket_key = v_key
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.security_rate_limits (bucket_key, attempt_count, window_started_at, blocked_until)
    VALUES (v_key, 1, v_now, NULL);
    RETURN TRUE;
  END IF;

  IF v_row.blocked_until IS NOT NULL AND v_now < v_row.blocked_until THEN
    RETURN FALSE;
  END IF;

  IF (v_now - v_row.window_started_at) > make_interval(secs => GREATEST(p_window_seconds, 1)) THEN
    UPDATE public.security_rate_limits
    SET attempt_count = 1,
        window_started_at = v_now,
        blocked_until = NULL
    WHERE bucket_key = v_key;
    RETURN TRUE;
  END IF;

  IF v_row.attempt_count + 1 > GREATEST(p_max_attempts, 1) THEN
    UPDATE public.security_rate_limits
    SET attempt_count = v_row.attempt_count + 1,
        blocked_until = v_now + make_interval(secs => GREATEST(p_block_seconds, 1))
    WHERE bucket_key = v_key;
    RETURN FALSE;
  END IF;

  UPDATE public.security_rate_limits
  SET attempt_count = v_row.attempt_count + 1
  WHERE bucket_key = v_key;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) TO service_role;

COMMIT;
