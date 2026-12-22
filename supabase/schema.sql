-- =============================================================================
-- CHRIST STREET – SUPABASE POSTGRESQL SCHEMA & ROW LEVEL SECURITY
-- Run this once in your Supabase SQL Editor, then run private-data/seed_houses.sql
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL,
  username_normalized text NOT NULL UNIQUE,
  instagram_url text NOT NULL,
  verification_status text NOT NULL DEFAULT 'unclaimed'
    CHECK (verification_status IN ('unclaimed', 'verified', 'suspended')),
  auth_user_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_username_norm
  ON public.profiles (username_normalized);

-- 2. HOUSES (1:1 Permanent Plot Assignment)
CREATE TABLE IF NOT EXISTS public.houses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  plot_index integer NOT NULL UNIQUE CHECK (plot_index >= 0),
  plot_id text NOT NULL UNIQUE,
  neighbourhood_id text NOT NULL
    CHECK (neighbourhood_id IN (
      'christmas_village_street',
      'gingerbread_lane',
      'elf_mushroom_street',
      'frost_crescent'
    )),
  position_x double precision NOT NULL,
  position_z double precision NOT NULL,
  house_style jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_houses_plot_index
  ON public.houses (plot_index);

-- 3. AVATAR SETTINGS (Persists selected 3D GLB outfit per resident)
CREATE TABLE IF NOT EXISTS public.avatar_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  outfit_id text NOT NULL DEFAULT 'cozy-explorer',
  body_color text NOT NULL DEFAULT '#c62828',
  hat_style text NOT NULL DEFAULT 'santa',
  scarf_color text NOT NULL DEFAULT '#ffd54f',
  accessories jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. SERVER-ONLY INVITE CODE TABLE (NEVER readable by anon/client via SELECT)
CREATE TABLE IF NOT EXISTS public.app_invite_config (
  key text PRIMARY KEY,
  invite_code text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Standard Invite Code (Change 'CHRIST2026' anytime in Supabase Table Editor)
INSERT INTO public.app_invite_config (key, invite_code)
VALUES ('new_follower', 'CHRIST2026')
ON CONFLICT (key) DO NOTHING;

-- 5. FUTURE PHASE TABLES (Wish Wall, Gifts, Mini-game Scores)
CREATE TABLE IF NOT EXISTS public.wish_wall (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  gift_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.game_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_type text NOT NULL,
  score integer NOT NULL CHECK (score >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.houses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avatar_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_invite_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wish_wall ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_scores ENABLE ROW LEVEL SECURITY;

-- Public village display reads (no invite_code table policy -> completely hidden from client)
DROP POLICY IF EXISTS "Public read profiles" ON public.profiles;
CREATE POLICY "Public read profiles"
  ON public.profiles FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read houses" ON public.houses;
CREATE POLICY "Public read houses"
  ON public.houses FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read avatar_settings" ON public.avatar_settings;
CREATE POLICY "Public read avatar_settings"
  ON public.avatar_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read wish_wall" ON public.wish_wall;
CREATE POLICY "Public read wish_wall"
  ON public.wish_wall FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Public read game_scores" ON public.game_scores;
CREATE POLICY "Public read game_scores"
  ON public.game_scores FOR SELECT
  USING (true);

-- =============================================================================
-- RPC: SAVE RESIDENT OUTFIT (Called when first assigned randomly or customized)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.save_resident_outfit(
  p_resident_id uuid,
  p_outfit_id text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_resident_id IS NULL OR length(trim(coalesce(p_outfit_id, ''))) = 0 THEN
    RAISE EXCEPTION 'Invalid outfit payload';
  END IF;

  INSERT INTO public.avatar_settings (resident_id, outfit_id, updated_at)
  VALUES (p_resident_id, trim(p_outfit_id), now())
  ON CONFLICT (resident_id) DO UPDATE
    SET outfit_id = EXCLUDED.outfit_id,
        updated_at = now();
END;
$$;

-- =============================================================================
-- RPC: REGISTER NEW FOLLOWER WITH INVITE CODE + AUTO-ASSIGN PERMANENT HOUSE
-- =============================================================================
CREATE OR REPLACE FUNCTION public.register_new_follower(
  p_username text,
  p_invite_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean_user text;
  v_norm_user text;
  v_expected_code text;
  v_existing_profile public.profiles%ROWTYPE;
  v_existing_house public.houses%ROWTYPE;
  v_plot_index integer;
  v_neighbourhood text;
  v_prefix text;
  v_local_idx integer;
  v_plot_id text;
  v_plot_x double precision;
  v_plot_z double precision;
  v_facing_yaw double precision;
  v_house_type text;
  v_row_role text := null;
  v_tier integer;
  v_in_tier integer;
  v_row_in_tier integer;
  v_col_order integer;
  v_col_pair integer;
  v_side_sign integer;
  v_col_in_tier integer;
  v_row_idx integer;
  v_in_block integer;
  v_block_idx integer;
  v_col_in_block integer;
  v_row_z double precision[] := ARRAY[-11.5, 11.5, 22.5, 42.5, 53.5, 73.5];
  v_row_yaw double precision[] := ARRAY[0.0, pi(), 0.0, pi(), 0.0, pi()];
  v_new_profile_id uuid;
  v_new_house_id uuid;
  v_style jsonb;
BEGIN
  v_clean_user := regexp_replace(trim(coalesce(p_username, '')), '^@+', '');
  v_norm_user := lower(v_clean_user);

  IF v_norm_user !~ '^[a-z0-9._]{2,30}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Enter a valid Instagram username (letters, numbers, . or _).');
  END IF;

  SELECT invite_code INTO v_expected_code
  FROM public.app_invite_config
  WHERE key = 'new_follower';

  IF v_expected_code IS NULL OR upper(trim(coalesce(p_invite_code, ''))) <> upper(trim(v_expected_code)) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Invalid invite code. Follow on Instagram and DM "christstreet" for the code!');
  END IF;

  -- Check if already registered (idempotent return)
  SELECT * INTO v_existing_profile
  FROM public.profiles
  WHERE username_normalized = v_norm_user;

  IF FOUND THEN
    SELECT * INTO v_existing_house
    FROM public.houses
    WHERE resident_id = v_existing_profile.id;

    RETURN jsonb_build_object(
      'ok', true,
      'already_exists', true,
      'resident', jsonb_build_object(
        'resident_id', v_existing_profile.id,
        'username', v_existing_profile.username,
        'house_id', v_existing_house.id,
        'plot_index', v_existing_house.plot_index,
        'plot_id', v_existing_house.plot_id,
        'neighbourhood_id', v_existing_house.neighbourhood_id,
        'position_x', v_existing_house.position_x,
        'position_z', v_existing_house.position_z,
        'house_style', v_existing_house.house_style
      )
    );
  END IF;

  -- Serialize concurrent plot allocation
  LOCK TABLE public.houses IN SHARE ROW EXCLUSIVE MODE;
  SELECT coalesce(max(plot_index), -1) + 1 INTO v_plot_index FROM public.houses;

  v_local_idx := v_plot_index / 4;
  CASE (v_plot_index % 4)
    WHEN 0 THEN
      v_neighbourhood := 'christmas_village_street';
      v_prefix := 'CV';
      v_tier := v_local_idx / 24;
      v_in_tier := v_local_idx % 24;
      v_row_in_tier := v_in_tier / 12;
      v_col_order := v_in_tier % 12;
      v_col_pair := v_col_order / 2;
      v_side_sign := CASE WHEN (v_col_order % 2) = 0 THEN -1 ELSE 1 END;
      v_plot_x := v_side_sign * (11.5 + v_col_pair * 11.0);
      v_plot_z := CASE WHEN v_row_in_tier = 0 THEN (-29.5 - v_tier * 32.0) ELSE (-40.5 - v_tier * 32.0) END;
      v_facing_yaw := CASE WHEN v_row_in_tier = 0 THEN 0.0 ELSE pi() END;
      v_house_type := (ARRAY['christmas-village-house','cottage-house','tiny-house'])[(v_local_idx % 3) + 1];
    WHEN 1 THEN
      v_neighbourhood := 'gingerbread_lane';
      v_prefix := 'GB';
      v_block_idx := v_local_idx / 18;
      v_in_block := v_local_idx % 18;
      v_row_idx := v_in_block / 3;
      v_col_in_block := v_in_block % 3;
      v_plot_x := 50.5 + v_block_idx * 43.0 + v_col_in_block * 11.0;
      v_plot_z := v_row_z[v_row_idx + 1];
      v_facing_yaw := v_row_yaw[v_row_idx + 1];
      IF v_in_block < 6 THEN
        v_house_type := 'row-houses';
        v_row_role := (ARRAY['left','center','right'])[(v_in_block % 3) + 1];
      ELSE
        v_house_type := CASE WHEN (v_in_block % 6) = 5 THEN 'realistic-gingerbread-house'
          ELSE (ARRAY['gingerbread-house','gingerbread-house-v1-lod0'])[(v_in_block % 2) + 1] END;
      END IF;
    WHEN 2 THEN
      v_neighbourhood := 'elf_mushroom_street';
      v_prefix := 'EM';
      v_tier := v_local_idx / 12;
      v_in_tier := v_local_idx % 12;
      v_col_in_tier := v_in_tier / 6;
      v_row_idx := v_in_tier % 6;
      v_plot_x := -(50.5 + v_tier * 32.0 + v_col_in_tier * 11.0);
      v_plot_z := v_row_z[v_row_idx + 1];
      v_facing_yaw := v_row_yaw[v_row_idx + 1];
      v_house_type := CASE WHEN (v_local_idx % 5) = 4 THEN 'mushroom-house'
        ELSE (ARRAY['elf-cottage','fantasy-mushroom-house'])[(v_local_idx % 2) + 1] END;
    ELSE
      v_neighbourhood := 'frost_crescent';
      v_prefix := 'FC';
      v_tier := v_local_idx / 24;
      v_in_tier := v_local_idx % 24;
      v_row_in_tier := v_in_tier / 12;
      v_col_order := v_in_tier % 12;
      v_col_pair := v_col_order / 2;
      v_side_sign := CASE WHEN (v_col_order % 2) = 0 THEN -1 ELSE 1 END;
      v_plot_x := v_side_sign * (11.5 + v_col_pair * 11.0);
      v_plot_z := CASE WHEN v_row_in_tier = 0 THEN (111.5 + v_tier * 32.0) ELSE (122.5 + v_tier * 32.0) END;
      v_facing_yaw := CASE WHEN v_row_in_tier = 0 THEN pi() ELSE 0.0 END;
      v_house_type := (ARRAY['dome-house','igloo','adobe-house'])[(v_local_idx % 3) + 1];
  END CASE;

  v_plot_id := v_prefix || '-' || lpad((v_local_idx + 1)::text, 3, '0');
  v_style := jsonb_build_object(
    'wallColor', '#f6efe6',
    'roofColor', '#c62828',
    'trimColor', '#ffd54f',
    'doorColor', '#6d4c41',
    'lightAccent', '#ffd54f',
    'variant', v_plot_index % 3,
    'houseType', v_house_type,
    'rowHouseRole', v_row_role
  );

  INSERT INTO public.profiles (username, username_normalized, instagram_url, verification_status)
  VALUES (v_clean_user, v_norm_user, 'https://www.instagram.com/' || v_clean_user, 'verified')
  RETURNING id INTO v_new_profile_id;

  INSERT INTO public.houses (resident_id, plot_index, plot_id, neighbourhood_id, position_x, position_z, house_style)
  VALUES (v_new_profile_id, v_plot_index, v_plot_id, v_neighbourhood, v_plot_x, v_plot_z, v_style)
  RETURNING id INTO v_new_house_id;

  RETURN jsonb_build_object(
    'ok', true,
    'already_exists', false,
    'resident', jsonb_build_object(
      'resident_id', v_new_profile_id,
      'username', v_clean_user,
      'house_id', v_new_house_id,
      'plot_index', v_plot_index,
      'plot_id', v_plot_id,
      'neighbourhood_id', v_neighbourhood,
      'position_x', v_plot_x,
      'position_z', v_plot_z,
      'house_style', v_style
    )
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_new_follower(text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_resident_outfit(uuid, text) TO anon, authenticated;

-- =============================================================================
-- GAME 01: SANTA'S GIFT HEIST — CHRISTCOINS WALLET & SERVER-VALIDATED ATTEMPTS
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

CREATE TABLE IF NOT EXISTS public.coin_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resident_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  attempt_id uuid UNIQUE REFERENCES public.heist_attempts(id) ON DELETE SET NULL,
  mission_type text NOT NULL DEFAULT 'santas_gift_heist',
  amount integer NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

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

-- See supabase/migrations/20261217_game01_christ_coins.sql for full RPC definitions.
