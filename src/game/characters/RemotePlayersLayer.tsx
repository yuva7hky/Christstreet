import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DEFAULT_AVATAR_APPEARANCE } from '../../config/gameConfig';
import { VEHICLE_CATALOG, type VehicleKind } from '../../data/bikes';
import {
  SLEIGH_DRIVER_OFFSET_Y,
  SLEIGH_PASSENGER_BACK_OFFSET,
  SLEIGH_PASSENGER_OFFSET_Y,
  type StolenSleighRuntimeState,
} from '../../features/missions/stolenSleighTypes';
import type { RemotePlayerRuntime } from '../../features/multiplayer/multiplayerTypes';
import { useGLBAsset } from '../../lib/assetLoader';
import type { AvatarAnimationState, PlayerRuntimeState } from '../../types/game';
import { AvatarModel } from './AvatarModel';
import { PlayerNameTag } from './PlayerNameTag';

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, factor);
}

function RemoteBikeMesh({ kind }: { kind: VehicleKind }) {
  const spec = VEHICLE_CATALOG[kind];
  const { scene } = useGLBAsset(spec.modelUrl, spec.targetHeight, {
    maxFootprintXZ: spec.maxFootprintXZ,
  });
  if (!scene) return null;
  return (
    <group rotation={[0, spec.extraRotY, 0]}>
      <primitive object={scene} />
    </group>
  );
}

function RemotePlayerAvatar({
  residentId,
  remoteMapRef,
  localResidentId,
  localPlayerStateRef,
  localVehicleKind,
  sleighRuntimeRef,
  isInSleighMission,
}: {
  residentId: string;
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
  localResidentId: string;
  localPlayerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  localVehicleKind: VehicleKind | null;
  sleighRuntimeRef?: React.MutableRefObject<StolenSleighRuntimeState>;
  isInSleighMission?: boolean;
}) {
  const initial = remoteMapRef.current.get(residentId);
  const rootRef = useRef<THREE.Group>(null);
  const riderGroupRef = useRef<THREE.Group>(null);
  const animRef = useRef<AvatarAnimationState>(initial?.anim ?? 'idle');

  const [meta, setMeta] = useState<{
    username: string;
    outfitId: string;
    vehicleKind: VehicleKind | null;
    isPassenger: boolean;
    sleighSeat: 'driver' | 'passenger' | null;
    holdingSnowball: boolean;
    chatMessage: string | null;
  }>(() => ({
    username: initial?.username ?? 'resident',
    outfitId: initial?.outfitId ?? DEFAULT_AVATAR_APPEARANCE.outfitId,
    vehicleKind: initial?.vehicleKind ?? null,
    isPassenger: Boolean(initial?.passengerOf),
    sleighSeat: null,
    holdingSnowball: false,
    chatMessage: null,
  }));

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const snap = remoteMapRef.current.get(residentId);
    if (!snap) return;

    // Check if this remote player is sitting behind a driver (local player OR another remote player)
    let attachedVehicle: VehicleKind | null = null;
    let driverX = 0;
    let driverY = 0;
    let driverZ = 0;
    let driverRotY = 0;

    if (snap.passengerOf) {
      if (snap.passengerOf === localResidentId && localVehicleKind) {
        const lp = localPlayerStateRef.current;
        attachedVehicle = localVehicleKind;
        driverX = lp.x;
        driverY = lp.y;
        driverZ = lp.z;
        driverRotY = lp.rotY;
      } else {
        const remoteDriver = remoteMapRef.current.get(snap.passengerOf);
        if (remoteDriver && remoteDriver.vehicleKind) {
          attachedVehicle = remoteDriver.vehicleKind;
          driverX = remoteDriver.currentX;
          driverY = remoteDriver.currentY;
          driverZ = remoteDriver.currentZ;
          driverRotY = remoteDriver.currentRotY;
        }
      }
    }

    const sr = isInSleighMission ? sleighRuntimeRef?.current : undefined;
    const isSleighDriverRemote = Boolean(
      sr && sr.sleighState === 'driven' && sr.sleighDriverId === residentId
    );
    const isSleighPassengerRemote = Boolean(
      sr && sr.sleighState === 'driven' && sr.sleighPassengerId === residentId
    );
    const sleighSeatNow: 'driver' | 'passenger' | null = isSleighDriverRemote
      ? 'driver'
      : isSleighPassengerRemote
        ? 'passenger'
        : null;
    const holdingSnowballNow = Boolean(
      isSleighPassengerRemote && sr && !sr.monsterDefeated
    );

    const isPassengerNow = Boolean(attachedVehicle);

    if (isSleighPassengerRemote && sr) {
      // Rigidly lock Co-op rear defender onto the sleigh tail step (0.00ms lag behind sleigh!)
      const localDrives = sr.sleighDriverId === localResidentId;
      const sx = localDrives ? localPlayerStateRef.current.x : sr.sleighX;
      const sy = localDrives ? localPlayerStateRef.current.y : snap.targetY;
      const sz = localDrives ? localPlayerStateRef.current.z : sr.sleighZ;
      const srot = localDrives ? localPlayerStateRef.current.rotY : sr.sleighRotY;
      snap.currentX = sx - Math.sin(srot) * SLEIGH_PASSENGER_BACK_OFFSET;
      snap.currentY = sy;
      snap.currentZ = sz - Math.cos(srot) * SLEIGH_PASSENGER_BACK_OFFSET;
      snap.currentRotY = srot + Math.PI;
      animRef.current = 'sit';
    } else if (isSleighDriverRemote && sr) {
      // Snap remote driver rigidly with the active sleigh coordinates
      const alpha = 1 - Math.exp(-18 * dt);
      snap.currentX += (sr.sleighX - snap.currentX) * alpha;
      snap.currentZ += (sr.sleighZ - snap.currentZ) * alpha;
      snap.currentY += (snap.targetY - snap.currentY) * alpha;
      snap.currentRotY = lerpAngle(snap.currentRotY, sr.sleighRotY, dt * 18);
      animRef.current = 'sit';
    } else if (isPassengerNow && attachedVehicle) {
      const spec = VEHICLE_CATALOG[attachedVehicle];
      const backDist = Math.abs(spec.passengerOffsetZ);
      snap.currentX = driverX - Math.sin(driverRotY) * backDist;
      snap.currentY = driverY;
      snap.currentZ = driverZ - Math.cos(driverRotY) * backDist;
      snap.currentRotY = driverRotY;
      animRef.current = 'sit';
    } else {
      const alpha = 1 - Math.exp(-10 * dt);
      snap.currentX += (snap.targetX - snap.currentX) * alpha;
      snap.currentY += (snap.targetY - snap.currentY) * alpha;
      snap.currentZ += (snap.targetZ - snap.currentZ) * alpha;
      snap.currentRotY = lerpAngle(snap.currentRotY, snap.targetRotY, dt * 10);
      animRef.current = snap.anim;
    }

    const activeChat =
      snap.chatMessage && snap.chatExpiresAt && Date.now() < snap.chatExpiresAt
        ? snap.chatMessage
        : null;
    if (!activeChat && snap.chatMessage) {
      snap.chatMessage = null;
      snap.chatExpiresAt = 0;
    }

    if (
      snap.outfitId !== meta.outfitId ||
      snap.vehicleKind !== meta.vehicleKind ||
      snap.username !== meta.username ||
      isPassengerNow !== meta.isPassenger ||
      sleighSeatNow !== meta.sleighSeat ||
      holdingSnowballNow !== meta.holdingSnowball ||
      activeChat !== meta.chatMessage
    ) {
      setMeta({
        username: snap.username,
        outfitId: snap.outfitId,
        vehicleKind: snap.vehicleKind,
        isPassenger: isPassengerNow,
        sleighSeat: sleighSeatNow,
        holdingSnowball: holdingSnowballNow,
        chatMessage: activeChat,
      });
    }

    if (rootRef.current) {
      rootRef.current.position.set(snap.currentX, snap.currentY, snap.currentZ);
      rootRef.current.rotation.y = snap.currentRotY;
    }

    if (riderGroupRef.current) {
      let offsetY = 0;
      if (sleighSeatNow === 'driver') {
        offsetY = SLEIGH_DRIVER_OFFSET_Y;
      } else if (sleighSeatNow === 'passenger') {
        offsetY = SLEIGH_PASSENGER_OFFSET_Y;
      } else if (isPassengerNow && attachedVehicle) {
        offsetY = VEHICLE_CATALOG[attachedVehicle].passengerOffsetY;
      } else if (snap.vehicleKind) {
        offsetY = VEHICLE_CATALOG[snap.vehicleKind].riderOffsetY;
      }
      riderGroupRef.current.position.y = offsetY;
    }
  });

  const appearance = useMemo(
    () => ({
      ...DEFAULT_AVATAR_APPEARANCE,
      outfitId: meta.outfitId,
    }),
    [meta.outfitId]
  );

  return (
    <group
      ref={rootRef}
      position={[
        initial?.currentX ?? 0,
        initial?.currentY ?? 0.02,
        initial?.currentZ ?? 0,
      ]}
    >
      {meta.vehicleKind && !meta.isPassenger && !meta.sleighSeat && (
        <RemoteBikeMesh kind={meta.vehicleKind} />
      )}
      <group ref={riderGroupRef}>
        <AvatarModel
          appearance={appearance}
          animRef={animRef}
          ridingVehicleKind={meta.isPassenger || meta.sleighSeat ? null : meta.vehicleKind}
          sleighSeat={meta.sleighSeat}
          isPassenger={meta.isPassenger}
          holdingSnowball={meta.holdingSnowball}
        />
        <PlayerNameTag
          username={meta.username}
          isLocal={false}
          chatMessage={meta.chatMessage}
        />
      </group>
    </group>
  );
}

interface RemotePlayersLayerProps {
  remoteIds: string[];
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
  localResidentId: string;
  localPlayerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  localVehicleKind: VehicleKind | null;
  sleighRuntimeRef?: React.MutableRefObject<StolenSleighRuntimeState>;
  isInSleighMission?: boolean;
  hidden?: boolean;
}

/**
 * Renders only currently online remote players with smooth network interpolation
 * and live back-seat pillion / sleigh Co-op riding attachment.
 */
export function RemotePlayersLayer({
  remoteIds,
  remoteMapRef,
  localResidentId,
  localPlayerStateRef,
  localVehicleKind,
  sleighRuntimeRef,
  isInSleighMission = false,
  hidden = false,
}: RemotePlayersLayerProps) {
  if (hidden) return null;
  return (
    <group>
      {remoteIds.map((id) => (
        <RemotePlayerAvatar
          key={id}
          residentId={id}
          remoteMapRef={remoteMapRef}
          localResidentId={localResidentId}
          localPlayerStateRef={localPlayerStateRef}
          localVehicleKind={localVehicleKind}
          sleighRuntimeRef={sleighRuntimeRef}
          isInSleighMission={isInSleighMission}
        />
      ))}
    </group>
  );
}
