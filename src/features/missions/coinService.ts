import { getSupabaseClient } from '../../lib/supabaseClient';
import { HEIST_REWARD_COINS } from './heistTypes';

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
    // Ignore storage quota errors on private browsing tabs
  }
}

function createLocalAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `local-${crypto.randomUUID()}`;
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function fetchChristCoinsBalance(residentId: string): Promise<number> {
  const cached = readLocalBalance(residentId);
  const supabase = getSupabaseClient();
  if (!supabase || !UUID_REGEX.test(residentId)) {
    return cached;
  }

  try {
    const { data, error } = await supabase
      .from('resident_wallets')
      .select('balance')
      .eq('resident_id', residentId)
      .maybeSingle();

    if (error) {
      return cached;
    }

    const remote = typeof data?.balance === 'number' ? data.balance : 0;
    writeLocalBalance(residentId, remote);
    return remote;
  } catch {
    return cached;
  }
}

export async function startServerHeistAttempt(
  residentId: string,
  hidingTreeId: string
): Promise<{ attemptId: string; balance: number; serverBacked: boolean }> {
  const fallbackBalance = readLocalBalance(residentId);
  const supabase = getSupabaseClient();
  if (!supabase || !UUID_REGEX.test(residentId)) {
    return {
      attemptId: createLocalAttemptId(),
      balance: fallbackBalance,
      serverBacked: false,
    };
  }

  try {
    const { data, error } = await supabase.rpc('start_heist_attempt', {
      p_resident_id: residentId,
      p_hiding_tree_id: hidingTreeId,
    });

    const res = data as { ok?: boolean; attempt_id?: string; balance?: number } | null;
    if (!error && res?.ok && res.attempt_id) {
      const bal = typeof res.balance === 'number' ? res.balance : fallbackBalance;
      writeLocalBalance(residentId, bal);
      return {
        attemptId: res.attempt_id,
        balance: bal,
        serverBacked: true,
      };
    }
  } catch {
    // Fall back safely if migration hasn't been applied yet
  }

  return {
    attemptId: createLocalAttemptId(),
    balance: fallbackBalance,
    serverBacked: false,
  };
}

export async function claimHeistReward(
  residentId: string,
  attemptId: string
): Promise<{
  ok: boolean;
  awarded: number;
  balance: number;
  serverValidated: boolean;
  error?: string;
}> {
  const currentLocal = readLocalBalance(residentId);
  const supabase = getSupabaseClient();

  if (supabase && UUID_REGEX.test(residentId) && UUID_REGEX.test(attemptId)) {
    try {
      const { data, error } = await supabase.rpc('claim_heist_reward', {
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
          const nextBal = typeof res.balance === 'number' ? res.balance : currentLocal + HEIST_REWARD_COINS;
          writeLocalBalance(residentId, nextBal);
          return {
            ok: true,
            awarded: res.awarded ?? HEIST_REWARD_COINS,
            balance: nextBal,
            serverValidated: true,
          };
        }
        return {
          ok: false,
          awarded: 0,
          balance: typeof res.balance === 'number' ? res.balance : currentLocal,
          serverValidated: true,
          error: res.error ?? 'Could not validate mission reward.',
        };
      }
    } catch {
      // Fall back safely below if migration RPC is not installed yet
    }
  }

  // Offline / pre-migration prototype fallback (guarantees single claim per attemptId in session)
  const claimedSetKey = `cs_claimed_${attemptId}`;
  try {
    if (window.sessionStorage.getItem(claimedSetKey)) {
      return {
        ok: false,
        awarded: 0,
        balance: currentLocal,
        serverValidated: false,
        error: 'Reward already claimed for this attempt.',
      };
    }
    window.sessionStorage.setItem(claimedSetKey, '1');
  } catch {
    // ignore storage errors
  }

  const nextBalance = currentLocal + HEIST_REWARD_COINS;
  writeLocalBalance(residentId, nextBalance);
  return {
    ok: true,
    awarded: HEIST_REWARD_COINS,
    balance: nextBalance,
    serverValidated: false,
  };
}

export async function markHeistAttemptFailed(
  residentId: string,
  attemptId: string | null
): Promise<void> {
  if (!attemptId || !UUID_REGEX.test(residentId) || !UUID_REGEX.test(attemptId)) {
    return;
  }
  const supabase = getSupabaseClient();
  if (!supabase) return;
  try {
    await supabase.rpc('fail_heist_attempt', {
      p_resident_id: residentId,
      p_attempt_id: attemptId,
    });
  } catch {
    // Ignore
  }
}
