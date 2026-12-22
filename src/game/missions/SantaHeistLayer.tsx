import { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import type {
  HeistPhase,
  HeistRuntimeState,
  HidingTreeSpot,
} from '../../features/missions/heistTypes';
import { WORKSHOP_GIFT_SPOT } from '../../features/missions/heistTypes';
import { useGLBAsset } from '../../lib/assetLoader';
import { getGroundSurfaceAt } from '../physics/ground';

interface SantaHeistLayerProps {
  phase: HeistPhase;
  runtimeRef: React.MutableRefObject<HeistRuntimeState>;
  hidingTree: HidingTreeSpot | null;
}

/**
 * Animated mission-scoped Workshop Santa using real `run` / `walk` GLB clips
 * plus an unhitching bend animation beside the sleigh when releasing the reindeer.
 */
function MissionSantaRunner({
  runtimeRef,
  active,
}: {
  runtimeRef: React.MutableRefObject<HeistRuntimeState>;
  active: boolean;
}) {
  const { scene, animations } = useGLBAsset('/assets/models/santa/santa-claus.glb', 1.95);
  const rootRef = useRef<THREE.Group>(null);
  const actorTiltRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const runActionRef = useRef<THREE.AnimationAction | null>(null);
  const walkActionRef = useRef<THREE.AnimationAction | null>(null);
  const currentAnimRef = useRef<'run' | 'walk' | 'idle' | 'release'>('idle');

  useEffect(() => {
    if (!scene || !active) return;
    const mixer = new THREE.AnimationMixer(scene);
    const runClip = animations.find((a) => a.name.toLowerCase() === 'run') ?? animations[0];
    const walkClip = animations.find((a) => a.name.toLowerCase() === 'walk') ?? runClip;

    if (runClip) {
      runActionRef.current = mixer.clipAction(runClip);
      runActionRef.current.timeScale = 1.25;
    }
    if (walkClip) {
      walkActionRef.current = mixer.clipAction(walkClip);
      walkActionRef.current.timeScale = 0.7;
    }

    currentAnimRef.current = 'run';
    runActionRef.current?.reset().play();
    mixerRef.current = mixer;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      runActionRef.current = null;
      walkActionRef.current = null;
    };
  }, [scene, animations, active]);

  useFrame((state, delta) => {
    if (!active) return;
    const dt = Math.min(delta, 0.05);
    const r = runtimeRef.current;

    if (rootRef.current) {
      const gy = getGroundSurfaceAt(r.santaX, r.santaZ).groundY;
      rootRef.current.position.set(r.santaX, gy, r.santaZ);
      rootRef.current.rotation.y = r.santaRotY;
    }

    if (actorTiltRef.current) {
      if (r.santaAnim === 'release') {
        // Lean forward toward the sleigh harness to show Santa unhitching the reindeer
        const t = state.clock.elapsedTime * 7;
        actorTiltRef.current.rotation.x = 0.34 + Math.sin(t) * 0.1;
      } else {
        actorTiltRef.current.rotation.x = 0;
      }
    }

    const mappedClip = r.santaAnim === 'run' ? 'run' : 'walk';
    const prevClip = currentAnimRef.current === 'run' ? 'run' : 'walk';
    if (mappedClip !== prevClip || r.santaAnim !== currentAnimRef.current) {
      if (mappedClip !== prevClip) {
        const prev = prevClip === 'run' ? runActionRef.current : walkActionRef.current;
        const next = mappedClip === 'run' ? runActionRef.current : walkActionRef.current;
        if (next && next !== prev) {
          prev?.fadeOut(0.16);
          next.reset().fadeIn(0.16).play();
        }
      }
      currentAnimRef.current = r.santaAnim;
    }

    if (r.santaAnim !== 'idle') {
      mixerRef.current?.update(dt);
    }
  });

  if (!active || !scene) return null;

  return (
    <group ref={rootRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.58, 14]} />
        <meshBasicMaterial color="#0b162c" transparent opacity={0.3} depthWrite={false} />
      </mesh>
      <group ref={actorTiltRef}>
        <primitive object={scene} />
      </group>
      <Billboard position={[0, 2.38, 0]} follow>
        <Text fontSize={0.23} color="#ef4444" outlineWidth={0.03} outlineColor="#0b162c">
          Santa Claus!
        </Text>
      </Billboard>
    </group>
  );
}

/**
 * Mission-scoped chasing Reindeer reusing `/assets/models/reindeer/reindeer.glb`
 * with real `idle`, `walk`, `trot`, and `graze` skeletal animations.
 */
function MissionChasingReindeer({
  runtimeRef,
  active,
}: {
  runtimeRef: React.MutableRefObject<HeistRuntimeState>;
  active: boolean;
}) {
  const { scene, animations } = useGLBAsset('/assets/models/reindeer/reindeer.glb', 1.62);
  const rootRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentClipRef = useRef<string>('idle');

  useEffect(() => {
    if (!scene || !active) return;
    const mixer = new THREE.AnimationMixer(scene);
    const map: Record<string, THREE.AnimationAction> = {};
    for (const clip of animations) {
      const action = mixer.clipAction(clip);
      if (clip.name.toLowerCase() === 'trot') {
        action.timeScale = 1.45;
      }
      map[clip.name.toLowerCase()] = action;
    }

    actionsRef.current = map;
    mixerRef.current = mixer;
    // Always start hitched in `idle` until Santa physically reaches the sleigh and frees it
    const startClip = map.idle ?? Object.values(map)[0];
    if (startClip) {
      startClip.reset().play();
      currentClipRef.current = startClip.getClip().name.toLowerCase();
    }

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      actionsRef.current = {};
    };
  }, [scene, animations, active]);

  useFrame((_, delta) => {
    if (!active) return;
    const dt = Math.min(delta, 0.05);
    const r = runtimeRef.current;

    if (rootRef.current) {
      const gy = getGroundSurfaceAt(r.reindeerX, r.reindeerZ).groundY;
      rootRef.current.position.set(r.reindeerX, gy, r.reindeerZ);
      rootRef.current.rotation.y = r.reindeerRotY;
    }

    const desired = r.reindeerAnim;
    if (desired !== currentClipRef.current) {
      const actions = actionsRef.current;
      const prev = actions[currentClipRef.current];
      const next = actions[desired] ?? actions.walk ?? actions.idle;
      if (next && next !== prev) {
        prev?.fadeOut(0.16);
        next.reset().fadeIn(0.16).play();
        currentClipRef.current = desired;
      }
    }

    mixerRef.current?.update(dt);
  });

  if (!active || !scene) return null;

  return (
    <group ref={rootRef}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.7, 16]} />
        <meshBasicMaterial color="#dc2626" transparent opacity={0.32} depthWrite={false} />
      </mesh>
      <primitive object={scene} />
      <Billboard position={[0, 2.05, 0]} follow>
        <Text fontSize={0.22} color="#fde047" outlineWidth={0.03} outlineColor="#7f1d1d">
          Sleigh Reindeer
        </Text>
      </Billboard>
    </group>
  );
}

/**
 * GTA-style bobbing hot-pink downward arrow marker hovering over the Workshop Gift Spot.
 */
function WorkshopMissionArrow() {
  const arrowGroupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (arrowGroupRef.current) {
      arrowGroupRef.current.position.y = 2.65 + Math.sin(t * 4.2) * 0.28;
      arrowGroupRef.current.rotation.y = t * 1.6;
    }
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4.0) * 0.09;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={[WORKSHOP_GIFT_SPOT.x, 0.05, WORKSHOP_GIFT_SPOT.z]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.3, 1.68, 28]} />
        <meshBasicMaterial color="#ec4899" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>

      <group ref={arrowGroupRef} position={[0, 2.65, 0]}>
        {/* Downward Arrow Stem */}
        <mesh position={[0, 0.65, 0]}>
          <boxGeometry args={[0.26, 0.72, 0.26]} />
          <meshStandardMaterial
            color="#ff3d9a"
            emissive="#db2777"
            emissiveIntensity={0.85}
            roughness={0.3}
          />
        </mesh>
        {/* Inverted Pink Downward Arrowhead */}
        <mesh rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.56, 0.88, 4]} />
          <meshStandardMaterial
            color="#ff4da6"
            emissive="#ec4899"
            emissiveIntensity={0.95}
            roughness={0.25}
          />
        </mesh>
      </group>

      <Billboard position={[0, 4.1, 0]} follow>
        <Text fontSize={0.32} color="#fbcfe8" outlineWidth={0.045} outlineColor="#831843">
          GIFT HEIST
        </Text>
      </Billboard>
    </group>
  );
}

/**
 * GTA-style golden beacon marker highlighting the randomly selected hiding pine tree
 * in the forest during Santa's Gift Heist.
 */
function HidingTreeBeacon({ tree }: { tree: HidingTreeSpot }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const arrowRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4.2) * 0.08;
      ringRef.current.scale.set(s, s, 1);
    }
    if (arrowRef.current) {
      arrowRef.current.position.y = 5.6 + Math.sin(t * 4.5) * 0.45;
      arrowRef.current.rotation.y = t * 1.8;
    }
  });

  return (
    <group position={[tree.x, 0.06, tree.z]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.35, 2.95, 28]} />
        <meshBasicMaterial color="#facc15" transparent opacity={0.88} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 2.8, 0]}>
        <cylinderGeometry args={[1.55, 2.0, 5.6, 16, 1, true]} />
        <meshBasicMaterial
          color="#facc15"
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={arrowRef} position={[0, 5.6, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.7, 1.35, 4]} />
        <meshBasicMaterial color="#fde047" />
      </mesh>
      <Billboard position={[0, 7.0, 0]} follow>
        <Text fontSize={0.42} color="#fef08a" outlineWidth={0.05} outlineColor="#713f12">
          HIDE HERE
        </Text>
      </Billboard>
    </group>
  );
}

/**
 * Renders the GTA pink downward arrow marker around Workshop gifts when idle,
 * plus mission-scoped Santa runner, Chasing Reindeer, & Hiding Tree Beacon when active.
 */
export function SantaHeistLayer({
  phase,
  runtimeRef,
  hidingTree,
}: SantaHeistLayerProps) {
  const showGiftSpotMarker = phase === 'IDLE' || phase === 'GIFT_AVAILABLE';
  const isMissionRunning = phase !== 'IDLE' && phase !== 'GIFT_AVAILABLE';
  const showBeacon =
    Boolean(hidingTree) &&
    (phase === 'REINDEER_RELEASED' ||
      phase === 'CHASE_ACTIVE' ||
      phase === 'PLAYER_CAUGHT' ||
      phase === 'PLAYER_RECOVERY' ||
      phase === 'HIDING_REACHED');

  return (
    <group>
      {showGiftSpotMarker && <WorkshopMissionArrow />}
      <MissionSantaRunner runtimeRef={runtimeRef} active={isMissionRunning} />
      <MissionChasingReindeer runtimeRef={runtimeRef} active={isMissionRunning} />
      {showBeacon && hidingTree && <HidingTreeBeacon tree={hidingTree} />}
    </group>
  );
}
