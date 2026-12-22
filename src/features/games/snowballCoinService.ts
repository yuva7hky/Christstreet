import { getSupabaseClient } from '../../lib/supabaseClient';
import { SNOWBALL_COST_COINS, SNOWBALL_HIT_REWARD_COINS } from './snowballTypes';

const LOCAL_BALANCE_KEY = 'cs_christ_coins_';
const LOCAL_AMMO_KEY = 'cs_snowball_ammo_';
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function readLocalBalance(residentId: string): number {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_BALANCE_KEY}${residentId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function writeLocalBalance(residentId: string, balance: number): void {
  try {
    window.localStorage.setItem(
      `${LOCAL_BALANCE_KEY}${residentId}`,
      String(Math.max(0, Math.floor(balance)))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function readLocalAmmo(residentId: string): number {
  try {
    const raw = window.localStorage.getItem(`${LOCAL_AMMO_KEY}${residentId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function writeLocalAmmo(residentId: string, ammo: number): void {
  try {
    window.localStorage.setItem(
      `${LOCAL_AMMO_KEY}${residentId}`,
      String(Math.max(0, Math.floor(ammo)))
    );
  } catch {
    // Ignore
  }
}

export async function fetchSnowballAmmo(residentId: string): Promise<number> {
  const localAmmo = readLocalAmmo(residentId);
  const supabase = getSupabaseClient();
  if (!supabase || !UUID_REGEX.test(residentId)) {
    return localAmmo;
  }

  try {
    const { data, error } = await supabase
      .from('resident_wallets')
      .select('snowball_ammo')
      .eq('resident_id', residentId)
      .maybeSingle();

    if (error || !data) {
      return localAmmo;
    }

    const ammo =
      typeof (data as { snowball_ammo?: number }).snowball_ammo === 'number'
        ? (data as { snowball_ammo: number }).snowball_ammo
        : localAmmo;
    writeLocalAmmo(residentId, ammo);
    return ammo;
  } catch {
    return localAmmo;
  }
}

export async function buySnowballPack(
  residentId: string,
  count = 1
): Promise<{
  ok: boolean;
  balance: number;
  ammo: number;
  spent: number;
  error?: string;
}> {
  const safeCount = Math.max(1, Math.min(10, Math.floor(count)));
  const cost = safeCount * SNOWBALL_COST_COINS;
  const supabase = getSupabaseClient();

  if (supabase && UUID_REGEX.test(residentId)) {
    try {
      const { data, error } = await supabase.rpc('purchase_snowball', {
        p_resident_id: residentId,
        p_count: safeCount,
      });
      const res = data as {
        ok?: boolean;
        balance?: number;
        ammo?: number;
        spent?: number;
        error?: string;
      } | null;

      if (!error && res) {
        if (typeof res.balance === 'number') writeLocalBalance(residentId, res.balance);
        if (typeof res.ammo === 'number') writeLocalAmmo(residentId, res.ammo);
        return {
          ok: Boolean(res.ok),
          balance: res.balance ?? readLocalBalance(residentId),
          ammo: res.ammo ?? readLocalAmmo(residentId),
          spent: res.spent ?? (res.ok ? cost : 0),
          error: res.error,
        };
      }
    } catch {
      // Fall back cleanly if SQL migration hasn't run yet
    }
  }

  const curBal = readLocalBalance(residentId);
  const curAmmo = readLocalAmmo(residentId);
  if (curBal < cost) {
    return {
      ok: false,
      balance: curBal,
      ammo: curAmmo,
      spent: 0,
      error: `Need ${cost} ChristCoins! Play Santa's Gift Heist (+150) first.`,
    };
  }

  const nextBal = curBal - cost;
  const nextAmmo = curAmmo + safeCount;
  writeLocalBalance(residentId, nextBal);
  writeLocalAmmo(residentId, nextAmmo);
  return {
    ok: true,
    balance: nextBal,
    ammo: nextAmmo,
    spent: cost,
  };
}

export async function recordSnowballThrown(residentId: string): Promise<number> {
  const nextLocal = Math.max(0, readLocalAmmo(residentId) - 1);
  writeLocalAmmo(residentId, nextLocal);

  const supabase = getSupabaseClient();
  if (supabase && UUID_REGEX.test(residentId)) {
    try {
      const { data, error } = await supabase.rpc('consume_snowball', {
        p_resident_id: residentId,
      });
      const res = data as { ammo?: number } | null;
      if (!error && typeof res?.ammo === 'number') {
        writeLocalAmmo(residentId, res.ammo);
        return res.ammo;
      }
    } catch {
      // Ignore fallback
    }
  }
  return nextLocal;
}

export async function rewardSnowballPlayerHit(
  shooterId: string,
  targetId: string,
  hitKey: string
): Promise<{
  ok: boolean;
  awarded: number;
  balance: number;
  error?: string;
}> {
  const supabase = getSupabaseClient();
  if (supabase && UUID_REGEX.test(shooterId) && UUID_REGEX.test(targetId)) {
    try {
      const { data, error } = await supabase.rpc('claim_snowball_hit_reward', {
        p_shooter_id: shooterId,
        p_target_id: targetId,
        p_hit_key: hitKey,
      });
      const res = data as {
        ok?: boolean;
        awarded?: number;
        balance?: number;
        error?: string;
      } | null;

      if (!error && res) {
        if (typeof res.balance === 'number') {
          writeLocalBalance(shooterId, res.balance);
        }
        return {
          ok: Boolean(res.ok),
          awarded: res.awarded ?? (res.ok ? SNOWBALL_HIT_REWARD_COINS : 0),
          balance: res.balance ?? readLocalBalance(shooterId),
          error: res.error,
        };
      }
    } catch {
      // Fall back cleanly if SQL migration hasn't run yet
    }
  }

  const nextBal = readLocalBalance(shooterId) + SNOWBALL_HIT_REWARD_COINS;
  writeLocalBalance(shooterId, nextBal);
  return {
    ok: true,
    awarded: SNOWBALL_HIT_REWARD_COINS,
    balance: nextBal,
  };
}
