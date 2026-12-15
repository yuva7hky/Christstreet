import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGLBAsset } from '../../lib/assetLoader';

interface ReindeerProps {
  position: [number, number, number];
  rotationY?: number;
  targetHeight?: number;
  phaseOffset?: number;
}

/**
 * Real 3D GLB Reindeer playing its embedded `idle` skeletal animation.
 */
export function Reindeer({
  position,
  rotationY = 0,
  targetHeight = 1.55,
  phaseOffset = 0,
}: ReindeerProps) {
  const { scene, animations } = useGLBAsset(
    '/assets/models/reindeer/reindeer.glb',
    targetHeight
  );
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);

  useEffect(() => {
    if (!scene) return;
    const mixer = new THREE.AnimationMixer(scene);
    const idleClip =
      animations.find((c) => c.name.toLowerCase() === 'idle') ?? animations[0];

    if (idleClip) {
      const action = mixer.clipAction(idleClip);
      action.time = phaseOffset;
      action.play();
    }

    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
    };
  }, [scene, animations, phaseOffset]);

  useFrame((_, delta) => {
    mixerRef.current?.update(Math.min(delta, 0.05));
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.62, 16]} />
        <meshBasicMaterial color="#0b162c" transparent opacity={0.25} depthWrite={false} />
      </mesh>
      {scene && <primitive object={scene} />}
    </group>
  );
}
