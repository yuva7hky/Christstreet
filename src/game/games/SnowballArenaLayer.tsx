import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, Text } from '@react-three/drei';
import * as THREE from 'three';
import type { SnowballAimState } from '../../features/games/useSnowballFight';
import {
  SNOWBALL_ARENA_CENTER,
  SNOWBALL_GRAVITY,
  TOYMAKER_STALL_SPOT,
  type PracticeSnowTarget,
  type SnowballFlightState,
  type SnowballImpactBurst,
} from '../../features/games/snowballTypes';
import { useGLBAsset } from '../../lib/assetLoader';
import type { PlayerRuntimeState } from '../../types/game';
import { ProximityZone } from '../environment/ProximityZone';

interface SnowballArenaLayerProps {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius: number;
  aimRef: React.MutableRefObject<SnowballAimState>;
  flightsRef: React.MutableRefObject<SnowballFlightState[]>;
  burstsRef: React.MutableRefObject<SnowballImpactBurst[]>;
  targetsRef: React.MutableRefObject<PracticeSnowTarget[]>;
}

const ARC_SAMPLE_COUNT = 33;
const MAX_POOL_BALLS = 16;
const MAX_POOL_BURSTS = 8;
const PARTICLES_PER_BURST = 10;

// Deterministic burst fragment vectors (pre-allocated, zero GC)
const BURST_DIRS: ReadonlyArray<[number, number, number]> = Array.from(
  { length: PARTICLES_PER_BURST },
  (_, k) => {
    const a = (k / PARTICLES_PER_BURST) * Math.PI * 2 + (k % 2) * 0.3;
    const horiz = 2.6 + (k % 3) * 1.4;
    const up = 2.8 + ((k * 7) % 5) * 0.7;
    return [Math.cos(a) * horiz, up, Math.sin(a) * horiz];
  }
);

function ElfToymakerNPC() {
  const { scene, animations } = useGLBAsset('/assets/models/npcs/elf-toymaker-rigged.glb', 1.55);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const wrapperRef = useRef<THREE.Group>(null);

  useEffect(() => {
    if (!scene) return;
    const mixer = new THREE.AnimationMixer(scene);
    const walkClip =
      animations.find((c) => c.name.toLowerCase() === 'walk') ?? animations[0];
    if (walkClip) {
      const action = mixer.clipAction(walkClip);
      action.timeScale = 0.55;
      action.play();
    }
    mixerRef.current = mixer;
    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
    };
  }, [scene, animations]);

  useFrame((state, delta) => {
    mixerRef.current?.update(Math.min(delta, 0.05));
    if (wrapperRef.current) {
      wrapperRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 0.9) * 0.16;
    }
  });

  if (!scene) return null;
  return (
    <group ref={wrapperRef}>
      <primitive object={scene} />
    </group>
  );
}

function ToymakerSnowballBooth() {
  return (
    <group position={[TOYMAKER_STALL_SPOT.x, 0, TOYMAKER_STALL_SPOT.z]}>
      {/* Warm wooden stall counter */}
      <mesh position={[0, 0.52, 0]} castShadow>
        <boxGeometry args={[4.1, 1.04, 1.55]} />
        <meshStandardMaterial color="#78350f" roughness={0.85} />
      </mesh>
      {/* Snowy countertop */}
      <mesh position={[0, 1.06, 0]}>
        <boxGeometry args={[4.3, 0.1, 1.72]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} />
      </mesh>
      {/* Canopy pillars */}
      <mesh position={[-1.85, 1.9, 0.65]}>
        <cylinderGeometry args={[0.09, 0.09, 2.7, 8]} />
        <meshStandardMaterial color="#5d4037" />
      </mesh>
      <mesh position={[1.85, 1.9, 0.65]}>
        <cylinderGeometry args={[0.09, 0.09, 2.7, 8]} />
        <meshStandardMaterial color="#5d4037" />
      </mesh>
      {/* Striped festive canopy roof */}
      <mesh position={[0, 3.15, 0]} rotation={[0.14, 0, 0]}>
        <boxGeometry args={[4.5, 0.18, 2.3]} />
        <meshStandardMaterial color="#dc2626" roughness={0.65} />
      </mesh>
      <mesh position={[0, 3.27, 0]} rotation={[0.14, 0, 0]}>
        <boxGeometry args={[4.56, 0.08, 2.36]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.45} />
      </mesh>

      {/* Stacked crafted snowballs ready for sale on counter */}
      {[
        [-1.1, 1.24, 0.35],
        [-0.82, 1.24, 0.35],
        [-0.96, 1.24, 0.08],
        [-0.96, 1.46, 0.24],
        [0.95, 1.24, 0.25],
        [1.22, 1.24, 0.25],
        [1.08, 1.46, 0.25],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]}>
          <sphereGeometry args={[0.16, 10, 10]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive="#bae6fd"
            emissiveIntensity={0.22}
            roughness={0.35}
          />
        </mesh>
      ))}

      {/* Elf Toymaker NPC standing behind the desk facing South/North arena */}
      <group position={[0, 0, 1.25]} rotation={[0, Math.PI, 0]}>
        <ElfToymakerNPC />
      </group>

      {/* Buy zone ring in front of the stall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, -2.1]}>
        <ringGeometry args={[1.15, 1.48, 24]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.85} side={THREE.DoubleSide} />
      </mesh>

      <Billboard position={[0, 3.85, 0]} follow>
        <Text fontSize={0.34} color="#fde047" outlineWidth={0.05} outlineColor="#451a03">
          Toymaker Snowball Shop (6 C)
        </Text>
      </Billboard>
    </group>
  );
}

function ArenaCoverBunker({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.52, 0]} castShadow>
        <boxGeometry args={[3.0, 1.04, 1.1]} />
        <meshStandardMaterial color="#854d0e" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.08, 0]}>
        <boxGeometry args={[3.15, 0.14, 1.22]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.5} />
      </mesh>
    </group>
  );
}

function PracticeTargetDummy({
  index,
  targetsRef,
}: {
  index: number;
  targetsRef: React.MutableRefObject<PracticeSnowTarget[]>;
}) {
  const { scene } = useGLBAsset('/assets/models/npcs/snowman.glb', 1.65);
  const groupRef = useRef<THREE.Group>(null);
  const t = targetsRef.current[index];

  useFrame((state) => {
    const cur = targetsRef.current[index];
    if (!cur || !groupRef.current) return;
    if (cur.hitFlashTimer > 0) {
      groupRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 35) * 0.24 * cur.hitFlashTimer;
    } else {
      groupRef.current.rotation.z = 0;
    }
  });

  if (!t) return null;
  return (
    <group ref={groupRef} position={[t.x, 0, t.z]} rotation={[0, t.rotY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
        <ringGeometry args={[0.7, 0.95, 20]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.75} side={THREE.DoubleSide} />
      </mesh>
      {scene && <primitive object={scene} />}
      <Billboard position={[0, 2.15, 0]} follow>
        <Text fontSize={0.22} color="#fca5a5" outlineWidth={0.03} outlineColor="#0b162c">
          Target Dummy
        </Text>
      </Billboard>
    </group>
  );
}

/**
 * Renders the Free-Fire style bright curved red/locked parabolic trajectory arc
 * and ground impact reticle when the player holds a snowball ready to aim & throw.
 */
function SnowballTrajectoryArc({
  aimRef,
}: {
  aimRef: React.MutableRefObject<SnowballAimState>;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringGroupRef = useRef<THREE.Group>(null);
  const ringMeshRef = useRef<THREE.Mesh>(null);
  const dotPoolRef = useRef<Array<THREE.Mesh | null>>([]);
  const lineMaterial = useMemo(
    () =>
      new THREE.LineBasicMaterial({
        color: '#ff2e2e',
        transparent: true,
        opacity: 0.92,
      }),
    []
  );
  const lineGeom = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_SAMPLE_COUNT * 3), 3));
    return g;
  }, []);
  const lineObj = useMemo(() => new THREE.Line(lineGeom, lineMaterial), [lineGeom, lineMaterial]);

  useFrame((state) => {
    const aim = aimRef.current;
    if (!groupRef.current) return;
    groupRef.current.visible = aim.active && aim.arcPoints.length >= 2;
    if (!groupRef.current.visible) return;

    const locked = Boolean(aim.lockedTargetLabel);
    lineMaterial.color.set(locked ? '#22c55e' : '#ff2e2e');

    const attr = lineGeom.getAttribute('position') as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const count = Math.min(aim.arcPoints.length, ARC_SAMPLE_COUNT);
    for (let i = 0; i < ARC_SAMPLE_COUNT; i++) {
      const pt = aim.arcPoints[Math.min(i, count - 1)];
      arr[i * 3] = pt[0];
      arr[i * 3 + 1] = pt[1];
      arr[i * 3 + 2] = pt[2];
    }
    attr.needsUpdate = true;
    lineGeom.setDrawRange(0, count);

    // Subtle glowing arc beads along curve for extra crisp depth perception
    for (let i = 0; i < dotPoolRef.current.length; i++) {
      const m = dotPoolRef.current[i];
      if (!m) continue;
      const sampleIdx = Math.floor((i / dotPoolRef.current.length) * (count - 1));
      if (sampleIdx < count && i > 0) {
        const pt = aim.arcPoints[sampleIdx];
        m.visible = true;
        m.position.set(pt[0], pt[1], pt[2]);
        (m.material as THREE.MeshBasicMaterial).color.set(locked ? '#4ade80' : '#ff3b3b');
      } else {
        m.visible = false;
      }
    }

    if (ringGroupRef.current) {
      ringGroupRef.current.position.set(aim.landingX, aim.landingY + 0.04, aim.landingZ);
      const pulse = 1 + Math.sin(state.clock.elapsedTime * 7) * 0.1;
      ringGroupRef.current.scale.set(pulse, 1, pulse);
    }
    if (ringMeshRef.current) {
      (ringMeshRef.current.material as THREE.MeshBasicMaterial).color.set(
        locked ? '#4ade80' : '#ff2e2e'
      );
    }
  });

  return (
    <group ref={groupRef} visible={false}>
      <primitive object={lineObj} />
      {Array.from({ length: 8 }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            dotPoolRef.current[idx] = el;
          }}
        >
          <sphereGeometry args={[0.075, 8, 8]} />
          <meshBasicMaterial color="#ff3b3b" />
        </mesh>
      ))}
      <group ref={ringGroupRef}>
        <mesh ref={ringMeshRef} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.48, 0.72, 24]} />
          <meshBasicMaterial color="#ff2e2e" transparent opacity={0.9} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.16, 0.36, 4]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Pooled active flying snowballs & splash bursts (zero per-frame geometry allocation).
 */
function SnowballProjectilesPool({
  flightsRef,
  burstsRef,
}: {
  flightsRef: React.MutableRefObject<SnowballFlightState[]>;
  burstsRef: React.MutableRefObject<SnowballImpactBurst[]>;
}) {
  const ballRefs = useRef<Array<THREE.Mesh | null>>([]);
  const burstCoreRefs = useRef<Array<THREE.Mesh | null>>([]);
  const shardRefs = useRef<Array<THREE.Mesh | null>>([]);

  useFrame(() => {
    const flights = flightsRef.current;
    for (let i = 0; i < MAX_POOL_BALLS; i++) {
      const m = ballRefs.current[i];
      if (!m) continue;
      if (i < flights.length) {
        const sb = flights[i];
        const t = sb.elapsed;
        const x = sb.startX + sb.vx * t;
        const y = sb.startY + sb.vy * t - 0.5 * SNOWBALL_GRAVITY * t * t;
        const z = sb.startZ + sb.vz * t;
        m.visible = true;
        m.position.set(x, y, z);
      } else {
        m.visible = false;
      }
    }

    const bursts = burstsRef.current;
    for (let i = 0; i < MAX_POOL_BURSTS; i++) {
      const core = burstCoreRefs.current[i];
      if (i < bursts.length) {
        const b = bursts[i];
        const t = b.age;
        const p = Math.min(1, t / 0.55);

        if (core) {
          core.visible = true;
          core.position.set(b.x, b.y, b.z);
          const s = 0.5 + p * (b.isPlayerHit ? 2.2 : 1.3);
          core.scale.setScalar(s);
          const mat = core.material as THREE.MeshBasicMaterial;
          mat.color.set(b.isPlayerHit ? '#bae6fd' : '#e0f2fe');
          mat.opacity = (1 - p) * 0.72;
        }

        // Splash 10 outward snowball shards flying & falling cleanly
        for (let k = 0; k < PARTICLES_PER_BURST; k++) {
          const shard = shardRefs.current[i * PARTICLES_PER_BURST + k];
          if (!shard) continue;
          const [vx, vy, vz] = BURST_DIRS[k];
          const px = b.x + vx * t;
          const py = Math.max(0.05, b.y + vy * t - 0.5 * 14 * t * t);
          const pz = b.z + vz * t;
          shard.visible = true;
          shard.position.set(px, py, pz);
          const scale = (1 - p) * (b.isPlayerHit ? 1.15 : 0.85);
          shard.scale.setScalar(Math.max(0.01, scale));
        }
      } else {
        if (core) core.visible = false;
        for (let k = 0; k < PARTICLES_PER_BURST; k++) {
          const shard = shardRefs.current[i * PARTICLES_PER_BURST + k];
          if (shard) shard.visible = false;
        }
      }
    }
  });

  return (
    <group>
      {Array.from({ length: MAX_POOL_BALLS }).map((_, idx) => (
        <mesh
          key={`sb-${idx}`}
          ref={(el) => {
            ballRefs.current[idx] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.17, 10, 10]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive="#bae6fd"
            emissiveIntensity={0.4}
            roughness={0.3}
          />
        </mesh>
      ))}
      {Array.from({ length: MAX_POOL_BURSTS }).map((_, idx) => (
        <mesh
          key={`burst-core-${idx}`}
          ref={(el) => {
            burstCoreRefs.current[idx] = el;
          }}
          visible={false}
        >
          <sphereGeometry args={[0.38, 10, 10]} />
          <meshBasicMaterial color="#e0f2fe" transparent opacity={0.75} depthWrite={false} />
        </mesh>
      ))}
      {Array.from({ length: MAX_POOL_BURSTS * PARTICLES_PER_BURST }).map((_, idx) => (
        <mesh
          key={`shard-${idx}`}
          ref={(el) => {
            shardRefs.current[idx] = el;
          }}
          visible={false}
        >
          <dodecahedronGeometry args={[0.09, 0]} />
          <meshBasicMaterial color="#f8fafc" />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Root 3D scene layer for Game 02: Toymaker's Snowball Shop & Multiplayer Snowball Fight Arena.
 */
export function SnowballArenaLayer({
  playerStateRef,
  renderRadius,
  aimRef,
  flightsRef,
  burstsRef,
  targetsRef,
}: SnowballArenaLayerProps) {
  return (
    <group>
      <ProximityZone
        centerX={SNOWBALL_ARENA_CENTER.x}
        centerZ={SNOWBALL_ARENA_CENTER.z}
        radius={renderRadius + 32}
        playerStateRef={playerStateRef}
      >
        <ToymakerSnowballBooth />
        <ArenaCoverBunker position={[88.8, 0, -39.1]} />
        <ArenaCoverBunker position={[103.2, 0, -38.1]} />
        <PracticeTargetDummy index={0} targetsRef={targetsRef} />
        <PracticeTargetDummy index={1} targetsRef={targetsRef} />

        {/* Subtle icy fight zone border ring */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[SNOWBALL_ARENA_CENTER.x, 0.03, SNOWBALL_ARENA_CENTER.z]}
        >
          <ringGeometry args={[SNOWBALL_ARENA_CENTER.radius - 0.35, SNOWBALL_ARENA_CENTER.radius, 48]} />
          <meshBasicMaterial color="#38bdf8" transparent opacity={0.35} side={THREE.DoubleSide} />
        </mesh>
      </ProximityZone>

      <SnowballTrajectoryArc aimRef={aimRef} />
      <SnowballProjectilesPool flightsRef={flightsRef} burstsRef={burstsRef} />
    </group>
  );
}
