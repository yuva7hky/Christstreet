-- =============================================================================
-- CHRIST STREET GAME 04: VICE VILLAGE BULLET BIKE RACE — ATTEMPTS & 150 COINS
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.bike_race_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_key text NOT NULL,
  resident_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('solo', 'multiplayer')),
  participant_count integer NOT NULL DEFAULT 1 CHECK (participant_count BETWEEN 1 AND 5),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed', 'cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_bike_race_resident_status
  ON public.bike_race_attempts (resident_id, status);

CREATE INDEX IF NOT EXISTS idx_bike_race_session_status
  ON public.bike_race_attempts (session_key, status);

ALTER TABLE public.bike_race_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read bike_race_attempts" ON public.bike_race_attempts;
CREATE POLICY "Public read bike_race_attempts"
  ON public.bike_race_attempts FOR SELECT
  USING (true);

-- =============================================================================
-- RPC: START BIKE RACE ATTEMPT (SOLO OR MULTIPLAYER)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.start_bike_race_attempt(
  p_resident_id uuid,
  p_mode text DEFAULT 'solo',
  p_session_key text DEFAULT NULL,
  p_participant_count integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt_id uuid;
  v_clean_mode text;
  v_count integer;
  v_session text;
  v_balance integer := 0;
BEGIN
  IF p_resident_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Missing resident ID.');
  END IF;

  v_clean_mode := CASE
    WHEN lower(trim(coalesce(p_mode, 'solo'))) = 'multiplayer' THEN 'multiplayer'
    ELSE 'solo'
  END;
  v_count := greatest(1, least(5, coalesce(p_participant_count, 1)));
  v_session := coalesce(nullif(trim(p_session_key), ''), gen_random_uuid()::text);

  UPDATE public.bike_race_attempts
  SET status = 'cancelled',
      completed_at = now()
  WHERE resident_id = p_resident_id
    AND status = 'active';

  INSERT INTO public.bike_race_attempts (
    session_key,
    resident_id,
    mode,
    participant_count,
    status
  )
  VALUES (v_session, p_resident_id, v_clean_mode, v_count, 'active')
  RETURNING id INTO v_attempt_id;

  INSERT INTO public.resident_wallets (resident_id, balance)
  VALUES (p_resident_id, 0)
  ON CONFLICT (resident_id) DO NOTHING;

  SELECT coalesce(balance, 0) INTO v_balance
  FROM public.resident_wallets
  WHERE resident_id = p_resident_id;

  RETURN jsonb_build_object(
    'ok', true,
    'attempt_id', v_attempt_id,
    'balance', v_balance
  );
END;
$$;

-- =============================================================================
-- RPC: CLAIM 1ST PLACE REWARD (Fixed 150 ChristCoins, 1 winner per race session)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.claim_bike_race_reward(
  p_resident_id uuid,
  p_attempt_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.bike_race_attempts%ROWTYPE;
  v_elapsed_sec double precision;
  v_reward integer := 150;
  v_new_balance integer := 0;
BEGIN
  IF p_resident_id IS NULL OR p_attempt_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Missing attempt or resident ID.');
  END IF;

  SELECT * INTO v_attempt
  FROM public.bike_race_attempts
  WHERE id = p_attempt_id
    AND resident_id = p_resident_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bike race attempt not found.');
  END IF;

  IF v_attempt.status = 'completed' THEN
    SELECT coalesce(balance, 0) INTO v_new_balance
    FROM public.resident_wallets
    WHERE resident_id = p_resident_id;
    RETURN jsonb_build_object('ok', false, 'duplicate', true, 'awarded', 0, 'balance', v_new_balance);
  END IF;

  IF v_attempt.status <> 'active' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Bike race attempt is not active.');
  END IF;

  -- Prevent duplicate winner payouts inside the same multiplayer session
  IF EXISTS (
    SELECT 1 FROM public.bike_race_attempts
    WHERE session_key = v_attempt.session_key
      AND status = 'completed'
  ) THEN
    UPDATE public.bike_race_attempts
    SET status = 'failed',
        completed_at = now()
    WHERE id = p_attempt_id;
    RETURN jsonb_build_object('ok', false, 'error', 'Another racer already claimed 1st place.');
  END IF;

  -- Minimum realistic race duration guard across ~720 world units (~20s minimum even on Bullet Bike)
  v_elapsed_sec := extract(epoch FROM (now() - v_attempt.started_at));
  IF v_elapsed_sec < 12.0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Race completion too quick to validate.');
  END IF;

  UPDATE public.bike_race_attempts
  SET status = 'completed',
      completed_at = now()
  WHERE id = p_attempt_id;

  INSERT INTO public.coin_transactions (resident_id, attempt_id, mission_type, amount)
  VALUES (p_resident_id, p_attempt_id, 'bike_race_win', v_reward)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.resident_wallets (resident_id, balance, updated_at)
  VALUES (p_resident_id, v_reward, now())
  ON CONFLICT (resident_id) DO UPDATE
    SET balance = public.resident_wallets.balance + v_reward,
        updated_at = now()
  RETURNING balance INTO v_new_balance;

  RETURN jsonb_build_object(
    'ok', true,
    'awarded', v_reward,
    'balance', v_new_balance
  );
END;
$$;

-- =============================================================================
-- RPC: MARK ATTEMPT FAILED OR CANCELLED
-- =============================================================================
CREATE OR REPLACE FUNCTION public.finish_bike_race_attempt(
  p_attempt_id uuid,
  p_status text DEFAULT 'failed'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_safe text;
BEGIN
  v_safe := CASE WHEN p_status IN ('failed', 'cancelled', 'completed') THEN p_status ELSE 'cancelled' END;
  UPDATE public.bike_race_attempts
  SET status = v_safe,
      completed_at = now()
  WHERE id = p_attempt_id
    AND status = 'active';
END;
$$;

GRANT EXECUTE ON FUNCTION public.start_bike_race_attempt(uuid, text, text, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_bike_race_reward(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_bike_race_attempt(uuid, text) TO anon, authenticated;
