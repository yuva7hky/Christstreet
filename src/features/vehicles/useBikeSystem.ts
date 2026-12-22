import { useCallback, useEffect, useRef, useState } from 'react';
import {
  pickRandomVehicleKind,
  SIDEWALK_BIKE_SPOTS,
  VEHICLE_CATALOG,
  type VehicleKind,
} from '../../data/bikes';
import type { RemotePlayerRuntime } from '../multiplayer/multiplayerTypes';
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

export interface NearbyDriver {
  residentId: string;
  username: string;
  vehicleKind: VehicleKind;
}

const MOUNT_RADIUS = 2.8;
const PASSENGER_RADIUS = 4.2;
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
 * Manages sidewalk bike spawning, mounting/dismounting, back-seat pillion riding behind
 * other online players, origin respawn after riding away, and vanishing of abandoned bikes.
 */
export function useBikeSystem({
  playerStateRef,
  ridingSpeedRef: externalRidingSpeedRef,
  remoteMapRef,
  disabled = false,
  suppressKeyE = false,
}: {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  ridingSpeedRef?: React.MutableRefObject<number | null>;
  remoteMapRef?: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
  disabled?: boolean;
  suppressKeyE?: boolean;
}) {
  const suppressKeyERef = useRef(suppressKeyE);
  suppressKeyERef.current = suppressKeyE;
  const [parkedBikes, setParkedBikes] = useState<ActiveWorldBike[]>(() =>
    createInitialParkedBikes()
  );
  const [ridingBike, setRidingBike] = useState<ActiveWorldBike | null>(null);
  const [nearbyBike, setNearbyBike] = useState<ActiveWorldBike | null>(null);
  const [nearbyDriver, setNearbyDriver] = useState<NearbyDriver | null>(null);
  const [passengerDriver, setPassengerDriver] = useState<NearbyDriver | null>(null);

  const parkedBikesRef = useRef<ActiveWorldBike[]>(parkedBikes);
  parkedBikesRef.current = parkedBikes;

  const ridingBikeRef = useRef<ActiveWorldBike | null>(ridingBike);
  ridingBikeRef.current = ridingBike;

  const passengerDriverRef = useRef<NearbyDriver | null>(passengerDriver);
  passengerDriverRef.current = passengerDriver;

  const internalRidingSpeedRef = useRef<number | null>(null);
  const ridingSpeedRef = externalRidingSpeedRef ?? internalRidingSpeedRef;
  const riderOffsetYRef = useRef<number>(0);

  const pendingRespawnsRef = useRef<Set<string>>(new Set());
  const spawnCounterRef = useRef<number>(1);
  const lastNearbyIdRef = useRef<string | null>(null);
  const lastDriverIdRef = useRef<string | null>(null);

  const exitPassengerSeat = useCallback(() => {
    const p = playerStateRef.current;
    const stepRightX = Math.cos(p.rotY) * 1.05;
    const stepRightZ = -Math.sin(p.rotY) * 1.05;
    p.x += stepRightX;
    p.z += stepRightZ;
    p.y = getGroundSurfaceAt(p.x, p.z).groundY;
    p.anim = 'idle';
    riderOffsetYRef.current = 0;
    passengerDriverRef.current = null;
    setPassengerDriver(null);
  }, [playerStateRef]);

  const togglePassengerRide = useCallback(() => {
    if (disabled) return false;
    if (passengerDriverRef.current) {
      exitPassengerSeat();
      return true;
    }
    if (ridingBikeRef.current || !remoteMapRef) return false;

    const p = playerStateRef.current;
    let closest: NearbyDriver | null = null;
    let bestDistSq = PASSENGER_RADIUS * PASSENGER_RADIUS;

    for (const remote of remoteMapRef.current.values()) {
      if (!remote.vehicleKind) continue;
      const dx = remote.currentX - p.x;
      const dz = remote.currentZ - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        closest = {
          residentId: remote.residentId,
          username: remote.username,
          vehicleKind: remote.vehicleKind,
        };
      }
    }

    if (!closest) return false;

    const spec = VEHICLE_CATALOG[closest.vehicleKind];
    riderOffsetYRef.current = spec.passengerOffsetY;
    p.anim = 'sit';
    passengerDriverRef.current = closest;
    setPassengerDriver(closest);
    setNearbyDriver(null);
    lastDriverIdRef.current = null;
    return true;
  }, [disabled, exitPassengerSeat, playerStateRef, remoteMapRef]);

  const toggleMountOrDismount = useCallback(() => {
    if (disabled) return false;
    if (passengerDriverRef.current) {
      exitPassengerSeat();
      return true;
    }

    const currentRide = ridingBikeRef.current;
    const p = playerStateRef.current;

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
    setNearbyDriver(null);
    lastNearbyIdRef.current = null;
    lastDriverIdRef.current = null;

    p.x = closest.x;
    p.z = closest.z;
    p.y = getGroundSurfaceAt(closest.x, closest.z).groundY;
    p.rotY = closest.rotY;
    ridingSpeedRef.current = spec.rideSpeed;
    riderOffsetYRef.current = spec.riderOffsetY;
    return true;
  }, [disabled, exitPassengerSeat, playerStateRef, ridingSpeedRef]);

  // Frame-synced tick for nearby prompts, back-seat following, origin respawn, & abandon vanish
  const stepBikeSystem = useCallback(() => {
    const p = playerStateRef.current;

    // 0. If seated on another player's bike back seat, follow driver smoothly every frame
    const activeDriver = passengerDriverRef.current;
    if (activeDriver) {
      const remoteDriver = remoteMapRef?.current.get(activeDriver.residentId);
      if (!remoteDriver || !remoteDriver.vehicleKind) {
        exitPassengerSeat();
        return;
      }
      const spec = VEHICLE_CATALOG[remoteDriver.vehicleKind];
      const backDist = Math.abs(spec.passengerOffsetZ);
      p.x = remoteDriver.currentX - Math.sin(remoteDriver.currentRotY) * backDist;
      p.z = remoteDriver.currentZ - Math.cos(remoteDriver.currentRotY) * backDist;
      p.y = remoteDriver.currentY;
      p.rotY = remoteDriver.currentRotY;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.anim = 'sit';
      riderOffsetYRef.current = spec.passengerOffsetY;
      if (remoteDriver.vehicleKind !== activeDriver.vehicleKind) {
        const updated: NearbyDriver = {
          ...activeDriver,
          vehicleKind: remoteDriver.vehicleKind,
        };
        passengerDriverRef.current = updated;
        setPassengerDriver(updated);
      }
      return;
    }

    // 1. Respawn origin sidewalk spots once player rides > 22 units away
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

    // 2. Despawn abandoned bikes once player walks > 32 units away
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

    // 3. Detect nearest parked bike or riding driver when on foot
    if (ridingBikeRef.current) {
      if (lastNearbyIdRef.current !== null) {
        lastNearbyIdRef.current = null;
        setNearbyBike(null);
      }
      if (lastDriverIdRef.current !== null) {
        lastDriverIdRef.current = null;
        setNearbyDriver(null);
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

    let closestDriver: NearbyDriver | null = null;
    if (remoteMapRef) {
      let bestDriverDistSq = PASSENGER_RADIUS * PASSENGER_RADIUS;
      for (const remote of remoteMapRef.current.values()) {
        if (!remote.vehicleKind) continue;
        const dSq = (remote.currentX - p.x) ** 2 + (remote.currentZ - p.z) ** 2;
        if (dSq <= bestDriverDistSq) {
          bestDriverDistSq = dSq;
          closestDriver = {
            residentId: remote.residentId,
            username: remote.username,
            vehicleKind: remote.vehicleKind,
          };
        }
      }
    }

    const nextDriverId = closestDriver?.residentId ?? null;
    if (nextDriverId !== lastDriverIdRef.current) {
      lastDriverIdRef.current = nextDriverId;
      setNearbyDriver(closestDriver);
    }
  }, [exitPassengerSeat, playerStateRef, remoteMapRef]);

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
      if (e.code === 'KeyE' && !suppressKeyERef.current) {
        if (ridingBikeRef.current || lastNearbyIdRef.current) {
          toggleMountOrDismount();
        } else if (passengerDriverRef.current || lastDriverIdRef.current) {
          togglePassengerRide();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleMountOrDismount, togglePassengerRide]);

  /**
   * Safely knocks the player off an active vehicle (e.g. reindeer collision during chase)
   * leaving the vehicle parked nearby so the player can run or re-mount after recovering.
   */
  const forceDismountVehicle = useCallback(() => {
    if (passengerDriverRef.current) {
      exitPassengerSeat();
    }
    const currentRide = ridingBikeRef.current;
    if (!currentRide) return false;

    const p = playerStateRef.current;
    const parkX = p.x;
    const parkZ = p.z;
    const parked: ActiveWorldBike = {
      ...currentRide,
      x: parkX,
      y: getGroundSurfaceAt(parkX, parkZ).groundY,
      z: parkZ,
      rotY: p.rotY,
      abandoned: true,
    };
    setParkedBikes((prev) => [...prev, parked]);
    setRidingBike(null);
    ridingSpeedRef.current = null;
    riderOffsetYRef.current = 0;
    p.anim = 'idle';
    return true;
  }, [exitPassengerSeat, playerStateRef, ridingSpeedRef]);

  return {
    parkedBikes,
    ridingBike,
    nearbyBike,
    nearbyDriver,
    passengerDriver,
    ridingSpeedRef,
    riderOffsetYRef,
    stepBikeSystem,
    toggleMountOrDismount,
    togglePassengerRide,
    forceDismountVehicle,
  };
}
