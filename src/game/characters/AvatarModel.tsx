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
  sleighSeat?: 'driver' | 'passenger' | null;
  isPassenger?: boolean;
  carryingGift?: boolean;
  holdingSnowball?: boolean;
  knockdownActive?: boolean;
}

function CarriedSnowballProp() {
  return (
    <mesh position={[0.31, 1.24, 0.28]}>
      <sphereGeometry args={[0.13, 12, 12]} />
      <meshStandardMaterial
        color="#ffffff"
        emissive="#bae6fd"
        emissiveIntensity={0.45}
        roughness={0.3}
      />
    </mesh>
  );
}

function CarriedGiftProp() {
  const { scene } = useGLBAsset('/assets/models/npcs/gift-red.glb', 0.44);
  if (!scene) return null;
  return (
    <group position={[0.28, 0.88, 0.34]} rotation={[0.14, 0.35, -0.08]}>
      <primitive object={scene} />
    </group>
  );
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
  sleighSeat = null,
  isPassenger = false,
  carryingGift = false,
  holdingSnowball = false,
  knockdownActive = false,
}: AvatarModelProps) {
  const outfit = getCharacterOutfitById(appearance.outfitId);
  const { scene, animations } = useGLBAsset(outfit.modelUrl, 1.65);

  const modelWrapperRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentClipRef = useRef<string | null>(null);
  const wasSpecialPoseRef = useRef(false);
  const hipOffsetXRef = useRef<number>(0);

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

    scene.updateMatrixWorld(true);
    const hipBone = findBone(scene, 'hips', 'Hips', 'chest');
    if (hipBone) {
      const hipWorld = new THREE.Vector3();
      hipBone.getWorldPosition(hipWorld);
      scene.worldToLocal(hipWorld);
      hipOffsetXRef.current = Math.abs(hipWorld.x) > 1e-4 ? -hipWorld.x : 0;
    } else {
      hipOffsetXRef.current = 0;
    }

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
    const isSeatedRide = isDriving || isPassenger || Boolean(sleighSeat);
    const desiredAnim = isSeatedRide ? 'idle' : animRef.current;

    const bones = rideBonesRef.current;
    const restQuats = restQuatsRef.current;

    // Restore rest bone transforms cleanly once when exiting a vehicle or aim pose
    const needsPose = isSeatedRide || (holdingSnowball && !knockdownActive);
    if (wasSpecialPoseRef.current && !needsPose) {
      (Object.keys(bones) as BoneKey[]).forEach((key) => {
        const bone = bones[key];
        const rq = restQuats[key];
        if (bone && rq) {
          bone.quaternion.copy(rq);
        }
      });
    }
    wasSpecialPoseRef.current = needsPose;

    if (mixer) {
      currentClipRef.current = syncCharacterClip(
        actionsRef.current,
        desiredAnim,
        currentClipRef.current
      );
      mixer.update(dt);
    }

    // Apply dedicated pose for Sleigh Driver, Sleigh Rear Defender, Bike Driver, or Bike Passenger
    if (sleighSeat === 'driver') {
      // Front green sleigh bench posture: upright torso, arms forward gripping reindeer reins, knees bent inside footwell
      if (bones.chest) bones.chest.rotation.x = 0.14;
      if (bones.upperArmL) bones.upperArmL.rotation.set(1.25, 0, -0.14, 'YXZ');
      if (bones.lowerArmL) bones.lowerArmL.rotation.set(0.28, 0, 0.06, 'YXZ');
      if (bones.upperArmR) bones.upperArmR.rotation.set(1.25, 0, 0.14, 'YXZ');
      if (bones.lowerArmR) bones.lowerArmR.rotation.set(0.28, 0, -0.06, 'YXZ');
      if (bones.upperLegL && restQuats.upperLegL) {
        bones.upperLegL.quaternion.copy(restQuats.upperLegL).multiply(LEG_DELTA_L);
      }
      if (bones.lowerLegL) bones.lowerLegL.rotation.set(-1.12, 0, 0, 'YXZ');
      if (bones.upperLegR && restQuats.upperLegR) {
        bones.upperLegR.quaternion.copy(restQuats.upperLegR).multiply(LEG_DELTA_R);
      }
      if (bones.lowerLegR) bones.lowerLegR.rotation.set(-1.12, 0, 0, 'YXZ');
    } else if (sleighSeat === 'passenger') {
      // Rear sleigh tail step defender stance: braced posture facing back at Troll, left hand on rail, right arm aiming snowball
      if (bones.chest) bones.chest.rotation.x = 0.08;
      if (bones.upperArmL) bones.upperArmL.rotation.set(0.95, 0, -0.22, 'YXZ');
      if (bones.lowerArmL) bones.lowerArmL.rotation.set(0.35, 0, 0.08, 'YXZ');
      if (bones.upperArmR) {
        bones.upperArmR.rotation.set(holdingSnowball ? 1.85 : 0.95, 0, holdingSnowball ? -0.16 : 0.22, 'YXZ');
      }
      if (bones.lowerArmR) bones.lowerArmR.rotation.set(0.42, 0, -0.12, 'YXZ');
      if (bones.upperLegL && restQuats.upperLegL) {
        bones.upperLegL.quaternion.copy(restQuats.upperLegL);
      }
      if (bones.lowerLegL) bones.lowerLegL.rotation.set(-0.22, 0, 0, 'YXZ');
      if (bones.upperLegR && restQuats.upperLegR) {
        bones.upperLegR.quaternion.copy(restQuats.upperLegR);
      }
      if (bones.lowerLegR) bones.lowerLegR.rotation.set(-0.22, 0, 0, 'YXZ');
    } else if (isDriving && ridingVehicleKind) {
      if (ridingVehicleKind === 'snowboard') {
        if (bones.chest) bones.chest.rotation.x = 0.14;
        if (bones.upperArmL) bones.upperArmL.rotation.set(0.2, 0, -0.25, 'YXZ');
        if (bones.upperArmR) bones.upperArmR.rotation.set(0.2, 0, 0.25, 'YXZ');
      } else if (ridingVehicleKind === 'kick-scooter') {
        if (bones.chest) bones.chest.rotation.x = 0.16;
        if (bones.upperArmL) bones.upperArmL.rotation.set(1.42, 0, -0.02, 'YXZ');
        if (bones.lowerArmL) bones.lowerArmL.rotation.set(0.14, 0, 0.04, 'YXZ');
        if (bones.upperArmR) bones.upperArmR.rotation.set(1.42, 0, 0.02, 'YXZ');
        if (bones.lowerArmR) bones.lowerArmR.rotation.set(0.14, 0, -0.04, 'YXZ');
        if (bones.upperLegL && restQuats.upperLegL) {
          bones.upperLegL.quaternion.copy(restQuats.upperLegL);
        }
        if (bones.lowerLegL && restQuats.lowerLegL) {
          bones.lowerLegL.quaternion.copy(restQuats.lowerLegL);
        }
        if (bones.upperLegR && restQuats.upperLegR) {
          bones.upperLegR.quaternion.copy(restQuats.upperLegR);
        }
        if (bones.lowerLegR && restQuats.lowerLegR) {
          bones.lowerLegR.quaternion.copy(restQuats.lowerLegR);
        }
      } else {
        if (bones.chest) bones.chest.rotation.x = 0.34;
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
    } else if (holdingSnowball && !knockdownActive) {
      if (bones.upperArmR) bones.upperArmR.rotation.set(1.85, 0, -0.18, 'YXZ');
      if (bones.lowerArmR) bones.lowerArmR.rotation.set(0.42, 0, -0.12, 'YXZ');
    }

    const wrapper = modelWrapperRef.current;
    if (wrapper) {
      const cx = hipOffsetXRef.current;
      if (knockdownActive && !isSeatedRide) {
        wrapper.position.set(cx, 0.25, 0);
        wrapper.rotation.set(-Math.PI / 2, 0, 0);
      } else if (sleighSeat === 'driver') {
        wrapper.position.set(cx, 0, 0.38);
        wrapper.rotation.set(0, 0, 0);
      } else if (sleighSeat === 'passenger') {
        wrapper.position.set(cx, 0, 0);
        wrapper.rotation.set(0, 0, 0);
      } else if (isDriving && ridingVehicleKind) {
        wrapper.position.set(cx, 0, VEHICLE_CATALOG[ridingVehicleKind].riderOffsetZ);
        wrapper.rotation.set(0, 0, 0);
      } else if (isPassenger) {
        wrapper.position.set(cx, -0.1, 0);
        wrapper.rotation.set(0, 0, 0);
      } else if (desiredAnim === 'dance') {
        const t = state.clock.elapsedTime * 7.5;
        wrapper.position.set(cx, Math.abs(Math.sin(t)) * 0.14, 0);
        wrapper.rotation.set(0, Math.sin(t * 0.5) * 0.25, 0);
      } else if (desiredAnim === 'sit') {
        wrapper.position.set(cx, -0.28, 0);
        wrapper.rotation.set(0, 0, 0);
      } else {
        wrapper.position.set(cx, 0, 0);
        wrapper.rotation.set(0, 0, 0);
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
        {carryingGift && <CarriedGiftProp />}
        {holdingSnowball && !knockdownActive && !ridingVehicleKind && !isPassenger && (
          <CarriedSnowballProp />
        )}
      </group>
    </group>
  );
}
