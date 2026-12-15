import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

interface WorldLightingProps {
  shadowsEnabled: boolean;
  playerStateRef: React.MutableRefObject<{ x: number; z: number }>;
}

/**
 * Cozy nighttime winter lighting: cool moonlit sky fill + warm golden plaza glow.
 * Directional shadow frustum follows the local player to stay crisp with minimal GPU cost.
 */
export function WorldLighting({ shadowsEnabled, playerStateRef }: WorldLightingProps) {
  const moonLightRef = useRef<THREE.DirectionalLight>(null);
  const targetObjRef = useRef<THREE.Object3D>(new THREE.Object3D());

  useFrame(() => {
    const light = moonLightRef.current;
    if (!light || !shadowsEnabled) return;
    const { x, z } = playerStateRef.current;
    light.position.set(x + 22, 34, z + 18);
    targetObjRef.current.position.set(x, 0, z);
    targetObjRef.current.updateMatrixWorld();
  });

  return (
    <>
      <ambientLight intensity={0.45} color="#9bb8ff" />
      <hemisphereLight args={['#a9c6ff', '#2a3556', 0.6]} />
      <primitive object={targetObjRef.current} />
      <directionalLight
        ref={moonLightRef}
        position={[22, 34, 18]}
        intensity={1.15}
        color="#dce8ff"
        castShadow={shadowsEnabled}
        target={targetObjRef.current}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={5}
        shadow-camera-far={90}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-bias={-0.0005}
      />
      {/* Warm golden fill light over Central Christmas Tree */}
      <pointLight position={[0, 6.5, 0]} intensity={22} distance={34} decay={1.6} color="#ffcf70" />
    </>
  );
}
