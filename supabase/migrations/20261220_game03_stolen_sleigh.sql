-- =============================================================================
-- CHRIST STREET MISSION 03: THE STOLEN SLEIGH — ATTEMPTS & SOLO REWARD RPCS
-- Non-destructive migration. Co-op reward payout awaits owner approval rule.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.sleigh_mission_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  partner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  mode text NOT NULL CHECK (mode IN ('solo', 'coop')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed', 'cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_sleigh_attempts_host_status
  ON public.sleigh_mission_attempts (host_id, status);

ALTER TABLE public.sleigh_mission_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read sleigh_mission_attempts" ON public.sleigh_mission_attempts;
CREATE POLICY "Public read sleigh_mission_attempts"
  ON public.sleigh_mission_attempts FOR SELECT
  USING (true);

-- =============================================================================
-- RPC: START THE STOLEN SLEIGH ATTEMPT (SOLO OR 2-PLAYER CO-OP)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.start_stolen_sleigh_attempt(
  p_host_id uuid,
  p_mode text DEFAULT 'solo',
  p_partner_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt_id uuid;
  v_clean_mode text;
  v_balance integer := 0;
BEGIN
  v_clean_mode := CASE WHEN lower(trim(coalesce(p_mode, 'solo'))) = 'coop' THEN 'coop' ELSE 'solo' END;

  IF p_host_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Missing host resident ID.');
  END IF;

  IF v_clean_mode = 'coop' AND (p_partner_id IS NULL OR p_partner_id = p_host_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Co-op requires one distinct online friend.');
  END IF;

  UPDATE public.sleigh_mission_attempts
  SET status = 'cancelled',
      completed_at = now()
  WHERE host_id = p_host_id
    AND status = 'active';

  INSERT INTO public.sleigh_mission_attempts (host_id, partner_id, mode, status)
  VALUES (
    p_host_id,
    CASE WHEN v_clean_mode = 'coop' THEN p_partner_id ELSE NULL END,
    v_clean_mode,
    'active'
  )
  RETURNING id INTO v_attempt_id;

  INSERT INTO public.resident_wallets (resident_id, balance)
  VALUES (p_host_id, 0)
  ON CONFLICT (resident_id) DO NOTHING;

  SELECT coalesce(balance, 0) INTO v_balance
  FROM public.resident_wallets
  WHERE resident_id = p_host_id;

  RETURN jsonb_build_object(
    'ok', true,
    'attempt_id', v_attempt_id,
    'balance', v_balance
  );
END;
$$;

-- =============================================================================
-- RPC: CLAIM SOLO REWARD FOR THE STOLEN SLEIGH (Fixed 200 ChristCoins, 1x per attempt)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.claim_stolen_sleigh_solo_reward(
  p_resident_id uuid,
  p_attempt_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.sleigh_mission_attempts%ROWTYPE;
  v_elapsed_sec double precision;
  v_reward integer := 200;
  v_new_balance integer := 0;
BEGIN
  IF p_resident_id IS NULL OR p_attempt_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Missing attempt or resident ID.');
  END IF;

  SELECT * INTO v_attempt
  FROM public.sleigh_mission_attempts
  WHERE id = p_attempt_id
    AND host_id = p_resident_id
    AND mode = 'solo'
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Solo mission attempt not found.');
  END IF;

  IF v_attempt.status = 'completed' THEN
    SELECT coalesce(balance, 0) INTO v_new_balance
    FROM public.resident_wallets
    WHERE resident_id = p_resident_id;
    RETURN jsonb_build_object('ok', false, 'duplicate', true, 'awarded', 0, 'balance', v_new_balance);
  END IF;

  IF v_attempt.status <> 'active' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mission attempt is not active.');
  END IF;

  v_elapsed_sec := extract(epoch FROM (now() - v_attempt.started_at));
  IF v_elapsed_sec < 5.0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Completion too quick to validate.');
  END IF;

  UPDATE public.sleigh_mission_attempts
  SET status = 'completed',
      completed_at = now()
  WHERE id = p_attempt_id;

  INSERT INTO public.coin_transactions (resident_id, attempt_id, mission_type, amount)
  VALUES (p_resident_id, p_attempt_id, 'the_stolen_sleigh_solo', v_reward)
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
-- RPC: COMPLETE CO-OP ATTEMPT (Awaits approved Co-op reward payout rule)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.finish_stolen_sleigh_attempt(
  p_attempt_id uuid,
  p_status text DEFAULT 'completed'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_safe text;
BEGIN
  v_safe := CASE WHEN p_status IN ('completed', 'failed', 'cancelled') THEN p_status ELSE 'cancelled' END;
  UPDATE public.sleigh_mission_attempts
  SET status = v_safe,
      completed_at = now()
  WHERE id = p_attempt_id
    AND status = 'active';
END;
$$;

GRANT EXECUTE ON FUNCTION public.start_stolen_sleigh_attempt(uuid, text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_stolen_sleigh_solo_reward(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finish_stolen_sleigh_attempt(uuid, text) TO anon, authenticated;
