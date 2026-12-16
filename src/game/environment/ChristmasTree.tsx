import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGLBAsset } from '../../lib/assetLoader';

interface ChristmasTreeProps {
  position?: [number, number, number];
  scale?: number;
  giant?: boolean;
}

/**
 * Real 3D GLB Christmas Tree (`Assets/Nature/christmas-tree.glb`) for the giant Central Plaza centerpiece,
 * and `snowy-pine-tree.glb` for standalone plaza pine trees.
 */
function SmallPineTree({
  position,
  scale,
}: {
  position: [number, number, number];
  scale: number;
}) {
  const { scene: pineScene } = useGLBAsset(
    '/assets/models/nature/snowy-pine-tree.glb',
    5.2 * scale
  );

  return (
    <group position={position}>
      {pineScene ? (
        <primitive object={pineScene} />
      ) : (
        <mesh position={[0, 1.5 * scale, 0]}>
          <coneGeometry args={[1.0 * scale, 3.0 * scale, 7]} />
          <meshStandardMaterial color="#1b5e20" roughness={0.85} />
        </mesh>
      )}
    </group>
  );
}

function GiantPlazaTree({
  position,
  scale,
}: {
  position: [number, number, number];
  scale: number;
}) {
  const starRef = useRef<THREE.Mesh>(null);
  const { scene: giantTreeScene } = useGLBAsset(
    '/assets/models/nature/christmas-tree.glb',
    9.6
  );

  useFrame((state) => {
    if (!starRef.current) return;
    const t = state.clock.elapsedTime;
    starRef.current.rotation.y = t * 0.9;
    const s = 1 + Math.sin(t * 3) * 0.08;
    starRef.current.scale.setScalar(s);
  });

  return (
    <group position={position} scale={scale}>
      {/* Snow-rimmed stone planter ring */}
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[2.8, 3.0, 0.44, 16]} />
        <meshStandardMaterial color="#dce8f5" roughness={0.85} />
      </mesh>

      <group position={[0, 0.35, 0]}>
        {giantTreeScene ? (
          <primitive object={giantTreeScene} />
        ) : (
          <mesh position={[0, 4.0, 0]}>
            <coneGeometry args={[2.5, 8.0, 9]} />
            <meshStandardMaterial color="#1b5e20" roughness={0.85} />
          </mesh>
        )}
      </group>

      {/* Glowing golden star accent at top */}
      <mesh ref={starRef} position={[0, 10.25, 0]}>
        <octahedronGeometry args={[0.48, 0]} />
        <meshStandardMaterial
          color="#ffd54f"
          emissive="#ffb300"
          emissiveIntensity={1.6}
          roughness={0.2}
        />
      </mesh>
    </group>
  );
}

/**
 * Real 3D GLB Christmas Tree for the giant Central Plaza centerpiece,
 * or `snowy-pine-tree.glb` for standalone plaza pine trees (loads only its own single GLB).
 */
export function ChristmasTree({
  position = [0, 0, 0],
  scale = 1,
  giant = false,
}: ChristmasTreeProps) {
  if (giant) {
    return <GiantPlazaTree position={position} scale={scale} />;
  }
  return <SmallPineTree position={position} scale={scale} />;
}
