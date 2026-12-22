import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGLBAsset } from '../../lib/assetLoader';
import type { PlayerRuntimeState } from '../../types/game';
import { getGroundSurfaceAt } from '../physics/ground';

interface WaypointNode {
  x: number;
  z: number;
  neighbors: number[];
}

/**
 * Sidewalk platform (±4.1) & intersection waypoint graph spanning ALL 4 residential
 * neighbourhoods so NPCs walk right outside follower houses on the street sidewalks.
 */
const ROAD_WAYPOINTS: ReadonlyArray<WaypointNode> = [
  // 0..3: Central Plaza Outer Ring
  { x: 0, z: -15.5, neighbors: [1, 3, 4, 5] },
  { x: 15.5, z: 0, neighbors: [0, 2, 16, 17] },
  { x: 0, z: 15.5, neighbors: [1, 3, 24, 25] },
  { x: -15.5, z: 0, neighbors: [0, 2, 10, 11] },

  // 4..9: Christmas Village Ave (North inner x = ±4.1)
  { x: -4.1, z: -26, neighbors: [0, 6, 5] },
  { x: 4.1, z: -26, neighbors: [0, 7, 4] },
  { x: -4.1, z: -51, neighbors: [4, 8, 28, 7] },
  { x: 4.1, z: -51, neighbors: [5, 9, 29, 6] },
  { x: -4.1, z: -83, neighbors: [6, 30, 9, 44] },
  { x: 4.1, z: -83, neighbors: [7, 31, 8, 45] },

  // 10..15: Elf & Mushroom Hollow (West inner z = ±4.1)
  { x: -28, z: -4.1, neighbors: [3, 12, 11] },
  { x: -28, z: 4.1, neighbors: [3, 13, 10] },
  { x: -72, z: -4.1, neighbors: [10, 14, 32, 13] },
  { x: -72, z: 4.1, neighbors: [11, 15, 33, 12] },
  { x: -136, z: -4.1, neighbors: [12, 34, 15, 50] },
  { x: -136, z: 4.1, neighbors: [13, 35, 14, 51] },

  // 16..23: Gingerbread & Rowhouse Lane (East inner z = ±4.1)
  { x: 28, z: -4.1, neighbors: [1, 18, 17] },
  { x: 28, z: 4.1, neighbors: [1, 19, 16] },
  { x: 83, z: -4.1, neighbors: [16, 20, 36, 19] },
  { x: 83, z: 4.1, neighbors: [17, 21, 37, 18] },
  { x: 126, z: -4.1, neighbors: [18, 22, 38, 21] },
  { x: 126, z: 4.1, neighbors: [19, 23, 39, 20] },
  { x: 169, z: -4.1, neighbors: [20, 23, 60] },
  { x: 169, z: 4.1, neighbors: [21, 22, 61] },

  // 24..27: South Ave + Frost Crescent inner (x = ±4.1)
  { x: -4.1, z: 37, neighbors: [2, 26, 25] },
  { x: 4.1, z: 37, neighbors: [2, 27, 24] },
  { x: -4.1, z: 112, neighbors: [24, 40, 27] },
  { x: 4.1, z: 112, neighbors: [25, 41, 26] },

  // 28..31: North Cross-Street Sidewalks (z = -51 & -83)
  { x: -48, z: -46.9, neighbors: [6] },
  { x: 48, z: -55.1, neighbors: [7] },
  { x: -48, z: -78.9, neighbors: [8] },
  { x: 48, z: -87.1, neighbors: [9] },

  // 32..35: West Cross-Street & Side-Street Sidewalks
  { x: -76.1, z: 32, neighbors: [12, 34, 52] },
  { x: -67.9, z: 32, neighbors: [13, 35, 53] },
  { x: -136, z: 27.9, neighbors: [14, 32, 54] },
  { x: -136, z: 36.1, neighbors: [15, 33, 55] },

  // 36..39: East Cross-Street & Side-Street Sidewalks
  { x: 78.9, z: 32, neighbors: [18, 38, 62] },
  { x: 87.1, z: 32, neighbors: [19, 39, 63] },
  { x: 126, z: 27.9, neighbors: [20, 36, 64] },
  { x: 126, z: 36.1, neighbors: [21, 37, 65] },

  // 40..43: Frost Crescent Cross-Street Sidewalks (z = 133)
  { x: -4.1, z: 133, neighbors: [26, 42, 70] },
  { x: 4.1, z: 133, neighbors: [27, 43, 71] },
  { x: -48, z: 137.1, neighbors: [40] },
  { x: 48, z: 128.9, neighbors: [41] },

  // 44..49: Far North Christmas Village Ave (z = -115 & -147)
  { x: -4.1, z: -115, neighbors: [8, 46, 48, 45] },
  { x: 4.1, z: -115, neighbors: [9, 47, 49, 44] },
  { x: -48, z: -110.9, neighbors: [44] },
  { x: 48, z: -119.1, neighbors: [45] },
  { x: -4.1, z: -147, neighbors: [44, 49] },
  { x: 4.1, z: -147, neighbors: [45, 48] },

  // 50..59: Deep West Elf & Mushroom Hollow (x = -200..-296, z = 0..64)
  { x: -200, z: -4.1, neighbors: [14, 56, 51] },
  { x: -200, z: 4.1, neighbors: [15, 57, 50] },
  { x: -76.1, z: 60.0, neighbors: [32, 53] },
  { x: -67.9, z: 68.0, neighbors: [33, 52] },
  { x: -200, z: 27.9, neighbors: [34, 56, 55] },
  { x: -200, z: 36.1, neighbors: [35, 57, 54] },
  { x: -264, z: -4.1, neighbors: [50, 58, 57] },
  { x: -264, z: 4.1, neighbors: [51, 59, 56] },
  { x: -296, z: 27.9, neighbors: [56, 54, 59] },
  { x: -264, z: 60.0, neighbors: [57, 58, 55] },

  // 60..69: Deep East Gingerbread & Rowhouse Lane (x = 212..290, z = 0..64)
  { x: 212, z: -4.1, neighbors: [22, 66, 61] },
  { x: 212, z: 4.1, neighbors: [23, 67, 60] },
  { x: 78.9, z: 60.0, neighbors: [36, 63] },
  { x: 87.1, z: 68.0, neighbors: [37, 62] },
  { x: 169, z: 27.9, neighbors: [38, 66, 65] },
  { x: 169, z: 36.1, neighbors: [39, 67, 64] },
  { x: 255, z: -4.1, neighbors: [60, 68, 67] },
  { x: 255, z: 4.1, neighbors: [61, 69, 66] },
  { x: 255, z: 27.9, neighbors: [66, 64, 69] },
  { x: 212, z: 60.0, neighbors: [67, 68, 65] },

  // 70..77: Deep South Frost Crescent (z = 165, 197, 229)
  { x: -4.1, z: 165, neighbors: [40, 72, 74, 71] },
  { x: 4.1, z: 165, neighbors: [41, 73, 75, 70] },
  { x: -48, z: 169.1, neighbors: [70] },
  { x: 48, z: 160.9, neighbors: [71] },
  { x: -4.1, z: 197, neighbors: [70, 76, 75] },
  { x: 4.1, z: 197, neighbors: [71, 77, 74] },
  { x: -48, z: 201.1, neighbors: [74] },
  { x: 48, z: 224.9, neighbors: [75] },
];

interface NpcDefinition {
  id: string;
  url: string;
  height: number;
  rigged: boolean;
  startNode: number;
  speed: number;
}

const VILLAGE_NPCS: ReadonlyArray<NpcDefinition> = [
  // Central Plaza & South Public District
  { id: 'blacksmith-1', url: '/assets/models/npcs/cozy-villager-blacksmith.glb', height: 1.65, rigged: false, startNode: 0, speed: 1.8 },
  { id: 'grandma-1', url: '/assets/models/npcs/cozy-villager-grandma.glb', height: 1.55, rigged: false, startNode: 2, speed: 1.35 },
  { id: 'painter-1', url: '/assets/models/npcs/cozy-villager-painter.glb', height: 1.65, rigged: false, startNode: 24, speed: 1.7 },
  { id: 'doctor-2', url: '/assets/models/npcs/cozy-villager-doctor.glb', height: 1.62, rigged: false, startNode: 25, speed: 1.6 },
  { id: 'elf-1', url: '/assets/models/npcs/elf-toymaker-rigged.glb', height: 1.45, rigged: true, startNode: 3, speed: 1.95 },
  { id: 'elf-2', url: '/assets/models/npcs/elf-toymaker-rigged.glb', height: 1.45, rigged: true, startNode: 1, speed: 1.85 },

  // Christmas Village Ave (North Houses — All Blocks)
  { id: 'doctor-1', url: '/assets/models/npcs/cozy-villager-doctor.glb', height: 1.62, rigged: false, startNode: 4, speed: 1.65 },
  { id: 'grandpa-1', url: '/assets/models/npcs/cozy-villager-grandpa.glb', height: 1.6, rigged: false, startNode: 5, speed: 1.35 },
  { id: 'farmer-1', url: '/assets/models/npcs/cozy-villager-farmer.glb', height: 1.65, rigged: false, startNode: 6, speed: 1.75 },
  { id: 'painter-2', url: '/assets/models/npcs/cozy-villager-painter.glb', height: 1.65, rigged: false, startNode: 28, speed: 1.65 },
  { id: 'officer-n', url: '/assets/models/npcs/cozy-villager-police-officer.glb', height: 1.68, rigged: false, startNode: 8, speed: 1.85 },
  { id: 'vendor-n', url: '/assets/models/npcs/cozy-villager-market-vendor.glb', height: 1.62, rigged: false, startNode: 31, speed: 1.75 },
  { id: 'blacksmith-n2', url: '/assets/models/npcs/cozy-villager-blacksmith.glb', height: 1.65, rigged: false, startNode: 44, speed: 1.7 },
  { id: 'grandma-n2', url: '/assets/models/npcs/cozy-villager-grandma.glb', height: 1.55, rigged: false, startNode: 46, speed: 1.35 },
  { id: 'elf-n2', url: '/assets/models/npcs/elf-toymaker-rigged.glb', height: 1.45, rigged: true, startNode: 47, speed: 1.85 },
  { id: 'fisherman-n2', url: '/assets/models/npcs/cozy-villager-fisherman.glb', height: 1.65, rigged: false, startNode: 48, speed: 1.6 },

  // Elf & Mushroom Hollow (West Houses — All Blocks out to -296)
  { id: 'fisherman-1', url: '/assets/models/npcs/cozy-villager-fisherman.glb', height: 1.65, rigged: false, startNode: 10, speed: 1.6 },
  { id: 'farmer-2', url: '/assets/models/npcs/cozy-villager-farmer.glb', height: 1.65, rigged: false, startNode: 12, speed: 1.7 },
  { id: 'grandma-2', url: '/assets/models/npcs/cozy-villager-grandma.glb', height: 1.55, rigged: false, startNode: 33, speed: 1.4 },
  { id: 'blacksmith-w', url: '/assets/models/npcs/cozy-villager-blacksmith.glb', height: 1.65, rigged: false, startNode: 14, speed: 1.75 },
  { id: 'doctor-w', url: '/assets/models/npcs/cozy-villager-doctor.glb', height: 1.62, rigged: false, startNode: 35, speed: 1.6 },
  { id: 'troll-1', url: '/assets/models/npcs/troll-rigged.glb', height: 2.25, rigged: true, startNode: 13, speed: 1.6 },
  { id: 'painter-w2', url: '/assets/models/npcs/cozy-villager-painter.glb', height: 1.65, rigged: false, startNode: 50, speed: 1.7 },
  { id: 'vendor-w2', url: '/assets/models/npcs/cozy-villager-market-vendor.glb', height: 1.62, rigged: false, startNode: 53, speed: 1.75 },
  { id: 'officer-w2', url: '/assets/models/npcs/cozy-villager-police-officer.glb', height: 1.68, rigged: false, startNode: 55, speed: 1.85 },
  { id: 'grandpa-w2', url: '/assets/models/npcs/cozy-villager-grandpa.glb', height: 1.6, rigged: false, startNode: 56, speed: 1.35 },
  { id: 'elf-w2', url: '/assets/models/npcs/elf-toymaker-rigged.glb', height: 1.45, rigged: true, startNode: 58, speed: 1.9 },
  { id: 'farmer-w2', url: '/assets/models/npcs/cozy-villager-farmer.glb', height: 1.65, rigged: false, startNode: 59, speed: 1.65 },

  // Gingerbread & Rowhouse Lane (East Houses — All Blocks out to +255)
  { id: 'vendor-1', url: '/assets/models/npcs/cozy-villager-market-vendor.glb', height: 1.62, rigged: false, startNode: 16, speed: 1.85 },
  { id: 'officer-2', url: '/assets/models/npcs/cozy-villager-police-officer.glb', height: 1.68, rigged: false, startNode: 17, speed: 1.85 },
  { id: 'vendor-2', url: '/assets/models/npcs/cozy-villager-market-vendor.glb', height: 1.62, rigged: false, startNode: 18, speed: 1.75 },
  { id: 'grandpa-e', url: '/assets/models/npcs/cozy-villager-grandpa.glb', height: 1.6, rigged: false, startNode: 20, speed: 1.4 },
  { id: 'painter-e', url: '/assets/models/npcs/cozy-villager-painter.glb', height: 1.65, rigged: false, startNode: 36, speed: 1.7 },
  { id: 'farmer-e', url: '/assets/models/npcs/cozy-villager-farmer.glb', height: 1.65, rigged: false, startNode: 22, speed: 1.7 },
  { id: 'blacksmith-e2', url: '/assets/models/npcs/cozy-villager-blacksmith.glb', height: 1.65, rigged: false, startNode: 60, speed: 1.75 },
  { id: 'doctor-e2', url: '/assets/models/npcs/cozy-villager-doctor.glb', height: 1.62, rigged: false, startNode: 63, speed: 1.65 },
  { id: 'grandma-e2', url: '/assets/models/npcs/cozy-villager-grandma.glb', height: 1.55, rigged: false, startNode: 64, speed: 1.4 },
  { id: 'fisherman-e2', url: '/assets/models/npcs/cozy-villager-fisherman.glb', height: 1.65, rigged: false, startNode: 66, speed: 1.6 },
  { id: 'elf-e2', url: '/assets/models/npcs/elf-toymaker-rigged.glb', height: 1.45, rigged: true, startNode: 68, speed: 1.9 },
  { id: 'officer-e2', url: '/assets/models/npcs/cozy-villager-police-officer.glb', height: 1.68, rigged: false, startNode: 69, speed: 1.85 },

  // Frost & Igloo Crescent (South Houses — All Blocks down to +229)
  { id: 'officer-1', url: '/assets/models/npcs/cozy-villager-police-officer.glb', height: 1.68, rigged: false, startNode: 26, speed: 1.9 },
  { id: 'blacksmith-2', url: '/assets/models/npcs/cozy-villager-blacksmith.glb', height: 1.65, rigged: false, startNode: 27, speed: 1.75 },
  { id: 'fisherman-2', url: '/assets/models/npcs/cozy-villager-fisherman.glb', height: 1.65, rigged: false, startNode: 40, speed: 1.6 },
  { id: 'grandma-s', url: '/assets/models/npcs/cozy-villager-grandma.glb', height: 1.55, rigged: false, startNode: 41, speed: 1.4 },
  { id: 'vendor-s', url: '/assets/models/npcs/cozy-villager-market-vendor.glb', height: 1.62, rigged: false, startNode: 42, speed: 1.75 },
  { id: 'doctor-s', url: '/assets/models/npcs/cozy-villager-doctor.glb', height: 1.62, rigged: false, startNode: 43, speed: 1.65 },
  { id: 'painter-s2', url: '/assets/models/npcs/cozy-villager-painter.glb', height: 1.65, rigged: false, startNode: 70, speed: 1.7 },
  { id: 'farmer-s2', url: '/assets/models/npcs/cozy-villager-farmer.glb', height: 1.65, rigged: false, startNode: 72, speed: 1.7 },
  { id: 'grandpa-s2', url: '/assets/models/npcs/cozy-villager-grandpa.glb', height: 1.6, rigged: false, startNode: 74, speed: 1.4 },
  { id: 'elf-s2', url: '/assets/models/npcs/elf-toymaker-rigged.glb', height: 1.45, rigged: true, startNode: 76, speed: 1.85 },
  { id: 'blacksmith-s2', url: '/assets/models/npcs/cozy-villager-blacksmith.glb', height: 1.65, rigged: false, startNode: 77, speed: 1.75 },
];

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, factor);
}

function RoamingNpcVisual({
  npc,
  index,
  isWalkingRef,
}: {
  npc: NpcDefinition;
  index: number;
  isWalkingRef: React.MutableRefObject<boolean>;
}) {
  const { scene, animations } = useGLBAsset(npc.url, npc.height, { castShadow: false });
  const animGroupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const walkActionRef = useRef<THREE.AnimationAction | null>(null);

  useEffect(() => {
    if (!scene || !npc.rigged) return;
    const mixer = new THREE.AnimationMixer(scene);
    const walkClip =
      animations.find((c) => c.name.toLowerCase() === 'walk') ?? animations[0];
    if (walkClip) {
      const action = mixer.clipAction(walkClip);
      action.play();
      walkActionRef.current = action;
    }
    mixerRef.current = mixer;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      walkActionRef.current = null;
    };
  }, [scene, animations, npc.rigged]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const animG = animGroupRef.current;
    const isWalking = isWalkingRef.current;

    if (npc.rigged && mixerRef.current) {
      if (walkActionRef.current) {
        walkActionRef.current.paused = !isWalking;
      }
      if (isWalking) {
        mixerRef.current.update(dt * (npc.speed / 1.7));
      } else if (animG) {
        animG.scale.y = 1 + Math.sin(state.clock.elapsedTime * 2.2 + index) * 0.015;
      }
    } else if (animG) {
      const t = state.clock.elapsedTime + index * 1.7;
      if (isWalking) {
        animG.position.y = Math.abs(Math.sin(t * 7.5)) * 0.08;
        animG.rotation.z = Math.sin(t * 7.5) * 0.04;
      } else {
        animG.position.y = 0;
        animG.rotation.z = 0;
        animG.scale.y = 1 + Math.sin(t * 2.0) * 0.015;
      }
    }
  });

  return (
    <group ref={animGroupRef}>
      {scene && <primitive object={scene} />}
    </group>
  );
}

function RoamingNpcAgent({
  npc,
  index,
  playerStateRef,
  renderRadius,
}: {
  npc: NpcDefinition;
  index: number;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius: number;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const isWalkingRef = useRef(false);
  const [inRange, setInRange] = useState(false);

  const initialNode = ROAD_WAYPOINTS[npc.startNode];
  const agentRef = useRef({
    x: initialNode.x,
    y: getGroundSurfaceAt(initialNode.x, initialNode.z).groundY,
    z: initialNode.z,
    rotY: 0,
    prevNode: npc.startNode,
    targetNode: initialNode.neighbors[0],
    idleTimer: (index % 4) * 0.85,
  });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const agent = agentRef.current;
    const p = playerStateRef.current;
    const distSq = (agent.x - p.x) ** 2 + (agent.z - p.z) ** 2;
    const shouldRender = distSq <= renderRadius * renderRadius;

    if (shouldRender !== inRange) {
      setInRange(shouldRender);
    }

    let isWalking = false;

    if (agent.idleTimer > 0) {
      agent.idleTimer -= dt;
    } else {
      isWalking = true;
      const targetWp = ROAD_WAYPOINTS[agent.targetNode];
      const dx = targetWp.x - agent.x;
      const dz = targetWp.z - agent.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.45) {
        agent.idleTimer = 1.6 + ((index * 1.37 + state.clock.elapsedTime) % 3.2);
        const candidates = targetWp.neighbors.filter((n) => n !== agent.prevNode);
        const pool = candidates.length > 0 ? candidates : targetWp.neighbors;
        const pickIdx = Math.floor(
          (state.clock.elapsedTime * 7 + index * 3) % pool.length
        );
        agent.prevNode = agent.targetNode;
        agent.targetNode = pool[pickIdx];
      } else {
        const step = Math.min(dist, npc.speed * dt);
        agent.x += (dx / dist) * step;
        agent.z += (dz / dist) * step;
        if (shouldRender) {
          const targetYaw = Math.atan2(dx, dz);
          agent.rotY = lerpAngle(agent.rotY, targetYaw, dt * 6);
        }
      }
    }

    isWalkingRef.current = isWalking;

    if (!shouldRender) return;

    const groundY = getGroundSurfaceAt(agent.x, agent.z).groundY;
    agent.y += (groundY - agent.y) * Math.min(1, dt * 16);

    if (rootRef.current) {
      rootRef.current.position.set(agent.x, agent.y, agent.z);
      rootRef.current.rotation.y = agent.rotY;
    }
  });

  const initialPos = useMemo(
    () => [agentRef.current.x, agentRef.current.y, agentRef.current.z] as [number, number, number],
    []
  );

  return (
    <group ref={rootRef} position={initialPos}>
      {inRange && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <circleGeometry args={[0.4, 10]} />
            <meshBasicMaterial color="#0b162c" transparent opacity={0.25} depthWrite={false} />
          </mesh>
          <RoamingNpcVisual npc={npc} index={index} isWalkingRef={isWalkingRef} />
        </>
      )}
    </group>
  );
}

/**
 * Proximity-culled GTA-style roaming NPCs walking along house street sidewalks & Plaza.
 */
export function RoamingNPCs({
  playerStateRef,
  renderRadius = 56,
}: {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius?: number;
}) {
  return (
    <group>
      {VILLAGE_NPCS.map((npc, idx) => (
        <RoamingNpcAgent
          key={npc.id}
          npc={npc}
          index={idx}
          playerStateRef={playerStateRef}
          renderRadius={renderRadius}
        />
      ))}
    </group>
  );
}
