-- =============================================================================
-- CHRIST STREET GAME 01: SANTA'S GIFT HEIST — CHRISTCOINS WALLET & ATTEMPTS
-- Non-destructive migration. Safe to run on an existing Christ Street DB.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.resident_wallets (
  resident_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance integer NOT NULL DEFAULT 0 CHECK (balance >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.heist_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  hiding_tree_id text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'failed')),
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_heist_attempts_resident_status
  ON public.heist_attempts (resident_id, status);

CREATE TABLE IF NOT EXISTS public.coin_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_id uuid UNIQUE REFERENCES public.heist_attempts(id) ON DELETE SET NULL,
  mission_type text NOT NULL DEFAULT 'santas_gift_heist',
  amount integer NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_coin_transactions_resident
  ON public.coin_transactions (resident_id, created_at DESC);

ALTER TABLE public.resident_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.heist_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read resident_wallets" ON public.resident_wallets;
CREATE POLICY "Public read resident_wallets"
  ON public.resident_wallets FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read coin_transactions" ON public.coin_transactions;
CREATE POLICY "Public read coin_transactions"
  ON public.coin_transactions FOR SELECT
  USING (true);

-- Note: No direct INSERT/UPDATE policies are granted to anon on wallets, attempts,
-- or transactions. All coin awards occur exclusively inside SECURITY DEFINER RPCs.

-- =============================================================================
-- RPC: START SANTA'S GIFT HEIST ATTEMPT
-- Closes any stale active attempt for the resident and creates a fresh attempt.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.start_heist_attempt(
  p_resident_id uuid,
  p_hiding_tree_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt_id uuid;
  v_balance integer := 0;
BEGIN
  IF p_resident_id IS NULL OR length(trim(coalesce(p_hiding_tree_id, ''))) = 0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid mission parameters.');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_resident_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Resident profile not found.');
  END IF;

  UPDATE public.heist_attempts
  SET status = 'failed',
      completed_at = now()
  WHERE resident_id = p_resident_id
    AND status = 'active';

  INSERT INTO public.heist_attempts (resident_id, hiding_tree_id, status)
  VALUES (p_resident_id, trim(p_hiding_tree_id), 'active')
  RETURNING id INTO v_attempt_id;

  INSERT INTO public.resident_wallets (resident_id, balance)
  VALUES (p_resident_id, 0)
  ON CONFLICT (resident_id) DO NOTHING;

  SELECT balance INTO v_balance
  FROM public.resident_wallets
  WHERE resident_id = p_resident_id;

  RETURN jsonb_build_object(
    'ok', true,
    'attempt_id', v_attempt_id,
    'balance', coalesce(v_balance, 0)
  );
END;
$$;

-- =============================================================================
-- RPC: CLAIM SANTA'S GIFT HEIST REWARD (Fixed 150 ChristCoins, single claim)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.claim_heist_reward(
  p_resident_id uuid,
  p_attempt_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_attempt public.heist_attempts%ROWTYPE;
  v_elapsed_sec double precision;
  v_reward integer := 150;
  v_new_balance integer := 0;
BEGIN
  IF p_resident_id IS NULL OR p_attempt_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Missing attempt or resident ID.');
  END IF;

  SELECT * INTO v_attempt
  FROM public.heist_attempts
  WHERE id = p_attempt_id
    AND resident_id = p_resident_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mission attempt not found.');
  END IF;

  IF v_attempt.status = 'completed' THEN
    SELECT coalesce(balance, 0) INTO v_new_balance
    FROM public.resident_wallets
    WHERE resident_id = p_resident_id;

    RETURN jsonb_build_object(
      'ok', false,
      'duplicate', true,
      'awarded', 0,
      'balance', v_new_balance,
      'error', 'Reward already claimed for this mission attempt.'
    );
  END IF;

  IF v_attempt.status <> 'active' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'This mission attempt is no longer active.');
  END IF;

  v_elapsed_sec := extract(epoch FROM (now() - v_attempt.started_at));
  -- Guard against instant client spoofing (< 3s) or expired timers (> 80s with buffer)
  IF v_elapsed_sec < 3.0 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Mission completed too quickly to verify.');
  END IF;
  IF v_elapsed_sec > 85.0 THEN
    UPDATE public.heist_attempts
    SET status = 'failed', completed_at = now()
    WHERE id = p_attempt_id;
    RETURN jsonb_build_object('ok', false, 'error', 'Mission timer expired before validation.');
  END IF;

  UPDATE public.heist_attempts
  SET status = 'completed',
      completed_at = now()
  WHERE id = p_attempt_id;

  INSERT INTO public.coin_transactions (resident_id, attempt_id, mission_type, amount)
  VALUES (p_resident_id, p_attempt_id, 'santas_gift_heist', v_reward);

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
-- RPC: MARK HEIST ATTEMPT FAILED (Zero reward)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.fail_heist_attempt(
  p_resident_id uuid,
  p_attempt_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.heist_attempts
  SET status = 'failed',
      completed_at = now()
  WHERE id = p_attempt_id
    AND resident_id = p_resident_id
    AND status = 'active';
END;
$$;

GRANT EXECUTE ON FUNCTION public.start_heist_attempt(uuid, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_heist_reward(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.fail_heist_attempt(uuid, uuid) TO anon, authenticated;
