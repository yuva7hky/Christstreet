import { getSupabaseClient } from '../../lib/supabaseClient';
import { SLEIGH_SOLO_REWARD_COINS, type StolenSleighMode } from './stolenSleighTypes';

const LOCAL_BALANCE_KEY = 'cs_christ_coins_';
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

function createLocalAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `local-sleigh-${crypto.randomUUID()}`;
  }
  return `local-sleigh-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function startStolenSleighAttempt(
  hostId: string,
  mode: StolenSleighMode,
  partnerId: string | null = null
): Promise<{ attemptId: string; balance: number }> {
  const fallback = readLocalBalance(hostId);
  const supabase = getSupabaseClient();
  if (!supabase || !UUID_REGEX.test(hostId)) {
    return { attemptId: createLocalAttemptId(), balance: fallback };
  }

  try {
    const { data, error } = await supabase.rpc('start_stolen_sleigh_attempt', {
      p_host_id: hostId,
      p_mode: mode,
      p_partner_id: partnerId,
    });
    const res = data as { ok?: boolean; attempt_id?: string; balance?: number } | null;
    if (!error && res?.ok && res.attempt_id) {
      const bal = typeof res.balance === 'number' ? res.balance : fallback;
      writeLocalBalance(hostId, bal);
      return { attemptId: res.attempt_id, balance: bal };
    }
  } catch {
    // Safe offline/pre-migration fallback
  }

  return { attemptId: createLocalAttemptId(), balance: fallback };
}

export async function claimStolenSleighSoloReward(
  residentId: string,
  attemptId: string
): Promise<{
  ok: boolean;
  awarded: number;
  balance: number;
  serverValidated: boolean;
  error?: string;
}> {
  const curLocal = readLocalBalance(residentId);
  const supabase = getSupabaseClient();

  if (supabase && UUID_REGEX.test(residentId) && UUID_REGEX.test(attemptId)) {
    try {
      const { data, error } = await supabase.rpc('claim_stolen_sleigh_solo_reward', {
        p_resident_id: residentId,
        p_attempt_id: attemptId,
      });
      const res = data as {
        ok?: boolean;
        awarded?: number;
        balance?: number;
        duplicate?: boolean;
        error?: string;
      } | null;
      if (!error && res) {
        if (res.ok) {
          const nextBal =
            typeof res.balance === 'number' ? res.balance : curLocal + SLEIGH_SOLO_REWARD_COINS;
          writeLocalBalance(residentId, nextBal);
          return {
            ok: true,
            awarded: res.awarded ?? SLEIGH_SOLO_REWARD_COINS,
            balance: nextBal,
            serverValidated: true,
          };
        }
        return {
          ok: false,
          awarded: 0,
          balance: typeof res.balance === 'number' ? res.balance : curLocal,
          serverValidated: true,
          error: res.error,
        };
      }
    } catch {
      // Safe local fallback
    }
  }

  const key = `cs_sleigh_claimed_${attemptId}`;
  try {
    if (window.sessionStorage.getItem(key)) {
      return {
        ok: false,
        awarded: 0,
        balance: curLocal,
        serverValidated: false,
        error: 'Reward already claimed.',
      };
    }
    window.sessionStorage.setItem(key, '1');
  } catch {
    // Ignore
  }

  const nextBal = curLocal + SLEIGH_SOLO_REWARD_COINS;
  writeLocalBalance(residentId, nextBal);
  return {
    ok: true,
    awarded: SLEIGH_SOLO_REWARD_COINS,
    balance: nextBal,
    serverValidated: false,
  };
}

export async function finishStolenSleighAttempt(
  attemptId: string | null,
  status: 'completed' | 'failed' | 'cancelled'
): Promise<void> {
  if (!attemptId || !UUID_REGEX.test(attemptId)) return;
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.rpc('finish_stolen_sleigh_attempt', {
      p_attempt_id: attemptId,
      p_status: status,
    });
  } catch {
    // Ignore
  }
}
