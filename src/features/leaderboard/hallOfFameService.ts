import { getSupabaseClient } from '../../lib/supabaseClient';
import type { SampleResidentHouse } from '../../types/game';

export interface HallOfFameEntry {
  rank: number;
  residentId: string;
  username: string;
  plotId: string;
  plotIndex: number;
  balance: number;
  updatedAtMs: number;
}

const LOCAL_BALANCE_KEY = 'cs_christ_coins_';

function readOfflineCachedBalance(residentId: string): number {
  if (typeof window === 'undefined') return 0;
  try {
    const raw = window.localStorage.getItem(`${LOCAL_BALANCE_KEY}${residentId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

export function formatChristCoins(amount: number): string {
  return `${Math.max(0, Math.floor(amount)).toLocaleString('en-US')} CC`;
}

/**
 * Deterministic comparator for Hall of Fame ranking across all 420+ residents:
 * 1) Highest ChristCoins balance first
 * 2) Earlier earner (ascending updatedAtMs) on non-zero ties
 * 3) Permanent residential plotIndex ascending
 * 4) Lexicographical username & residentId tie-breakers
 */
export function compareHallOfFameEntries(
  a: Omit<HallOfFameEntry, 'rank'>,
  b: Omit<HallOfFameEntry, 'rank'>
): number {
  if (b.balance !== a.balance) {
    return b.balance - a.balance;
  }
  if (a.balance > 0 && a.updatedAtMs !== b.updatedAtMs) {
    return a.updatedAtMs - b.updatedAtMs;
  }
  if (a.plotIndex !== b.plotIndex) {
    return a.plotIndex - b.plotIndex;
  }
  const userCmp = a.username.localeCompare(b.username);
  if (userCmp !== 0) return userCmp;
  return a.residentId.localeCompare(b.residentId);
}

/**
 * Builds ranked leaderboard entries from server-authoritative `resident_wallets`
 * merged with all registered residents. Falls back read-only when offline.
 */
export function buildRankedLeaderboard(
  houses: SampleResidentHouse[],
  walletRows: Array<{ resident_id: string; balance: number; updated_at?: string | null }>,
  offlineFallback: boolean
): HallOfFameEntry[] {
  const walletMap = new Map<string, { balance: number; updatedAtMs: number }>();
  for (const row of walletRows) {
    const bal =
      typeof row.balance === 'number' && Number.isFinite(row.balance) && row.balance >= 0
        ? Math.floor(row.balance)
        : 0;
    const ts = row.updated_at ? Date.parse(row.updated_at) : Number.MAX_SAFE_INTEGER;
    walletMap.set(row.resident_id, {
      balance: bal,
      updatedAtMs: Number.isFinite(ts) ? ts : Number.MAX_SAFE_INTEGER,
    });
  }

  const raw: Array<Omit<HallOfFameEntry, 'rank'>> = houses.map((h) => {
    const wallet = walletMap.get(h.residentId);
    const balance = wallet
      ? wallet.balance
      : offlineFallback
        ? readOfflineCachedBalance(h.residentId)
        : 0;

    return {
      residentId: h.residentId,
      username: h.username,
      plotId: h.plot.plotId,
      plotIndex: h.plot.plotIndex,
      balance,
      updatedAtMs: wallet?.updatedAtMs ?? Number.MAX_SAFE_INTEGER,
    };
  });

  raw.sort(compareHallOfFameEntries);

  return raw.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

/**
 * Fetches server-authoritative ChristCoins balances from Supabase `resident_wallets`
 * across all registered residents and computes sorted Hall of Fame rankings.
 */
export async function fetchHallOfFameRankings(
  houses: SampleResidentHouse[]
): Promise<{ entries: HallOfFameEntry[]; serverBacked: boolean }> {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      entries: buildRankedLeaderboard(houses, [], true),
      serverBacked: false,
    };
  }

  try {
    const { data, error } = await supabase
      .from('resident_wallets')
      .select('resident_id, balance, updated_at')
      .limit(2000);

    if (error || !Array.isArray(data)) {
      return {
        entries: buildRankedLeaderboard(houses, [], true),
        serverBacked: false,
      };
    }

    return {
      entries: buildRankedLeaderboard(
        houses,
        data as Array<{ resident_id: string; balance: number; updated_at?: string | null }>,
        false
      ),
      serverBacked: true,
    };
  } catch {
    return {
      entries: buildRankedLeaderboard(houses, [], true),
      serverBacked: false,
    };
  }
}

/**
 * Returns the compact card rows around the logged-in resident:
 * - Middle ranks (2..419): [Above, Current (highlighted in center), Below]
 * - Rank 1: [Rank 1, Rank 2, Rank 3] (no fake above row)
 * - Rank 420 (last): [Rank 419, Rank 420] (no fake below row)
 */
export function getCompactHallOfFameSlice(
  entries: HallOfFameEntry[],
  currentResidentId: string
): HallOfFameEntry[] {
  if (entries.length === 0) return [];
  const idx = entries.findIndex((e) => e.residentId === currentResidentId);
  if (idx === -1) {
    return entries.slice(0, Math.min(3, entries.length));
  }
  if (idx === 0) {
    return entries.slice(0, Math.min(3, entries.length));
  }
  if (idx === entries.length - 1) {
    return entries.slice(Math.max(0, idx - 1), idx + 1);
  }
  return entries.slice(idx - 1, idx + 2);
}
