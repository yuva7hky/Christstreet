import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabaseClient } from '../../lib/supabaseClient';
import type { SampleResidentHouse } from '../../types/game';
import {
  fetchHallOfFameRankings,
  getCompactHallOfFameSlice,
  type HallOfFameEntry,
} from './hallOfFameService';

interface UseHallOfFameOptions {
  houses: SampleResidentHouse[];
  currentResidentId: string;
  coinsBalance: number;
  enabled: boolean;
}

export function useHallOfFame({
  houses,
  currentResidentId,
  coinsBalance,
  enabled,
}: UseHallOfFameOptions) {
  const [entries, setEntries] = useState<HallOfFameEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [serverBacked, setServerBacked] = useState<boolean>(false);
  const [compactOpen, setCompactOpen] = useState<boolean>(false);
  const [fullOpen, setFullOpen] = useState<boolean>(false);

  const housesRef = useRef(houses);
  housesRef.current = houses;
  const debounceTimerRef = useRef<number | null>(null);

  const refreshLeaderboard = useCallback(async () => {
    if (housesRef.current.length === 0) return;
    setLoading(true);
    try {
      const res = await fetchHallOfFameRankings(housesRef.current);
      setEntries(res.entries);
      setServerBacked(res.serverBacked);
    } finally {
      setLoading(false);
    }
  }, []);

  // Initial load & refresh when resident list changes
  useEffect(() => {
    if (!enabled || houses.length === 0) return;
    void refreshLeaderboard();
  }, [enabled, houses, currentResidentId, refreshLeaderboard]);

  // Re-fetch authoritative server balances shortly after any local ChristCoins change
  useEffect(() => {
    if (!enabled) return;
    const t = window.setTimeout(() => {
      void refreshLeaderboard();
    }, 350);
    return () => window.clearTimeout(t);
  }, [coinsBalance, enabled, refreshLeaderboard]);

  // Live Supabase Postgres Realtime subscription on resident_wallets + clean unmount cleanup
  useEffect(() => {
    if (!enabled) return;
    const supabase = getSupabaseClient();
    if (!supabase) return;

    const ch = supabase
      .channel('christ-street:hall-of-fame:wallets')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'resident_wallets' },
        () => {
          if (debounceTimerRef.current !== null) {
            window.clearTimeout(debounceTimerRef.current);
          }
          debounceTimerRef.current = window.setTimeout(() => {
            debounceTimerRef.current = null;
            void refreshLeaderboard();
          }, 700);
        }
      )
      .subscribe();

    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      supabase.removeChannel(ch);
    };
  }, [enabled, refreshLeaderboard]);

  // Periodic refresh fallback while compact card or full leaderboard is open
  useEffect(() => {
    if (!enabled || (!compactOpen && !fullOpen)) return;
    void refreshLeaderboard();
    const id = window.setInterval(() => {
      void refreshLeaderboard();
    }, 25000);
    return () => window.clearInterval(id);
  }, [compactOpen, enabled, fullOpen, refreshLeaderboard]);

  const compactRows = useMemo(
    () => getCompactHallOfFameSlice(entries, currentResidentId),
    [entries, currentResidentId]
  );

  const currentRankIndex = useMemo(
    () => entries.findIndex((e) => e.residentId === currentResidentId),
    [entries, currentResidentId]
  );

  const currentEntry = currentRankIndex >= 0 ? entries[currentRankIndex] : null;

  const openCompact = useCallback(() => {
    setCompactOpen(true);
    setFullOpen(false);
  }, []);

  const closeCompact = useCallback(() => {
    setCompactOpen(false);
  }, []);

  const openFull = useCallback(() => {
    setFullOpen(true);
  }, []);

  const closeFull = useCallback(() => {
    setFullOpen(false);
  }, []);

  return {
    entries,
    compactRows,
    currentRankIndex,
    currentEntry,
    loading,
    serverBacked,
    compactOpen,
    fullOpen,
    openCompact,
    closeCompact,
    openFull,
    closeFull,
  };
}
