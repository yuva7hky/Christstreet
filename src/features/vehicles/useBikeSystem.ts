import { useCallback, useEffect, useRef, useState } from 'react';
import {
  pickRandomVehicleKind,
  SIDEWALK_BIKE_SPOTS,
  VEHICLE_CATALOG,
  type VehicleKind,
} from '../../data/bikes';
import { getGroundSurfaceAt } from '../../game/physics/ground';
import type { PlayerRuntimeState } from '../../types/game';

export interface ActiveWorldBike {
  instanceId: string;
  kind: VehicleKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  /** Origin sidewalk spot ID if spawned from a pad */
  originSpotId: string | null;
  /** True after player rides and dismounts it elsewhere (vanishes once player leaves far away) */
  abandoned: boolean;
}

const MOUNT_RADIUS = 2.8;
const ORIGIN_RESPAWN_DISTANCE = 22;
const ABANDON_VANISH_DISTANCE = 32;

function createInitialParkedBikes(): ActiveWorldBike[] {
  return SIDEWALK_BIKE_SPOTS.map((spot) => ({
    instanceId: `bike-${spot.id}-0`,
    kind: pickRandomVehicleKind(),
    x: spot.x,
    y: getGroundSurfaceAt(spot.x, spot.z).groundY,
    z: spot.z,
    rotY: spot.rotY,
    originSpotId: spot.id,
    abandoned: false,
  }));
}

/**
 * Manages sidewalk bike spawning, mounting/dismounting, origin respawn after riding away,
 * and automatic vanishing of abandoned bikes left along roads.
 */
export function useBikeSystem({
  playerStateRef,
  ridingSpeedRef: externalRidingSpeedRef,
  disabled = false,
}: {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  ridingSpeedRef?: React.MutableRefObject<number | null>;
  disabled?: boolean;
}) {
  const [parkedBikes, setParkedBikes] = useState<ActiveWorldBike[]>(() =>
    createInitialParkedBikes()
  );
  const [ridingBike, setRidingBike] = useState<ActiveWorldBike | null>(null);
  const [nearbyBike, setNearbyBike] = useState<ActiveWorldBike | null>(null);

  const parkedBikesRef = useRef<ActiveWorldBike[]>(parkedBikes);
  parkedBikesRef.current = parkedBikes;

  const ridingBikeRef = useRef<ActiveWorldBike | null>(ridingBike);
  ridingBikeRef.current = ridingBike;

  const internalRidingSpeedRef = useRef<number | null>(null);
  const ridingSpeedRef = externalRidingSpeedRef ?? internalRidingSpeedRef;
  const riderOffsetYRef = useRef<number>(0);

  // Origin sidewalk spot awaiting respawn until player rides > ORIGIN_RESPAWN_DISTANCE away
  const pendingRespawnsRef = useRef<Set<string>>(new Set());
  const spawnCounterRef = useRef<number>(1);
  const lastNearbyIdRef = useRef<string | null>(null);

  const toggleMountOrDismount = useCallback(() => {
    if (disabled) return false;

    const currentRide = ridingBikeRef.current;
    const p = playerStateRef.current;

    // 1. Dismount currently ridden bike right where player is
    if (currentRide) {
      const parked: ActiveWorldBike = {
        ...currentRide,
        x: p.x,
        y: getGroundSurfaceAt(p.x, p.z).groundY,
        z: p.z,
        rotY: p.rotY,
        abandoned: true,
      };
      setParkedBikes((prev) => [...prev, parked]);
      setRidingBike(null);
      ridingSpeedRef.current = null;
      riderOffsetYRef.current = 0;
      p.anim = 'idle';
      return true;
    }

    // 2. Otherwise mount nearest parked bike within MOUNT_RADIUS
    let closest: ActiveWorldBike | null = null;
    let bestDistSq = MOUNT_RADIUS * MOUNT_RADIUS;

    for (const bike of parkedBikesRef.current) {
      const dx = bike.x - p.x;
      const dz = bike.z - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        closest = bike;
      }
    }

    if (!closest) return false;

    const spec = VEHICLE_CATALOG[closest.kind];
    if (closest.originSpotId && !closest.abandoned) {
      pendingRespawnsRef.current.add(closest.originSpotId);
    }

    setParkedBikes((prev) =>
      prev.filter((b) => b.instanceId !== closest!.instanceId)
    );
    setRidingBike(closest);
    setNearbyBike(null);
    lastNearbyIdRef.current = null;

    p.x = closest.x;
    p.z = closest.z;
    p.y = getGroundSurfaceAt(closest.x, closest.z).groundY;
    p.rotY = closest.rotY;
    ridingSpeedRef.current = spec.rideSpeed;
    riderOffsetYRef.current = spec.riderOffsetY;
    return true;
  }, [disabled, playerStateRef]);

  // Frame-synced tick (called from R3F scene) for nearby prompt, origin respawn, & abandon vanish
  const stepBikeSystem = useCallback(() => {
    const p = playerStateRef.current;

    // 1. Respawn origin sidewalk spots once player rides > 22 units away from that spot
    if (pendingRespawnsRef.current.size > 0) {
      const readySpots: string[] = [];
      for (const spotId of pendingRespawnsRef.current) {
        const spot = SIDEWALK_BIKE_SPOTS.find((s) => s.id === spotId);
        if (!spot) continue;
        const dist = Math.hypot(p.x - spot.x, p.z - spot.z);
        if (dist > ORIGIN_RESPAWN_DISTANCE) {
          readySpots.push(spotId);
        }
      }

      if (readySpots.length > 0) {
        const spawned: ActiveWorldBike[] = [];
        for (const spotId of readySpots) {
          pendingRespawnsRef.current.delete(spotId);
          const spot = SIDEWALK_BIKE_SPOTS.find((s) => s.id === spotId);
          if (!spot) continue;
          spawned.push({
            instanceId: `bike-${spot.id}-${spawnCounterRef.current++}`,
            kind: pickRandomVehicleKind(),
            x: spot.x,
            y: getGroundSurfaceAt(spot.x, spot.z).groundY,
            z: spot.z,
            rotY: spot.rotY,
            originSpotId: spot.id,
            abandoned: false,
          });
        }
        if (spawned.length > 0) {
          setParkedBikes((prev) => [...prev, ...spawned]);
        }
      }
    }

    // 2. Despawn abandoned bikes once player walks > 32 units away from them
    const toRemove = new Set<string>();
    for (const bike of parkedBikesRef.current) {
      if (!bike.abandoned) continue;
      const dist = Math.hypot(p.x - bike.x, p.z - bike.z);
      if (dist > ABANDON_VANISH_DISTANCE) {
        toRemove.add(bike.instanceId);
      }
    }
    if (toRemove.size > 0) {
      setParkedBikes((prev) => prev.filter((b) => !toRemove.has(b.instanceId)));
    }

    // 3. Detect nearest parked bike for HUD prompt when on foot
    if (ridingBikeRef.current) {
      if (lastNearbyIdRef.current !== null) {
        lastNearbyIdRef.current = null;
        setNearbyBike(null);
      }
      return;
    }

    let closest: ActiveWorldBike | null = null;
    let bestDistSq = MOUNT_RADIUS * MOUNT_RADIUS;
    for (const bike of parkedBikesRef.current) {
      if (toRemove.has(bike.instanceId)) continue;
      const dSq = (bike.x - p.x) ** 2 + (bike.z - p.z) ** 2;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        closest = bike;
      }
    }

    const nextId = closest?.instanceId ?? null;
    if (nextId !== lastNearbyIdRef.current) {
      lastNearbyIdRef.current = nextId;
      setNearbyBike(closest);
    }
  }, [playerStateRef]);

  // Press E (or R) to mount nearby bike or dismount currently ridden bike
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'KeyE') {
        if (ridingBikeRef.current || lastNearbyIdRef.current) {
          toggleMountOrDismount();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleMountOrDismount]);

  return {
    parkedBikes,
    ridingBike,
    nearbyBike,
    ridingSpeedRef,
    riderOffsetYRef,
    stepBikeSystem,
    toggleMountOrDismount,
  };
}
