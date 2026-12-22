import { getSupabaseClient } from '../../lib/supabaseClient';
import { BIKE_RACE_REWARD_COINS, type BikeRaceMode } from './bikeRaceTypes';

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
    return `local-race-${crypto.randomUUID()}`;
  }
  return `local-race-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function startBikeRaceAttempt(
  residentId: string,
  mode: BikeRaceMode,
  sessionKey: string,
  participantCount: number
): Promise<{ attemptId: string; balance: number }> {
  const fallback = readLocalBalance(residentId);
  const supabase = getSupabaseClient();
  if (!supabase || !UUID_REGEX.test(residentId)) {
    return { attemptId: createLocalAttemptId(), balance: fallback };
  }

  try {
    const { data, error } = await supabase.rpc('start_bike_race_attempt', {
      p_resident_id: residentId,
      p_mode: mode,
      p_session_key: sessionKey,
      p_participant_count: participantCount,
    });
    const res = data as { ok?: boolean; attempt_id?: string; balance?: number } | null;
    if (!error && res?.ok && res.attempt_id) {
      const bal = typeof res.balance === 'number' ? res.balance : fallback;
      writeLocalBalance(residentId, bal);
      return { attemptId: res.attempt_id, balance: bal };
    }
  } catch {
    // Offline fallback
  }

  return { attemptId: createLocalAttemptId(), balance: fallback };
}

export async function claimBikeRaceReward(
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
      const { data, error } = await supabase.rpc('claim_bike_race_reward', {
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
            typeof res.balance === 'number' ? res.balance : curLocal + BIKE_RACE_REWARD_COINS;
          writeLocalBalance(residentId, nextBal);
          return {
            ok: true,
            awarded: res.awarded ?? BIKE_RACE_REWARD_COINS,
            balance: nextBal,
            serverValidated: true,
          };
        }
        return {
          ok: false,
          awarded: 0,
          balance: typeof res.balance === 'number' ? res.balance : curLocal,
          serverValidated: true,
          error: res.duplicate ? 'Reward already claimed for this race.' : res.error,
        };
      }
    } catch {
      // Fall through to offline fallback below
    }
  }

  const nextBal = curLocal + BIKE_RACE_REWARD_COINS;
  writeLocalBalance(residentId, nextBal);
  return {
    ok: true,
    awarded: BIKE_RACE_REWARD_COINS,
    balance: nextBal,
    serverValidated: false,
  };
}

export async function finishBikeRaceAttempt(
  attemptId: string | null,
  status: 'failed' | 'cancelled'
): Promise<void> {
  if (!attemptId) return;
  const supabase = getSupabaseClient();
  if (!supabase || !UUID_REGEX.test(attemptId)) return;
  try {
    await supabase.rpc('finish_bike_race_attempt', {
      p_attempt_id: attemptId,
      p_status: status,
    });
  } catch {
    // Non-critical cleanup
  }
}
