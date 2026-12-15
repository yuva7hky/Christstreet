import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getCharacterOutfitById } from '../../data/characterOutfits';
import { useGLBAsset } from '../../lib/assetLoader';
import type { AvatarAnimationState, AvatarAppearance } from '../../types/game';
import {
  buildCharacterActions,
  CLIP_FOR_STATE,
  syncCharacterClip,
} from './AvatarAnimations';

interface AvatarModelProps {
  appearance: AvatarAppearance;
  animRef: React.MutableRefObject<AvatarAnimationState>;
}

/**
 * Real 3D rigged GLB character model with smooth skeletal animation crossfades.
 */
export function AvatarModel({ appearance, animRef }: AvatarModelProps) {
  const outfit = getCharacterOutfitById(appearance.outfitId);
  const { scene, animations } = useGLBAsset(outfit.modelUrl, 1.65);

  const modelWrapperRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentClipRef = useRef<string | null>(null);

  useEffect(() => {
    if (!scene) return;

    const mixer = new THREE.AnimationMixer(scene);
    const actions = buildCharacterActions(mixer, animations);

    mixerRef.current = mixer;
    actionsRef.current = actions;
    currentClipRef.current = null;

    const initialClip = CLIP_FOR_STATE[animRef.current] ?? 'idle';
    const initialAction = actions[initialClip] ?? actions.idle;
    if (initialAction) {
      initialAction.reset().play();
      currentClipRef.current = initialAction.getClip().name;
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      actionsRef.current = {};
      currentClipRef.current = null;
    };
  }, [scene, animations, animRef]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const mixer = mixerRef.current;
    const desiredAnim = animRef.current;

    if (mixer) {
      currentClipRef.current = syncCharacterClip(
        actionsRef.current,
        desiredAnim,
        currentClipRef.current
      );
      mixer.update(dt);
    }

    const wrapper = modelWrapperRef.current;
    if (wrapper) {
      if (desiredAnim === 'dance') {
        const t = state.clock.elapsedTime * 7.5;
        wrapper.position.y = Math.abs(Math.sin(t)) * 0.14;
        wrapper.rotation.y = Math.sin(t * 0.5) * 0.25;
      } else if (desiredAnim === 'sit') {
        wrapper.position.y = -0.28;
        wrapper.rotation.y = 0;
      } else {
        wrapper.position.y = 0;
        wrapper.rotation.y = 0;
      }
    }
  });

  return (
    <group>
      {/* Subtle grounded contact shadow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.42, 16]} />
        <meshBasicMaterial color="#0b162c" transparent opacity={0.3} depthWrite={false} />
      </mesh>

      <group ref={modelWrapperRef}>
        {scene ? (
          <primitive object={scene} />
        ) : (
          <mesh position={[0, 0.8, 0]}>
            <capsuleGeometry args={[0.24, 0.7, 4, 8]} />
            <meshStandardMaterial color={outfit.accentColor} roughness={0.8} />
          </mesh>
        )}
      </group>
    </group>
  );
}
