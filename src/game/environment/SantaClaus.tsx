import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import { useGLBAsset } from '../../lib/assetLoader';

interface SantaClausProps {
  position: [number, number, number];
  rotationY?: number;
  variant?: 'workshop' | 'reindeer';
  label?: string;
}

/**
 * Real 3D GLB Santa Claus NPCs:
 * - `workshop`: uses `santa-claus-workshop-rigged.glb` inside Santa's high-walled workshop yard.
 * - `reindeer`: uses `santa-claus-rigged.glb` (`santa-claus-main.glb`) standing beside the sleigh & reindeer.
 * Both remain calmly idle without walking/running.
 */
export function SantaClaus({
  position,
  rotationY = 0.35,
  variant = 'reindeer',
  label = 'Santa Claus',
}: SantaClausProps) {
  const modelUrl =
    variant === 'workshop'
      ? '/assets/models/santa/santa-claus.glb'
      : '/assets/models/santa/santa-claus-main.glb';

  const { scene } = useGLBAsset(modelUrl, 1.95);
  const idleGroupRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const g = idleGroupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime + (variant === 'workshop' ? 1.5 : 0);
    g.scale.y = 1 + Math.sin(t * 2.1) * 0.015;
    g.rotation.y = Math.sin(t * 0.7) * 0.06;
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.55, 16]} />
        <meshBasicMaterial color="#0b162c" transparent opacity={0.28} depthWrite={false} />
      </mesh>

      <group ref={idleGroupRef}>
        {scene ? (
          <primitive object={scene} />
        ) : (
          <mesh position={[0, 0.95, 0]}>
            <capsuleGeometry args={[0.32, 0.9, 4, 8]} />
            <meshStandardMaterial color="#c62828" roughness={0.75} />
          </mesh>
        )}
      </group>

      <Billboard position={[0, 2.35, 0]} follow>
        <Text fontSize={0.22} color="#ffd54f" outlineWidth={0.03} outlineColor="#0b162c">
          {label}
        </Text>
      </Billboard>
    </group>
  );
}
