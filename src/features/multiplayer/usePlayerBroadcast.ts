import { useCallback, useEffect, useRef } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { VehicleKind } from '../../data/bikes';
import type { PlayerRuntimeState } from '../../types/game';
import type { PlayerChatBroadcast, PlayerMoveBroadcast } from './multiplayerTypes';

interface UsePlayerBroadcastOptions {
  channel: RealtimeChannel | null;
  residentId: string;
  username: string;
  outfitId: string;
  vehicleKind: VehicleKind | null;
  passengerOf: string | null;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  enabled: boolean;
}

const BROADCAST_INTERVAL_MS = 120;

/**
 * Throttled (~8 Hz) Supabase Realtime Broadcast emitter for local player transform & animation.
 * Delta-suppressed when stationary and never writes movement frames to PostgreSQL.
 */
export function usePlayerBroadcast({
  channel,
  residentId,
  username,
  outfitId,
  vehicleKind,
  passengerOf,
  playerStateRef,
  enabled,
}: UsePlayerBroadcastOptions): { sendChatBroadcast: (message: string) => void } {
  const lastSentRef = useRef<{
    x: number;
    y: number;
    z: number;
    rotY: number;
    anim: string;
    outfitId: string;
    vehicleKind: VehicleKind | null;
    passengerOf: string | null;
    ts: number;
  } | null>(null);

  useEffect(() => {
    if (!channel || !enabled) return;

    const timer = window.setInterval(() => {
      const p = playerStateRef.current;
      const prev = lastSentRef.current;
      const now = Date.now();

      const movedEnough =
        !prev ||
        Math.abs(p.x - prev.x) > 0.04 ||
        Math.abs(p.y - prev.y) > 0.04 ||
        Math.abs(p.z - prev.z) > 0.04 ||
        Math.abs(p.rotY - prev.rotY) > 0.05 ||
        p.anim !== prev.anim ||
        outfitId !== prev.outfitId ||
        vehicleKind !== prev.vehicleKind ||
        passengerOf !== prev.passengerOf ||
        now - prev.ts > 4000;

      if (!movedEnough) return;

      const payload: PlayerMoveBroadcast = {
        residentId,
        username,
        outfitId,
        x: Number(p.x.toFixed(3)),
        y: Number(p.y.toFixed(3)),
        z: Number(p.z.toFixed(3)),
        rotY: Number(p.rotY.toFixed(3)),
        anim: p.anim,
        vehicleKind,
        passengerOf,
        ts: now,
      };

      lastSentRef.current = {
        x: payload.x,
        y: payload.y,
        z: payload.z,
        rotY: payload.rotY,
        anim: payload.anim,
        outfitId: payload.outfitId,
        vehicleKind: payload.vehicleKind,
        passengerOf: payload.passengerOf ?? null,
        ts: now,
      };

      channel
        .send({
          type: 'broadcast',
          event: 'player_state',
          payload,
        })
        .catch(() => {});
    }, BROADCAST_INTERVAL_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [channel, enabled, residentId, username, outfitId, vehicleKind, passengerOf, playerStateRef]);

  const sendChatBroadcast = useCallback(
    (message: string) => {
      if (!channel || !enabled) return;
      const trimmed = message.trim().slice(0, 80);
      if (!trimmed) return;
      const payload: PlayerChatBroadcast = {
        residentId,
        username,
        message: trimmed,
        ts: Date.now(),
      };
      channel
        .send({
          type: 'broadcast',
          event: 'player_chat',
          payload,
        })
        .catch(() => {});
    },
    [channel, enabled, residentId, username]
  );

  return { sendChatBroadcast };
}
