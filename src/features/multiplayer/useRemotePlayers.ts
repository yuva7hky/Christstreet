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
 * Pure session-isolation filter tested across Solo, Co-op, Multiplayer Race, and 20+ player public rooms.
 * - Solo mission (`hideAll`): sees 0 remote players.
 * - Shared group mission (`localMissionSessionId` set): sees ONLY teammates sharing that exact `missionSessionId`.
 * - Public village (`localMissionSessionId` null): sees ONLY public players not inside any mission.
 */
export function partitionRemotePlayersBySession(
  onlinePlayers: PresencePlayerMeta[],
  localResidentId: string,
  hideAllRemotePlayers: boolean,
  localMissionSessionId: string | null
): {
  visibleMetas: PresencePlayerMeta[];
  allowedIds: Set<string>;
  hiddenIds: Set<string>;
} {
  const visibleMetas: PresencePlayerMeta[] = [];
  const allowedIds = new Set<string>();
  const hiddenIds = new Set<string>();

  for (const meta of onlinePlayers) {
    if (meta.residentId === localResidentId) continue;

    if (hideAllRemotePlayers) {
      hiddenIds.add(meta.residentId);
      continue;
    }

    if (localMissionSessionId) {
      if (meta.missionSessionId === localMissionSessionId) {
        visibleMetas.push(meta);
        allowedIds.add(meta.residentId);
      } else {
        hiddenIds.add(meta.residentId);
      }
    } else {
      if (meta.inMission || meta.missionSessionId) {
        hiddenIds.add(meta.residentId);
      } else {
        visibleMetas.push(meta);
        allowedIds.add(meta.residentId);
      }
    }
  }

  return { visibleMetas, allowedIds, hiddenIds };
}

/**
 * Maintains interpolated remote player state in mutable refs while exposing
 * only the active remote player ID list to React when players join or leave.
 * Supports solo isolation AND multi-group mission visibility without leaking into public world.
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
  const allowedIdsRef = useRef<Set<string>>(new Set());
  const hideAllRef = useRef<boolean>(hideAllRemotePlayers);
  const localSessionRef = useRef<string | null>(localMissionSessionId);
  hideAllRef.current = hideAllRemotePlayers;
  localSessionRef.current = localMissionSessionId;

  const [remoteIds, setRemoteIds] = useState<string[]>([]);

  // Sync presence additions & removals cleanly
  useEffect(() => {
    const activeIds = new Set<string>();
    const map = remoteMapRef.current;

    const { visibleMetas, allowedIds, hiddenIds } = partitionRemotePlayersBySession(
      onlinePlayers,
      localResidentId,
      hideAllRemotePlayers,
      localMissionSessionId
    );

    hiddenMissionIdsRef.current = hiddenIds;
    allowedIdsRef.current = allowedIds;

    for (const meta of visibleMetas) {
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
        hideAllRef.current ||
        hiddenMissionIdsRef.current.has(p.residentId) ||
        (localSessionRef.current !== null && !allowedIdsRef.current.has(p.residentId)) ||
        !allowedIdsRef.current.has(p.residentId)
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
      if (
        !c ||
        c.residentId === localResidentId ||
        !c.message ||
        hideAllRef.current ||
        !allowedIdsRef.current.has(c.residentId)
      ) {
        return;
      }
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
