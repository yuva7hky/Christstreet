import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { VehicleKind } from '../../data/bikes';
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
  ridingVehicleKind?: VehicleKind | null;
}

interface RideBones {
  chest: THREE.Object3D | null;
  upperArmL: THREE.Object3D | null;
  lowerArmL: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  lowerArmR: THREE.Object3D | null;
}

/**
 * Real 3D rigged GLB character model with smooth skeletal animation crossfades.
 */
export function AvatarModel({
  appearance,
  animRef,
  ridingVehicleKind = null,
}: AvatarModelProps) {
  const outfit = getCharacterOutfitById(appearance.outfitId);
  const { scene, animations } = useGLBAsset(outfit.modelUrl, 1.65);

  const modelWrapperRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentClipRef = useRef<string | null>(null);
  const rideBonesRef = useRef<RideBones>({
    chest: null,
    upperArmL: null,
    lowerArmL: null,
    upperArmR: null,
    lowerArmR: null,
  });

  useEffect(() => {
    if (!scene) return;

    rideBonesRef.current = {
      chest: scene.getObjectByName('chest') ?? null,
      upperArmL: scene.getObjectByName('upperArm.L') ?? null,
      lowerArmL: scene.getObjectByName('lowerArm.L') ?? null,
      upperArmR: scene.getObjectByName('upperArm.R') ?? null,
      lowerArmR: scene.getObjectByName('lowerArm.R') ?? null,
    };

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
      rideBonesRef.current = {
        chest: null,
        upperArmL: null,
        lowerArmL: null,
        upperArmR: null,
        lowerArmR: null,
      };
    };
  }, [scene, animations, animRef]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const mixer = mixerRef.current;
    const desiredAnim = ridingVehicleKind ? 'idle' : animRef.current;

    if (mixer) {
      currentClipRef.current = syncCharacterClip(
        actionsRef.current,
        desiredAnim,
        currentClipRef.current
      );
      mixer.update(dt);
    }

    // Apply steering/handlebar grip pose when riding any bike/scooter/motorcycle/snowmobile
    if (ridingVehicleKind) {
      const b = rideBonesRef.current;
      if (ridingVehicleKind === 'snowboard') {
        if (b.chest) b.chest.rotation.x = 0.14;
        if (b.upperArmL) b.upperArmL.rotation.set(0.2, 0, -0.25, 'YXZ');
        if (b.upperArmR) b.upperArmR.rotation.set(0.2, 0, 0.25, 'YXZ');
      } else {
        if (b.chest) b.chest.rotation.x = 0.22;
        if (b.upperArmL) b.upperArmL.rotation.set(1.08, 0, -0.36, 'YXZ');
        if (b.lowerArmL) b.lowerArmL.rotation.set(0.28, 0, 0.14);
        if (b.upperArmR) b.upperArmR.rotation.set(1.08, 0, 0.36, 'YXZ');
        if (b.lowerArmR) b.lowerArmR.rotation.set(0.28, 0, -0.14);
      }
    }

    const wrapper = modelWrapperRef.current;
    if (wrapper) {
      if (!ridingVehicleKind && desiredAnim === 'dance') {
        const t = state.clock.elapsedTime * 7.5;
        wrapper.position.y = Math.abs(Math.sin(t)) * 0.14;
        wrapper.rotation.y = Math.sin(t * 0.5) * 0.25;
      } else if (!ridingVehicleKind && desiredAnim === 'sit') {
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
