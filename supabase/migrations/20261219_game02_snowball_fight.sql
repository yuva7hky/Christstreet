-- =============================================================================
-- CHRIST STREET GAME 02: SNOWBALL FIGHT — SHOP PURCHASE & HIT REWARD RPCS
-- Non-destructive migration extending resident_wallets & coin_transactions.
-- =============================================================================

ALTER TABLE public.resident_wallets
  ADD COLUMN IF NOT EXISTS snowball_ammo integer NOT NULL DEFAULT 0 CHECK (snowball_ammo >= 0);

CREATE TABLE IF NOT EXISTS public.snowball_hits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hit_key text NOT NULL UNIQUE,
  shooter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  awarded integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_snowball_hits_shooter
  ON public.snowball_hits (shooter_id, created_at DESC);

ALTER TABLE public.snowball_hits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read snowball_hits" ON public.snowball_hits;
CREATE POLICY "Public read snowball_hits"
  ON public.snowball_hits FOR SELECT
  USING (true);

-- =============================================================================
-- RPC: BUY SNOWBALL FROM TOYMAKER STALL (6 ChristCoins -> +1 Snowball)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.purchase_snowball(
  p_resident_id uuid,
  p_count integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_safe_count integer;
  v_cost integer;
  v_wallet public.resident_wallets%ROWTYPE;
BEGIN
  v_safe_count := greatest(1, least(coalesce(p_count, 1), 10));
  v_cost := v_safe_count * 6;

  IF p_resident_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid resident ID.');
  END IF;

  INSERT INTO public.resident_wallets (resident_id, balance, snowball_ammo)
  VALUES (p_resident_id, 0, 0)
  ON CONFLICT (resident_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.resident_wallets
  WHERE resident_id = p_resident_id
  FOR UPDATE;

  IF v_wallet.balance < v_cost THEN
    RETURN jsonb_build_object(
      'ok', false,
      'balance', v_wallet.balance,
      'ammo', v_wallet.snowball_ammo,
      'error', 'Need ' || v_cost || ' ChristCoins to buy a snowball!'
    );
  END IF;

  UPDATE public.resident_wallets
  SET balance = balance - v_cost,
      snowball_ammo = snowball_ammo + v_safe_count,
      updated_at = now()
  WHERE resident_id = p_resident_id
  RETURNING * INTO v_wallet;

  RETURN jsonb_build_object(
    'ok', true,
    'balance', v_wallet.balance,
    'ammo', v_wallet.snowball_ammo,
    'spent', v_cost
  );
END;
$$;

-- =============================================================================
-- RPC: CONSUME 1 SNOWBALL WHEN THROWING
-- =============================================================================
CREATE OR REPLACE FUNCTION public.consume_snowball(
  p_resident_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ammo integer := 0;
BEGIN
  UPDATE public.resident_wallets
  SET snowball_ammo = greatest(0, snowball_ammo - 1),
      updated_at = now()
  WHERE resident_id = p_resident_id
  RETURNING snowball_ammo INTO v_ammo;

  RETURN jsonb_build_object('ok', true, 'ammo', coalesce(v_ammo, 0));
END;
$$;

-- =============================================================================
-- RPC: CLAIM SNOWBALL HIT REWARD (+10 ChristCoins per validated player hit)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.claim_snowball_hit_reward(
  p_shooter_id uuid,
  p_target_id uuid,
  p_hit_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_reward integer := 10;
  v_new_balance integer := 0;
  v_recent_hits integer := 0;
BEGIN
  IF p_shooter_id IS NULL OR p_target_id IS NULL OR p_shooter_id = p_target_id OR length(trim(coalesce(p_hit_key, ''))) < 4 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid hit claim.');
  END IF;

  IF EXISTS (SELECT 1 FROM public.snowball_hits WHERE hit_key = trim(p_hit_key)) THEN
    SELECT coalesce(balance, 0) INTO v_new_balance
    FROM public.resident_wallets WHERE resident_id = p_shooter_id;
    RETURN jsonb_build_object('ok', false, 'duplicate', true, 'balance', v_new_balance);
  END IF;

  -- Basic burst rate guard against spoofed loops
  SELECT count(*) INTO v_recent_hits
  FROM public.snowball_hits
  WHERE shooter_id = p_shooter_id
    AND created_at > now() - interval '10 seconds';

  IF v_recent_hits >= 12 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Throw cooldown active.');
  END IF;

  INSERT INTO public.snowball_hits (hit_key, shooter_id, target_id, awarded)
  VALUES (trim(p_hit_key), p_shooter_id, p_target_id, v_reward);

  INSERT INTO public.coin_transactions (resident_id, mission_type, amount)
  VALUES (p_shooter_id, 'snowball_fight_hit', v_reward);

  INSERT INTO public.resident_wallets (resident_id, balance, updated_at)
  VALUES (p_shooter_id, v_reward, now())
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

GRANT EXECUTE ON FUNCTION public.purchase_snowball(uuid, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_snowball(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_snowball_hit_reward(uuid, uuid, text) TO anon, authenticated;
