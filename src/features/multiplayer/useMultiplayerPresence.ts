import { useEffect, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { getSupabaseClient } from '../../lib/supabaseClient';
import {
  WORLD_REALTIME_CHANNEL,
  type PresencePlayerMeta,
} from './multiplayerTypes';

interface UseMultiplayerPresenceOptions {
  enabled: boolean;
  localMeta: PresencePlayerMeta | null;
}

/**
 * Manages Supabase Realtime Presence on the shared world channel.
 * Tracks real online/offline players without ever treating Presence as a movement transport.
 */
export function useMultiplayerPresence({
  enabled,
  localMeta,
}: UseMultiplayerPresenceOptions) {
  const [channel, setChannel] = useState<RealtimeChannel | null>(null);
  const [onlinePlayers, setOnlinePlayers] = useState<PresencePlayerMeta[]>([]);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!enabled || !localMeta || !supabase) {
      setChannel(null);
      setOnlinePlayers(localMeta ? [localMeta] : []);
      return;
    }

    const ch = supabase.channel(WORLD_REALTIME_CHANNEL, {
      config: {
        presence: {
          key: localMeta.residentId,
        },
      },
    });

    const syncFromPresence = () => {
      const state = ch.presenceState<PresencePlayerMeta>();
      const list: PresencePlayerMeta[] = [];
      for (const entries of Object.values(state)) {
        if (entries && entries.length > 0) {
          list.push(entries[0]);
        }
      }
      setOnlinePlayers(list);
    };

    ch.on('presence', { event: 'sync' }, syncFromPresence);
    ch.on('presence', { event: 'join' }, syncFromPresence);
    ch.on('presence', { event: 'leave' }, syncFromPresence);

    ch.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await ch.track(localMeta);
      }
    });

    setChannel(ch);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        ch.track(localMeta).catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      ch.untrack().catch(() => {});
      supabase.removeChannel(ch);
      setChannel(null);
    };
    // Intentionally reconnect only when enabled or residentId changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, localMeta?.residentId]);

  // Update presence metadata cleanly when outfit or solo/co-op mission session changes
  useEffect(() => {
    if (!channel || !localMeta) return;
    channel.track(localMeta).catch(() => {});
  }, [channel, localMeta?.outfitId, localMeta?.inMission, localMeta?.missionSessionId]);

  const onlineCount = Math.max(
    localMeta ? 1 : 0,
    onlinePlayers.length
  );

  return {
    channel,
    onlinePlayers,
    onlineCount,
  };
}
