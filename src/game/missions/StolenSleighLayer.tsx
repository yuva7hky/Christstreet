import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import type { SnowballAimState } from '../../features/games/useSnowballFight';
import { SNOWBALL_GRAVITY } from '../../features/games/snowballTypes';
import {
  MONSTER_CAVE_SPOT,
  REINDEER_SANTA_HOME,
  SLEIGH_MONSTER_MAX_HP,
  SLEIGH_START_RING,
  SLEIGH_WORKSHOP_HOME,
  type DefenderSnowballShot,
  type DefenderSnowSplash,
  type StolenSleighPhase,
  type StolenSleighRuntimeState,
} from '../../features/missions/stolenSleighTypes';
import { useGLBAsset } from '../../lib/assetLoader';
import type { PlayerRuntimeState } from '../../types/game';
import { ProximityZone } from '../environment/ProximityZone';
import { getGroundSurfaceAt } from '../physics/ground';

interface StolenSleighLayerProps {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius: number;
  phase: StolenSleighPhase;
  runtimeRef: React.MutableRefObject<StolenSleighRuntimeState>;
  showPinkStartRing: boolean;
  defenderAimRef: React.MutableRefObject<SnowballAimState>;
  defenderShotsRef: React.MutableRefObject<DefenderSnowballShot[]>;
  defenderSplashesRef: React.MutableRefObject<DefenderSnowSplash[]>;
}

const MAX_DEF_SHOTS = 8;
const MAX_DEF_SPLASH = 6;
const DEF_SHARDS = 10;
const SPLASH_DIRS: ReadonlyArray<[number, number, number]> = Array.from(
  { length: DEF_SHARDS },
  (_, k) => {
    const a = (k / DEF_SHARDS) * Math.PI * 2;
    return [Math.cos(a) * (2.5 + (k % 3) * 1.2), 3.0 + (k % 4) * 0.6, Math.sin(a) * (2.5 + (k % 3) * 1.2)];
  }
);

function EastPerimeterCave() {
  const { scene: caveScene } = useGLBAsset('/assets/models/nature/cave-entrance.glb', 6.4);
  const { scene: pineScene } = useGLBAsset('/assets/models/nature/snowy-pine-tree.glb', 7.2);

  return (
    <group
      position={[MONSTER_CAVE_SPOT.x, 0, MONSTER_CAVE_SPOT.z]}
      rotation={[0, MONSTER_CAVE_SPOT.rotY, 0]}
    >
      {caveScene && <primitive object={caveScene} />}
      <mesh position={[0, 2.5, -2.8]} castShadow>
        <dodecahedronGeometry args={[4.4, 1]} />
        <meshStandardMaterial color="#334155" roughness={0.92} />
      </mesh>
      <mesh position={[-3.4, 1.9, -1.2]}>
        <dodecahedronGeometry args={[2.4, 1]} />
        <meshStandardMaterial color="#475569" roughness={0.9} />
      </mesh>
      <mesh position={[3.4, 1.9, -1.2]}>
        <dodecahedronGeometry args={[2.5, 1]} />
        <meshStandardMaterial color="#475569" roughness={0.9} />
      </mesh>
      <mesh position={[0, 5.4, -2.4]} scale={[1.15, 0.36, 1.1]}>
        <sphereGeometry args={[3.2, 10, 8]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.8} />
      </mesh>
      <mesh position={[0, 1.4, -1.8]}>
        <sphereGeometry args={[0.35, 10, 10]} />
        <meshBasicMaterial color="#fb923c" transparent opacity={0.75} />
      </mesh>
      {pineScene && <primitive object={pineScene} position={[-6.4, 0, -2.5]} />}
      <Billboard position={[0, 6.8, 0]} follow>
        <Text fontSize={0.42} color="#e2e8f0" outlineWidth={0.05} outlineColor="#0f172a">
          Monster Ice Cave
        </Text>
      </Billboard>
    </group>
  );
}

function SleighMissionStartRing() {
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const sparkleRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const pulse = 1 + Math.sin(t * 3.4) * 0.08;
    if (outerRingRef.current) outerRingRef.current.scale.set(pulse, pulse, 1);
    if (innerRingRef.current) innerRingRef.current.rotation.z = t * 0.6;
    for (let i = 0; i < sparkleRefs.current.length; i++) {
      const m = sparkleRefs.current[i];
      if (!m) continue;
      const angle = t * 1.1 + (i / 6) * Math.PI * 2;
      m.position.set(
        Math.cos(angle) * (SLEIGH_START_RING.triggerRadius - 0.55),
        0.35 + Math.sin(t * 3 + i) * 0.22,
        Math.sin(angle) * (SLEIGH_START_RING.triggerRadius - 0.55)
      );
    }
  });

  return (
    <group position={[SLEIGH_START_RING.x, 0.05, SLEIGH_START_RING.z]}>
      <mesh ref={outerRingRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SLEIGH_START_RING.triggerRadius - 0.55, SLEIGH_START_RING.triggerRadius + 0.25, 36]} />
        <meshBasicMaterial color="#f472b6" transparent opacity={0.38} side={THREE.DoubleSide} />
      </mesh>
      <mesh ref={innerRingRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[SLEIGH_START_RING.triggerRadius - 0.85, SLEIGH_START_RING.triggerRadius - 0.55, 36]} />
        <meshBasicMaterial color="#ec4899" transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
      {Array.from({ length: 6 }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            sparkleRefs.current[idx] = el;
          }}
        >
          <sphereGeometry args={[0.1, 8, 8]} />
          <meshBasicMaterial color="#fbcfe8" />
        </mesh>
      ))}
      <Billboard position={[0, 3.1, 0]} follow>
        <Text fontSize={0.34} color="#fbcfe8" outlineWidth={0.05} outlineColor="#831843">
          THE STOLEN SLEIGH
        </Text>
      </Billboard>
    </group>
  );
}

/**
 * One harnessed reindeer pulled/galloping synchronously with the active Sleigh.
 */
function DynamicHarnessReindeer({
  localPos,
  phaseOffset,
  runtimeRef,
}: {
  localPos: [number, number, number];
  phaseOffset: number;
  runtimeRef: React.MutableRefObject<StolenSleighRuntimeState>;
}) {
  const { scene, animations } = useGLBAsset('/assets/models/reindeer/reindeer.glb', 1.55);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const idleRef = useRef<THREE.AnimationAction | null>(null);
  const trotRef = useRef<THREE.AnimationAction | null>(null);
  const runningStateRef = useRef<boolean>(false);

  useEffect(() => {
    if (!scene) return;
    const mixer = new THREE.AnimationMixer(scene);
    const idleClip = animations.find((a) => a.name.toLowerCase() === 'idle') ?? animations[0];
    const trotClip = animations.find((a) => a.name.toLowerCase() === 'trot') ?? idleClip;
    if (idleClip) {
      idleRef.current = mixer.clipAction(idleClip);
      idleRef.current.time = phaseOffset;
      idleRef.current.play();
    }
    if (trotClip) {
      trotRef.current = mixer.clipAction(trotClip);
      trotRef.current.timeScale = 1.5;
    }
    runningStateRef.current = false;
    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      idleRef.current = null;
      trotRef.current = null;
    };
  }, [scene, animations, phaseOffset]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const isGalloping = runtimeRef.current.sleighSpeed > 1.2;
    if (isGalloping !== runningStateRef.current) {
      runningStateRef.current = isGalloping;
      if (isGalloping && trotRef.current) {
        idleRef.current?.fadeOut(0.15);
        trotRef.current.reset().fadeIn(0.15).play();
      } else if (!isGalloping && idleRef.current) {
        trotRef.current?.fadeOut(0.2);
        idleRef.current.reset().fadeIn(0.2).play();
      }
    }
    mixerRef.current?.update(dt);
  });

  if (!scene) return null;
  return (
    <group position={localPos} rotation={[0, Math.PI / 2, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.6, 12]} />
        <meshBasicMaterial color="#0b162c" transparent opacity={0.25} depthWrite={false} />
      </mesh>
      <primitive object={scene} />
    </group>
  );
}

/**
 * Active Troll Monster with walk/run clips, riding pose inside stolen sleigh,
 * defeated flat fall pose, and 4-segment Co-op overhead health bar.
 */
function MissionTrollMonster({
  runtimeRef,
  active,
}: {
  runtimeRef: React.MutableRefObject<StolenSleighRuntimeState>;
  active: boolean;
}) {
  const { scene, animations } = useGLBAsset('/assets/models/npcs/troll-rigged.glb', 2.65);
  const rootRef = useRef<THREE.Group>(null);
  const actorRef = useRef<THREE.Group>(null);
  const hpBarRef = useRef<THREE.Group>(null);
  const segRefs = useRef<Array<THREE.Mesh | null>>([]);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const walkActionRef = useRef<THREE.AnimationAction | null>(null);
  const runActionRef = useRef<THREE.AnimationAction | null>(null);
  const activeClipRef = useRef<'walk' | 'run'>('walk');

  const boneRefs = useRef<{
    leftArm: THREE.Object3D | null;
    rightArm: THREE.Object3D | null;
    head: THREE.Object3D | null;
    restLA: THREE.Quaternion | null;
    restRA: THREE.Quaternion | null;
    restHead: THREE.Quaternion | null;
  }>({
    leftArm: null,
    rightArm: null,
    head: null,
    restLA: null,
    restRA: null,
    restHead: null,
  });

  useEffect(() => {
    if (!scene || !active) return;

    const la = scene.getObjectByName('LeftArm') ?? null;
    const ra = scene.getObjectByName('RightArm') ?? null;
    const hd = scene.getObjectByName('Head') ?? null;
    boneRefs.current = {
      leftArm: la,
      rightArm: ra,
      head: hd,
      restLA: la ? la.quaternion.clone() : null,
      restRA: ra ? ra.quaternion.clone() : null,
      restHead: hd ? hd.quaternion.clone() : null,
    };

    const mixer = new THREE.AnimationMixer(scene);
    const walkClip = animations.find((a) => a.name.toLowerCase() === 'walk') ?? animations[0];
    const runClip = animations.find((a) => a.name.toLowerCase() === 'run') ?? walkClip;

    if (walkClip) walkActionRef.current = mixer.clipAction(walkClip);
    if (runClip) {
      runActionRef.current = mixer.clipAction(runClip);
      runActionRef.current.timeScale = 1.25;
    }

    activeClipRef.current = 'walk';
    walkActionRef.current?.reset().play();
    mixerRef.current = mixer;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      walkActionRef.current = null;
      runActionRef.current = null;
    };
  }, [scene, animations, active]);

  useFrame((state, delta) => {
    if (!active) return;
    const dt = Math.min(delta, 0.05);
    const r = runtimeRef.current;

    if (rootRef.current) {
      const gy = getGroundSurfaceAt(r.monsterX, r.monsterZ).groundY;
      rootRef.current.position.set(r.monsterX, gy, r.monsterZ);
      rootRef.current.rotation.y = r.monsterRotY;
    }

    const desiredClip: 'walk' | 'run' = r.monsterAnim === 'run' ? 'run' : 'walk';
    if (desiredClip !== activeClipRef.current) {
      const prev = desiredClip === 'run' ? walkActionRef.current : runActionRef.current;
      const next = desiredClip === 'run' ? runActionRef.current : walkActionRef.current;
      if (next && next !== prev) {
        prev?.fadeOut(0.18);
        next.reset().fadeIn(0.18).play();
      }
      activeClipRef.current = desiredClip;
    }

    if (r.monsterAnim === 'walk' || r.monsterAnim === 'run') {
      mixerRef.current?.update(dt);
    }

    // Update Co-op 4-segment overhead Health Bar cleanly without React state churn
    if (hpBarRef.current) {
      const showHp = r.mode === 'coop' || r.monsterHp < SLEIGH_MONSTER_MAX_HP;
      hpBarRef.current.visible = showHp;
      if (showHp) {
        for (let i = 0; i < SLEIGH_MONSTER_MAX_HP; i++) {
          const m = segRefs.current[i];
          if (!m) continue;
          const alive = i < r.monsterHp;
          (m.material as THREE.MeshBasicMaterial).color.set(
            alive ? (r.monsterHp <= 1 ? '#f97316' : '#ef4444') : '#1e293b'
          );
        }
      }
    }

    const t = state.clock.elapsedTime;
    const b = boneRefs.current;
    const actor = actorRef.current;
    if (!actor) return;

    if (r.monsterAnim === 'defeated') {
      actor.position.set(0, 0.42, 0);
      actor.rotation.set(-Math.PI / 2, 0, 0);
      actor.scale.setScalar(1);
    } else if (r.monsterAnim === 'stunned') {
      // Fall flat for ~1.7s, then push smoothly upright in the last 0.5s before resuming chase
      const standProgress =
        r.monsterStunnedTimer <= 0.5 ? 1 - Math.max(0, r.monsterStunnedTimer) / 0.5 : 0;
      actor.position.set(0, 0.42 * (1 - standProgress), 0);
      actor.rotation.set(-Math.PI / 2 * (1 - standProgress), 0, 0);
      actor.scale.setScalar(1);
    } else if (r.monsterAnim === 'riding') {
      // Seated inside Santa's Sleigh holding reins while 4 reindeer pull
      actor.position.set(0, 0.36, 0);
      actor.rotation.set(0.18, 0, 0);
      actor.scale.setScalar(0.86);
      if (b.leftArm) b.leftArm.rotation.set(1.2, 0, -0.1, 'YXZ');
      if (b.rightArm) b.rightArm.rotation.set(1.2, 0, 0.1, 'YXZ');
    } else if (r.monsterAnim === 'roar') {
      actor.position.set(0, 0, 0);
      actor.rotation.set(0, 0, 0);
      actor.scale.setScalar(1.04 + Math.sin(t * 14) * 0.03);
      if (b.leftArm) b.leftArm.rotation.set(-0.6, 0, -1.1, 'YXZ');
      if (b.rightArm) b.rightArm.rotation.set(-0.6, 0, 1.1, 'YXZ');
      if (b.head) b.head.rotation.x = -0.38 + Math.sin(t * 16) * 0.08;
    } else if (r.monsterAnim === 'attack') {
      actor.position.set(0, 0, 0);
      actor.rotation.set(0, 0, 0);
      actor.scale.setScalar(1);
      if (b.rightArm) b.rightArm.rotation.set(-1.35 + Math.sin(t * 14) * 0.45, 0, 0.25, 'YXZ');
      if (b.leftArm) b.leftArm.rotation.set(-0.85, 0, -0.3, 'YXZ');
    } else if (r.monsterAnim === 'idle') {
      actor.position.set(0, 0, 0);
      actor.rotation.set(0, 0, 0);
      actor.scale.set(1, 1 + Math.sin(t * 2.3) * 0.025, 1);
      if (b.leftArm && b.restLA) b.leftArm.quaternion.copy(b.restLA);
      if (b.rightArm && b.restRA) b.rightArm.quaternion.copy(b.restRA);
      if (b.head && b.restHead) b.head.quaternion.copy(b.restHead);
    } else {
      actor.position.set(0, 0, 0);
      actor.rotation.set(0, 0, 0);
      actor.scale.setScalar(1);
    }
  });

  if (!active || !scene) return null;

  return (
    <group ref={rootRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <circleGeometry args={[1.05, 18]} />
        <meshBasicMaterial color="#7f1d1d" transparent opacity={0.34} depthWrite={false} />
      </mesh>
      <group ref={actorRef}>
        <primitive object={scene} />
      </group>
      <Billboard position={[0, 3.25, 0]} follow>
        <Text fontSize={0.28} color="#f87171" outlineWidth={0.04} outlineColor="#450a0a">
          Frost Troll
        </Text>
        {/* 4-Segment Troll Health Bar */}
        <group ref={hpBarRef} position={[0, 0.34, 0]}>
          <mesh position={[0, 0, -0.02]}>
            <planeGeometry args={[1.54, 0.2]} />
            <meshBasicMaterial color="#090d16" />
          </mesh>
          {Array.from({ length: SLEIGH_MONSTER_MAX_HP }).map((_, i) => (
            <mesh
              key={i}
              ref={(el) => {
                segRefs.current[i] = el;
              }}
              position={[-0.54 + i * 0.36, 0, 0]}
            >
              <planeGeometry args={[0.31, 0.13]} />
              <meshBasicMaterial color="#ef4444" />
            </mesh>
          ))}
        </group>
      </Billboard>
    </group>
  );
}

/**
 * Full 4-Reindeer + Reins + Stealable/Drivable Sleigh rig + Reacting Santa.
 */
function MissionSleighAndSanta({
  runtimeRef,
  phase,
}: {
  runtimeRef: React.MutableRefObject<StolenSleighRuntimeState>;
  phase: StolenSleighPhase;
}) {
  const { scene: sleighScene } = useGLBAsset('/assets/models/santa/sleigh.glb', 1.65);
  const { scene: santaScene } = useGLBAsset('/assets/models/santa/santa-claus-main.glb', 1.95);
  const sleighRef = useRef<THREE.Group>(null);
  const santaRef = useRef<THREE.Group>(null);
  const arrowRef = useRef<THREE.Mesh>(null);
  const pinkRingRef = useRef<THREE.Mesh>(null);
  const deliveryRingRef = useRef<THREE.Mesh>(null);

  const santaCopy = useMemo(() => (santaScene ? santaScene.clone(true) : null), [santaScene]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const r = runtimeRef.current;

    if (sleighRef.current) {
      const gy = getGroundSurfaceAt(r.sleighX, r.sleighZ).groundY;
      sleighRef.current.position.set(r.sleighX, gy, r.sleighZ);
      // Local +X of sleigh & harnessed reindeer faces forward along r.sleighRotY!
      sleighRef.current.rotation.y = r.sleighRotY - Math.PI / 2;
    }

    if (santaRef.current) {
      if (phase === 'MONSTER_STEALS_SLEIGH' || phase === 'OPENING_CINEMATIC') {
        santaRef.current.rotation.y = REINDEER_SANTA_HOME.rotY + Math.sin(t * 14) * 0.15;
        santaRef.current.position.y = Math.abs(Math.sin(t * 8)) * 0.12;
      } else if (phase === 'SLEIGH_DELIVERED' || phase === 'MISSION_COMPLETED') {
        santaRef.current.rotation.y = REINDEER_SANTA_HOME.rotY + Math.sin(t * 5) * 0.3;
        santaRef.current.position.y = Math.abs(Math.sin(t * 9)) * 0.25;
      } else {
        santaRef.current.rotation.y = REINDEER_SANTA_HOME.rotY;
        santaRef.current.position.y = 0;
      }
    }

    if (arrowRef.current) {
      arrowRef.current.position.y = 2.6 + Math.sin(t * 4.5) * 0.3;
      arrowRef.current.rotation.y = t * 1.8;
    }
    if (pinkRingRef.current) {
      const s = 1 + Math.sin(t * 4.0) * 0.08;
      pinkRingRef.current.scale.set(s, s, 1);
    }
    if (deliveryRingRef.current) {
      const s = 1 + Math.sin(t * 3.8) * 0.07;
      deliveryRingRef.current.scale.set(s, s, 1);
    }
  });

  const showCaveRescueArrow =
    runtimeRef.current.sleighState === 'at_cave' &&
    (phase === 'MONSTER_AT_CAVE' ||
      phase === 'PLAYER_NAVIGATING_TO_CAVE' ||
      phase === 'MONSTER_CHASE_ACTIVE');

  const showDeliveryZone =
    phase === 'ESCAPING_TO_WORKSHOP' ||
    phase === 'SLEIGH_RESCUED' ||
    phase === 'WAITING_REBOARD';

  return (
    <group>
      {/* Dynamic 4-Reindeer + Harness Reins + Sleigh Rig */}
      <group ref={sleighRef} position={[SLEIGH_WORKSHOP_HOME.x, 0, SLEIGH_WORKSHOP_HOME.z]}>
        {/* Rotate raw sleigh.glb +90° Y so its front runners point along local +X directly behind the reindeer */}
        {sleighScene && (
          <group rotation={[0, Math.PI / 2, 0]}>
            <primitive object={sleighScene} />
          </group>
        )}

        {/* Red & gold harness reins permanently attached from sleigh to all 4 reindeer */}
        <group>
          <mesh position={[4.1, 0.72, -0.8]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 6.4, 6]} />
            <meshStandardMaterial color="#b71c1c" roughness={0.6} />
          </mesh>
          <mesh position={[4.1, 0.72, 0.8]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.035, 0.035, 6.4, 6]} />
            <meshStandardMaterial color="#b71c1c" roughness={0.6} />
          </mesh>
          <mesh position={[3.5, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 1.7, 6]} />
            <meshStandardMaterial color="#6d4c41" />
          </mesh>
          <mesh position={[6.7, 0.72, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 1.7, 6]} />
            <meshStandardMaterial color="#6d4c41" />
          </mesh>
        </group>

        {/* 4 Harnessed Reindeer running smoothly in front of Sleigh */}
        <DynamicHarnessReindeer localPos={[3.5, 0, -0.8]} phaseOffset={0.1} runtimeRef={runtimeRef} />
        <DynamicHarnessReindeer localPos={[3.5, 0, 0.8]} phaseOffset={0.9} runtimeRef={runtimeRef} />
        <DynamicHarnessReindeer localPos={[6.7, 0, -0.8]} phaseOffset={1.7} runtimeRef={runtimeRef} />
        <DynamicHarnessReindeer localPos={[6.7, 0, 0.8]} phaseOffset={2.5} runtimeRef={runtimeRef} />

        {showCaveRescueArrow && (
          <group>
            <mesh ref={pinkRingRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
              <ringGeometry args={[1.95, 2.4, 28]} />
              <meshBasicMaterial color="#ec4899" transparent opacity={0.88} side={THREE.DoubleSide} />
            </mesh>
            <mesh ref={arrowRef} position={[0, 2.6, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.55, 0.95, 4]} />
              <meshStandardMaterial
                color="#ff4da6"
                emissive="#ec4899"
                emissiveIntensity={0.95}
              />
            </mesh>
            <Billboard position={[0, 3.65, 0]} follow>
              <Text fontSize={0.34} color="#fbcfe8" outlineWidth={0.05} outlineColor="#831843">
                RESCUE SLEIGH
              </Text>
            </Billboard>
          </group>
        )}
      </group>

      {/* Reacting / Celebrating Santa at workshop */}
      <group
        ref={santaRef}
        position={[REINDEER_SANTA_HOME.x, 0, REINDEER_SANTA_HOME.z]}
      >
        {santaCopy && <primitive object={santaCopy} />}
        <Billboard position={[0, 2.38, 0]} follow>
          <Text fontSize={0.22} color="#ffd54f" outlineWidth={0.03} outlineColor="#0b162c">
            {phase === 'SLEIGH_DELIVERED' || phase === 'MISSION_COMPLETED'
              ? 'Ho Ho! Thank You!'
              : phase === 'MONSTER_STEALS_SLEIGH'
                ? 'My Sleigh & Reindeer!!'
                : 'Santa Claus'}
          </Text>
        </Billboard>
      </group>

      {/* Delivery Ring */}
      {showDeliveryZone && (
        <group position={[SLEIGH_WORKSHOP_HOME.x, 0.06, SLEIGH_WORKSHOP_HOME.z]}>
          <mesh ref={deliveryRingRef} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[3.4, 4.1, 32]} />
            <meshBasicMaterial color="#4ade80" transparent opacity={0.85} side={THREE.DoubleSide} />
          </mesh>
          <Billboard position={[0, 3.4, 0]} follow>
            <Text fontSize={0.38} color="#bbf7d0" outlineWidth={0.05} outlineColor="#14532d">
              RETURN SLEIGH HERE
            </Text>
          </Billboard>
        </group>
      )}
    </group>
  );
}

/**
 * Rear-seat Co-op Defender red trajectory arc + flying snowballs + monster splash bursts.
 */
function DefenderSnowballVisuals({
  aimRef,
  shotsRef,
  splashesRef,
}: {
  aimRef: React.MutableRefObject<SnowballAimState>;
  shotsRef: React.MutableRefObject<DefenderSnowballShot[]>;
  splashesRef: React.MutableRefObject<DefenderSnowSplash[]>;
}) {
  const arcGroupRef = useRef<THREE.Group>(null);
  const reticleRef = useRef<THREE.Mesh>(null);
  const ballPool = useRef<Array<THREE.Mesh | null>>([]);
  const shardPool = useRef<Array<THREE.Mesh | null>>([]);

  const lineMat = useMemo(
    () => new THREE.LineBasicMaterial({ color: '#ff2e2e', transparent: true, opacity: 0.92 }),
    []
  );
  const lineGeom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(33 * 3), 3));
    return g;
  }, []);
  const lineObj = useMemo(() => new THREE.Line(lineGeom, lineMat), [lineGeom, lineMat]);

  useFrame(() => {
    const aim = aimRef.current;
    if (arcGroupRef.current) {
      arcGroupRef.current.visible = aim.active && aim.arcPoints.length >= 2;
      if (arcGroupRef.current.visible) {
        const locked = Boolean(aim.lockedTargetLabel);
        lineMat.color.set(locked ? '#4ade80' : '#ff2e2e');
        const attr = lineGeom.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        const count = Math.min(aim.arcPoints.length, 33);
        for (let i = 0; i < 33; i++) {
          const pt = aim.arcPoints[Math.min(i, count - 1)];
          arr[i * 3] = pt[0];
          arr[i * 3 + 1] = pt[1];
          arr[i * 3 + 2] = pt[2];
        }
        attr.needsUpdate = true;
        lineGeom.setDrawRange(0, count);
        if (reticleRef.current) {
          reticleRef.current.position.set(aim.landingX, aim.landingY + 0.05, aim.landingZ);
          (reticleRef.current.material as THREE.MeshBasicMaterial).color.set(
            locked ? '#4ade80' : '#ff2e2e'
          );
        }
      }
    }

    const shots = shotsRef.current;
    for (let i = 0; i < MAX_DEF_SHOTS; i++) {
      const m = ballPool.current[i];
      if (!m) continue;
      if (i < shots.length) {
        const sb = shots[i];
        const t = sb.elapsed;
        m.visible = true;
        m.position.set(
          sb.startX + sb.vx * t,
          sb.startY + sb.vy * t - 0.5 * SNOWBALL_GRAVITY * t * t,
          sb.startZ + sb.vz * t
        );
      } else {
        m.visible = false;
      }
    }

    const splashes = splashesRef.current;
    for (let i = 0; i < MAX_DEF_SPLASH; i++) {
      if (i < splashes.length) {
        const sp = splashes[i];
        const t = sp.age;
        const p = Math.min(1, t / 0.55);
        for (let k = 0; k < DEF_SHARDS; k++) {
          const m = shardPool.current[i * DEF_SHARDS + k];
          if (!m) continue;
          const [vx, vy, vz] = SPLASH_DIRS[k];
          m.visible = true;
          m.position.set(
            sp.x + vx * t,
            Math.max(0.06, sp.y + vy * t - 0.5 * 14 * t * t),
            sp.z + vz * t
          );
          m.scale.setScalar(Math.max(0.01, (1 - p) * 1.15));
        }
      } else {
        for (let k = 0; k < DEF_SHARDS; k++) {
          const m = shardPool.current[i * DEF_SHARDS + k];
          if (m) m.visible = false;
        }
      }
    }
  });

  return (
    <group>
      <group ref={arcGroupRef} visible={false}>
        <primitive object={lineObj} />
        <mesh ref={reticleRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.52, 0.78, 22]} />
          <meshBasicMaterial color="#ff2e2e" transparent opacity={0.9} side={THREE.DoubleSide} />
        </mesh>
      </group>
      {Array.from({ length: MAX_DEF_SHOTS }).map((_, i) => (
        <mesh
          key={`dsb-${i}`}
          ref={(el) => {
            ballPool.current[i] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.18, 10, 10]} />
          <meshStandardMaterial color="#ffffff" emissive="#bae6fd" emissiveIntensity={0.45} />
        </mesh>
      ))}
      {Array.from({ length: MAX_DEF_SPLASH * DEF_SHARDS }).map((_, i) => (
        <mesh
          key={`dsp-${i}`}
          ref={(el) => {
            shardPool.current[i] = el;
          }}
          visible={false}
        >
          <dodecahedronGeometry args={[0.1, 0]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      ))}
    </group>
  );
}

export function StolenSleighLayer({
  playerStateRef,
  renderRadius,
  phase,
  runtimeRef,
  showPinkStartRing,
  defenderAimRef,
  defenderShotsRef,
  defenderSplashesRef,
}: StolenSleighLayerProps) {
  const isMissionRunning =
    phase !== 'IDLE' && phase !== 'MISSION_PREVIEW' && phase !== 'PARTY_LOBBY';

  return (
    <group>
      <ProximityZone
        centerX={MONSTER_CAVE_SPOT.x}
        centerZ={MONSTER_CAVE_SPOT.z}
        radius={renderRadius + 38}
        playerStateRef={playerStateRef}
      >
        <EastPerimeterCave />
      </ProximityZone>

      {showPinkStartRing && <SleighMissionStartRing />}

      {isMissionRunning && (
        <>
          <MissionTrollMonster runtimeRef={runtimeRef} active />
          <MissionSleighAndSanta runtimeRef={runtimeRef} phase={phase} />
          <DefenderSnowballVisuals
            aimRef={defenderAimRef}
            shotsRef={defenderShotsRef}
            splashesRef={defenderSplashesRef}
          />
        </>
      )}
    </group>
  );
}
