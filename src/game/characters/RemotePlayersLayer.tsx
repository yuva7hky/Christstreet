import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DEFAULT_AVATAR_APPEARANCE } from '../../config/gameConfig';
import { VEHICLE_CATALOG, type VehicleKind } from '../../data/bikes';
import type { RemotePlayerRuntime } from '../../features/multiplayer/multiplayerTypes';
import { useGLBAsset } from '../../lib/assetLoader';
import type { AvatarAnimationState } from '../../types/game';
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
}: {
  residentId: string;
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
}) {
  const initial = remoteMapRef.current.get(residentId);
  const rootRef = useRef<THREE.Group>(null);
  const riderGroupRef = useRef<THREE.Group>(null);
  const animRef = useRef<AvatarAnimationState>(initial?.anim ?? 'idle');

  const [meta, setMeta] = useState<{
    username: string;
    outfitId: string;
    vehicleKind: VehicleKind | null;
  }>(() => ({
    username: initial?.username ?? 'resident',
    outfitId: initial?.outfitId ?? DEFAULT_AVATAR_APPEARANCE.outfitId,
    vehicleKind: initial?.vehicleKind ?? null,
  }));

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const snap = remoteMapRef.current.get(residentId);
    if (!snap) return;

    const alpha = 1 - Math.exp(-10 * dt);
    snap.currentX += (snap.targetX - snap.currentX) * alpha;
    snap.currentY += (snap.targetY - snap.currentY) * alpha;
    snap.currentZ += (snap.targetZ - snap.currentZ) * alpha;
    snap.currentRotY = lerpAngle(snap.currentRotY, snap.targetRotY, dt * 10);

    animRef.current = snap.anim;

    if (
      snap.outfitId !== meta.outfitId ||
      snap.vehicleKind !== meta.vehicleKind ||
      snap.username !== meta.username
    ) {
      setMeta({
        username: snap.username,
        outfitId: snap.outfitId,
        vehicleKind: snap.vehicleKind,
      });
    }

    if (rootRef.current) {
      rootRef.current.position.set(snap.currentX, snap.currentY, snap.currentZ);
      rootRef.current.rotation.y = snap.currentRotY;
    }

    if (riderGroupRef.current) {
      const offsetY = snap.vehicleKind
        ? VEHICLE_CATALOG[snap.vehicleKind].riderOffsetY
        : 0;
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
      {meta.vehicleKind && <RemoteBikeMesh kind={meta.vehicleKind} />}
      <group ref={riderGroupRef}>
        <AvatarModel appearance={appearance} animRef={animRef} />
        <PlayerNameTag username={meta.username} isLocal={false} />
      </group>
    </group>
  );
}

interface RemotePlayersLayerProps {
  remoteIds: string[];
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
}

/**
 * Renders only currently online remote players with smooth network interpolation.
 */
export function RemotePlayersLayer({
  remoteIds,
  remoteMapRef,
}: RemotePlayersLayerProps) {
  return (
    <group>
      {remoteIds.map((id) => (
        <RemotePlayerAvatar
          key={id}
          residentId={id}
          remoteMapRef={remoteMapRef}
        />
      ))}
    </group>
  );
}
