import { useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type {
  PlayerChatBroadcast,
  PlayerMoveBroadcast,
  PresencePlayerMeta,
  RemotePlayerRuntime,
} from './multiplayerTypes';

interface UseRemotePlayersOptions {
  channel: RealtimeChannel | null;
  localResidentId: string;
  onlinePlayers: PresencePlayerMeta[];
  hideAllRemotePlayers?: boolean;
  localMissionSessionId?: string | null;
}

/**
 * Maintains interpolated remote player state in mutable refs while exposing
 * only the active remote player ID list to React when players join or leave.
 * Supports solo isolation AND 2-player co-op session visibility without altering public world.
 */
export function useRemotePlayers({
  channel,
  localResidentId,
  onlinePlayers,
  hideAllRemotePlayers = false,
  localMissionSessionId = null,
}: UseRemotePlayersOptions) {
  const remoteMapRef = useRef<Map<string, RemotePlayerRuntime>>(new Map());
  const hiddenMissionIdsRef = useRef<Set<string>>(new Set());
  const [remoteIds, setRemoteIds] = useState<string[]>([]);

  // Sync presence additions & removals cleanly
  useEffect(() => {
    const activeIds = new Set<string>();
    const missionHidden = new Set<string>();
    const map = remoteMapRef.current;

    for (const meta of onlinePlayers) {
      if (meta.residentId === localResidentId) continue;

      const sameCoopSession =
        Boolean(localMissionSessionId) &&
        meta.missionSessionId === localMissionSessionId;

      if (!sameCoopSession && (meta.inMission || meta.missionSessionId)) {
        missionHidden.add(meta.residentId);
        continue;
      }
      if (hideAllRemotePlayers && !sameCoopSession) {
        missionHidden.add(meta.residentId);
        continue;
      }
      activeIds.add(meta.residentId);

      const existing = map.get(meta.residentId);
      if (!existing) {
        map.set(meta.residentId, {
          residentId: meta.residentId,
          username: meta.username,
          outfitId: meta.outfitId,
          currentX: meta.x,
          currentY: 0.02,
          currentZ: meta.z,
          currentRotY: 0,
          targetX: meta.x,
          targetY: 0.02,
          targetZ: meta.z,
          targetRotY: 0,
          anim: 'idle',
          vehicleKind: null,
          passengerOf: null,
          lastSeenAt: Date.now(),
        });
      } else {
        existing.outfitId = meta.outfitId;
        existing.username = meta.username;
      }
    }

    hiddenMissionIdsRef.current = missionHidden;

    for (const key of Array.from(map.keys())) {
      if (!activeIds.has(key)) {
        map.delete(key);
      }
    }

    setRemoteIds(Array.from(activeIds));
  }, [onlinePlayers, localResidentId, hideAllRemotePlayers, localMissionSessionId]);

  // Listen for throttled movement broadcasts
  useEffect(() => {
    if (!channel) return;

    channel.on('broadcast', { event: 'player_state' }, (msg) => {
      const p = msg.payload as PlayerMoveBroadcast | undefined;
      if (
        !p ||
        p.residentId === localResidentId ||
        hiddenMissionIdsRef.current.has(p.residentId) ||
        (hideAllRemotePlayers && !localMissionSessionId)
      ) {
        return;
      }

      const map = remoteMapRef.current;
      const existing = map.get(p.residentId);
      if (existing) {
        existing.targetX = p.x;
        existing.targetY = p.y;
        existing.targetZ = p.z;
        existing.targetRotY = p.rotY;
        existing.anim = p.anim;
        existing.outfitId = p.outfitId;
        existing.vehicleKind = p.vehicleKind;
        existing.passengerOf = p.passengerOf ?? null;
        existing.lastSeenAt = Date.now();
      } else {
        map.set(p.residentId, {
          residentId: p.residentId,
          username: p.username,
          outfitId: p.outfitId,
          currentX: p.x,
          currentY: p.y,
          currentZ: p.z,
          currentRotY: p.rotY,
          targetX: p.x,
          targetY: p.y,
          targetZ: p.z,
          targetRotY: p.rotY,
          anim: p.anim,
          vehicleKind: p.vehicleKind,
          passengerOf: p.passengerOf ?? null,
          lastSeenAt: Date.now(),
        });
        setRemoteIds((prev) =>
          prev.includes(p.residentId) ? prev : [...prev, p.residentId]
        );
      }
    });

    channel.on('broadcast', { event: 'player_chat' }, (msg) => {
      const c = msg.payload as PlayerChatBroadcast | undefined;
      if (!c || c.residentId === localResidentId || !c.message) return;
      const existing = remoteMapRef.current.get(c.residentId);
      if (existing) {
        existing.chatMessage = c.message;
        existing.chatExpiresAt = Date.now() + 7000;
      }
    });
  }, [channel, localResidentId]);

  return {
    remoteMapRef,
    remoteIds,
  };
}
