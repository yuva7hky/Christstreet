import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLE_CATALOG, type VehicleKind } from '../../data/bikes';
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
  isPassenger?: boolean;
}

type BoneKey =
  | 'chest'
  | 'upperArmL'
  | 'lowerArmL'
  | 'upperArmR'
  | 'lowerArmR'
  | 'upperLegL'
  | 'lowerLegL'
  | 'upperLegR'
  | 'lowerLegR';

type RideBones = Record<BoneKey, THREE.Object3D | null>;
type RestQuats = Record<BoneKey, THREE.Quaternion | null>;

const LEG_DELTA_L = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0.75, 0, 0.24, 'YXZ')
);
const LEG_DELTA_R = new THREE.Quaternion().setFromEuler(
  new THREE.Euler(0.75, 0, -0.24, 'YXZ')
);

function findBone(scene: THREE.Object3D, ...names: string[]): THREE.Object3D | null {
  for (const name of names) {
    const found = scene.getObjectByName(name);
    if (found) return found;
  }
  return null;
}

/**
 * Real 3D rigged GLB character model with smooth skeletal animation crossfades,
 * handlebar grip posture for drivers, and seated pillion posture for back-seat passengers.
 */
export function AvatarModel({
  appearance,
  animRef,
  ridingVehicleKind = null,
  isPassenger = false,
}: AvatarModelProps) {
  const outfit = getCharacterOutfitById(appearance.outfitId);
  const { scene, animations } = useGLBAsset(outfit.modelUrl, 1.65);

  const modelWrapperRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentClipRef = useRef<string | null>(null);
  const wasSpecialPoseRef = useRef(false);

  const rideBonesRef = useRef<RideBones>({
    chest: null,
    upperArmL: null,
    lowerArmL: null,
    upperArmR: null,
    lowerArmR: null,
    upperLegL: null,
    lowerLegL: null,
    upperLegR: null,
    lowerLegR: null,
  });

  const restQuatsRef = useRef<RestQuats>({
    chest: null,
    upperArmL: null,
    lowerArmL: null,
    upperArmR: null,
    lowerArmR: null,
    upperLegL: null,
    lowerLegL: null,
    upperLegR: null,
    lowerLegR: null,
  });

  useEffect(() => {
    if (!scene) return;

    const bones: RideBones = {
      chest: findBone(scene, 'chest'),
      upperArmL: findBone(scene, 'upperArm.L', 'upperArmL', 'upperArm_L'),
      lowerArmL: findBone(scene, 'lowerArm.L', 'lowerArmL', 'lowerArm_L'),
      upperArmR: findBone(scene, 'upperArm.R', 'upperArmR', 'upperArm_R'),
      lowerArmR: findBone(scene, 'lowerArm.R', 'lowerArmR', 'lowerArm_R'),
      upperLegL: findBone(scene, 'upperLeg.L', 'upperLegL', 'upperLeg_L'),
      lowerLegL: findBone(scene, 'lowerLeg.L', 'lowerLegL', 'lowerLeg_L'),
      upperLegR: findBone(scene, 'upperLeg.R', 'upperLegR', 'upperLeg_R'),
      lowerLegR: findBone(scene, 'lowerLeg.R', 'lowerLegR', 'lowerLeg_R'),
    };
    rideBonesRef.current = bones;

    const quats: RestQuats = {
      chest: bones.chest ? bones.chest.quaternion.clone() : null,
      upperArmL: bones.upperArmL ? bones.upperArmL.quaternion.clone() : null,
      lowerArmL: bones.lowerArmL ? bones.lowerArmL.quaternion.clone() : null,
      upperArmR: bones.upperArmR ? bones.upperArmR.quaternion.clone() : null,
      lowerArmR: bones.lowerArmR ? bones.lowerArmR.quaternion.clone() : null,
      upperLegL: bones.upperLegL ? bones.upperLegL.quaternion.clone() : null,
      lowerLegL: bones.lowerLegL ? bones.lowerLegL.quaternion.clone() : null,
      upperLegR: bones.upperLegR ? bones.upperLegR.quaternion.clone() : null,
      lowerLegR: bones.lowerLegR ? bones.lowerLegR.quaternion.clone() : null,
    };
    restQuatsRef.current = quats;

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
    const isDriving = Boolean(ridingVehicleKind) && !isPassenger;
    const isSeatedRide = isDriving || isPassenger;
    const desiredAnim = isSeatedRide ? 'idle' : animRef.current;

    const bones = rideBonesRef.current;
    const restQuats = restQuatsRef.current;

    // Restore rest bone transforms cleanly once when exiting a vehicle
    if (wasSpecialPoseRef.current && !isSeatedRide) {
      (Object.keys(bones) as BoneKey[]).forEach((key) => {
        const bone = bones[key];
        const rq = restQuats[key];
        if (bone && rq) {
          bone.quaternion.copy(rq);
        }
      });
    }
    wasSpecialPoseRef.current = isSeatedRide;

    if (mixer) {
      currentClipRef.current = syncCharacterClip(
        actionsRef.current,
        desiredAnim,
        currentClipRef.current
      );
      mixer.update(dt);
    }

    // Apply exact steering-handlebar pose for bike drivers OR seated passenger pose
    if (isDriving && ridingVehicleKind) {
      if (ridingVehicleKind === 'snowboard') {
        if (bones.chest) bones.chest.rotation.x = 0.14;
        if (bones.upperArmL) bones.upperArmL.rotation.set(0.2, 0, -0.25, 'YXZ');
        if (bones.upperArmR) bones.upperArmR.rotation.set(0.2, 0, 0.25, 'YXZ');
      } else {
        if (bones.chest) bones.chest.rotation.x = 0.32;
        if (bones.upperArmL) bones.upperArmL.rotation.set(1.56, 0, -0.02, 'YXZ');
        if (bones.lowerArmL) bones.lowerArmL.rotation.set(0.16, 0, 0.04, 'YXZ');
        if (bones.upperArmR) bones.upperArmR.rotation.set(1.56, 0, 0.02, 'YXZ');
        if (bones.lowerArmR) bones.lowerArmR.rotation.set(0.16, 0, -0.04, 'YXZ');
        if (bones.upperLegL && restQuats.upperLegL) {
          bones.upperLegL.quaternion.copy(restQuats.upperLegL).multiply(LEG_DELTA_L);
        }
        if (bones.lowerLegL) bones.lowerLegL.rotation.set(-0.85, 0, 0, 'YXZ');
        if (bones.upperLegR && restQuats.upperLegR) {
          bones.upperLegR.quaternion.copy(restQuats.upperLegR).multiply(LEG_DELTA_R);
        }
        if (bones.lowerLegR) bones.lowerLegR.rotation.set(-0.85, 0, 0, 'YXZ');
      }
    } else if (isPassenger) {
      if (bones.chest) bones.chest.rotation.x = 0.18;
      if (bones.upperArmL) bones.upperArmL.rotation.set(1.12, 0, -0.12, 'YXZ');
      if (bones.lowerArmL) bones.lowerArmL.rotation.set(0.24, 0, 0.08, 'YXZ');
      if (bones.upperArmR) bones.upperArmR.rotation.set(1.12, 0, 0.12, 'YXZ');
      if (bones.lowerArmR) bones.lowerArmR.rotation.set(0.24, 0, -0.08, 'YXZ');
      if (bones.upperLegL && restQuats.upperLegL) {
        bones.upperLegL.quaternion.copy(restQuats.upperLegL).multiply(LEG_DELTA_L);
      }
      if (bones.lowerLegL) bones.lowerLegL.rotation.set(-0.85, 0, 0, 'YXZ');
      if (bones.upperLegR && restQuats.upperLegR) {
        bones.upperLegR.quaternion.copy(restQuats.upperLegR).multiply(LEG_DELTA_R);
      }
      if (bones.lowerLegR) bones.lowerLegR.rotation.set(-0.85, 0, 0, 'YXZ');
    }

    const wrapper = modelWrapperRef.current;
    if (wrapper) {
      if (isDriving && ridingVehicleKind) {
        wrapper.position.set(0, 0, VEHICLE_CATALOG[ridingVehicleKind].riderOffsetZ);
        wrapper.rotation.y = 0;
      } else if (isPassenger) {
        wrapper.position.set(0, -0.1, 0);
        wrapper.rotation.y = 0;
      } else if (desiredAnim === 'dance') {
        const t = state.clock.elapsedTime * 7.5;
        wrapper.position.set(0, Math.abs(Math.sin(t)) * 0.14, 0);
        wrapper.rotation.y = Math.sin(t * 0.5) * 0.25;
      } else if (desiredAnim === 'sit') {
        wrapper.position.set(0, -0.28, 0);
        wrapper.rotation.y = 0;
      } else {
        wrapper.position.set(0, 0, 0);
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
