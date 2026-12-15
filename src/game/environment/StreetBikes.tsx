import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLE_CATALOG } from '../../data/bikes';
import type { ActiveWorldBike } from '../../features/vehicles/useBikeSystem';
import { useGLBAsset } from '../../lib/assetLoader';
import type { PlayerRuntimeState } from '../../types/game';

function ParkedBikeMesh({ bike }: { bike: ActiveWorldBike }) {
  const spec = VEHICLE_CATALOG[bike.kind];
  const { scene } = useGLBAsset(spec.modelUrl, spec.targetHeight, {
    maxFootprintXZ: spec.maxFootprintXZ,
  });

  return (
    <group position={[bike.x, bike.y, bike.z]} rotation={[0, bike.rotY + spec.extraRotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[0.55, 0.72, 16]} />
        <meshBasicMaterial
          color={bike.abandoned ? '#94a3b8' : '#ffd54f'}
          transparent
          opacity={0.55}
        />
      </mesh>
      {scene && <primitive object={scene} />}
    </group>
  );
}

function ActiveRiddenBikeMesh({
  bike,
  playerStateRef,
}: {
  bike: ActiveWorldBike;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
}) {
  const spec = VEHICLE_CATALOG[bike.kind];
  const { scene } = useGLBAsset(spec.modelUrl, spec.targetHeight, {
    maxFootprintXZ: spec.maxFootprintXZ,
  });
  const groupRef = useRef<THREE.Group>(null);

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const p = playerStateRef.current;
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.rotY + spec.extraRotY;
  });

  return (
    <group ref={groupRef}>
      {scene && <primitive object={scene} />}
    </group>
  );
}

interface StreetBikesProps {
  parkedBikes: ActiveWorldBike[];
  ridingBike: ActiveWorldBike | null;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  onStepBikes: () => void;
}

/**
 * Renders parked sidewalk bikes and the currently ridden vehicle synced to playerStateRef.
 */
export function StreetBikes({
  parkedBikes,
  ridingBike,
  playerStateRef,
  onStepBikes,
}: StreetBikesProps) {
  useFrame(() => {
    onStepBikes();
  });

  return (
    <group>
      {parkedBikes.map((bike) => (
        <ParkedBikeMesh key={bike.instanceId} bike={bike} />
      ))}
      {ridingBike && (
        <ActiveRiddenBikeMesh bike={ridingBike} playerStateRef={playerStateRef} />
      )}
    </group>
  );
}
