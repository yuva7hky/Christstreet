import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLE_CATALOG } from '../../data/bikes';
import type { ActiveWorldBike } from '../../features/vehicles/useBikeSystem';
import { useGLBAsset } from '../../lib/assetLoader';
import type { PlayerRuntimeState } from '../../types/game';

const BIKE_RENDER_RADIUS_SQ = 52 * 52;

function ParkedBikeMesh({ bike }: { bike: ActiveWorldBike }) {
  const spec = VEHICLE_CATALOG[bike.kind];
  const { scene } = useGLBAsset(spec.modelUrl, spec.targetHeight, {
    maxFootprintXZ: spec.maxFootprintXZ,
    castShadow: false,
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

function findPartBySuffix(root: THREE.Object3D, suffix: string): THREE.Object3D | null {
  let match: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (!match && obj.name && obj.name.endsWith(suffix)) {
      match = obj;
    }
  });
  return match;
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
  const prevRotYRef = useRef<number>(playerStateRef.current.rotY);
  const steerAngleRef = useRef<number>(0);

  const parts = useMemo(() => {
    if (!scene) return null;
    return {
      steering:
        findPartBySuffix(scene, '_steering') ??
        findPartBySuffix(scene, '_handlebar'),
      frontWheel: findPartBySuffix(scene, '_wheel_front'),
      rearWheel: findPartBySuffix(scene, '_wheel_rear'),
      skiL: findPartBySuffix(scene, '_ski_l'),
      skiR: findPartBySuffix(scene, '_ski_r'),
    };
  }, [scene]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const g = groupRef.current;
    if (!g) return;
    const p = playerStateRef.current;

    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.rotY + spec.extraRotY;

    // Derive angular steering velocity for authentic left/right handlebar & front wheel turns
    let dyaw = ((p.rotY - prevRotYRef.current + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (dyaw < -Math.PI) dyaw += Math.PI * 2;
    prevRotYRef.current = p.rotY;

    const angularVel = dt > 1e-4 ? dyaw / dt : 0;
    const targetSteer = Math.max(-0.46, Math.min(0.46, angularVel * 0.24));
    steerAngleRef.current += (targetSteer - steerAngleRef.current) * Math.min(1, dt * 11);

    if (parts) {
      const sa = steerAngleRef.current;
      if (parts.steering) {
        parts.steering.rotation.y = sa;
      }
      if (parts.frontWheel) {
        parts.frontWheel.rotation.order = 'YXZ';
        parts.frontWheel.rotation.y = sa;
      }
      if (parts.skiL) parts.skiL.rotation.y = sa;
      if (parts.skiR) parts.skiR.rotation.y = sa;

      // Spin wheels cleanly proportional to travel velocity along facing direction
      const forwardSpeed =
        p.vx * Math.sin(p.rotY) + p.vz * Math.cos(p.rotY);
      const wheelSpinDelta = forwardSpeed * dt * 2.4;
      if (parts.frontWheel) parts.frontWheel.rotation.x += wheelSpinDelta;
      if (parts.rearWheel) parts.rearWheel.rotation.x += wheelSpinDelta;
    }

    // Subtle chassis lean into turns
    g.rotation.z = steerAngleRef.current * 0.16;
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
 * Renders only nearby parked sidewalk bikes (distance-culled) and the currently ridden vehicle.
 */
export function StreetBikes({
  parkedBikes,
  ridingBike,
  playerStateRef,
  onStepBikes,
}: StreetBikesProps) {
  const [visibleIds, setVisibleIds] = useState<Set<string>>(() => new Set());
  const lastCheckRef = useRef({ x: 9999, z: 9999, t: -10 });

  useFrame((state) => {
    onStepBikes();

    const p = playerStateRef.current;
    const now = state.clock.elapsedTime;
    const dx = p.x - lastCheckRef.current.x;
    const dz = p.z - lastCheckRef.current.z;
    if (dx * dx + dz * dz < 16 && now - lastCheckRef.current.t < 0.75) {
      return;
    }
    lastCheckRef.current.x = p.x;
    lastCheckRef.current.z = p.z;
    lastCheckRef.current.t = now;

    const next = new Set<string>();
    for (let i = 0; i < parkedBikes.length; i++) {
      const b = parkedBikes[i];
      const bx = b.x - p.x;
      const bz = b.z - p.z;
      if (bx * bx + bz * bz <= BIKE_RENDER_RADIUS_SQ) {
        next.add(b.instanceId);
      }
    }

    setVisibleIds((prev) => {
      if (prev.size === next.size) {
        let same = true;
        for (const id of next) {
          if (!prev.has(id)) {
            same = false;
            break;
          }
        }
        if (same) return prev;
      }
      return next;
    });
  });

  const visibleBikes = useMemo(
    () => parkedBikes.filter((b) => visibleIds.has(b.instanceId)),
    [parkedBikes, visibleIds]
  );

  return (
    <group>
      {visibleBikes.map((bike) => (
        <ParkedBikeMesh key={bike.instanceId} bike={bike} />
      ))}
      {ridingBike && (
        <ActiveRiddenBikeMesh bike={ridingBike} playerStateRef={playerStateRef} />
      )}
    </group>
  );
}
