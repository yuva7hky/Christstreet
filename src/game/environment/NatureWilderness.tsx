import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGLBAsset, extractInstancedParts } from '../../lib/assetLoader';
import type { PlayerRuntimeState, SampleResidentHouse } from '../../types/game';
import { getGroundSurfaceAt } from '../physics/ground';

interface TreePlacement {
  x: number;
  z: number;
  rotY: number;
  scale: number;
}

interface MeadowBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * 8 open snow meadows across the entire outer village (all strictly off roads & house plots).
 */
const OUTER_MEADOWS: ReadonlyArray<MeadowBox> = [
  { id: 'nw-inner', minX: -175, maxX: -84, minZ: -162, maxZ: -30 },
  { id: 'ne-inner', minX: 84, maxX: 175, minZ: -162, maxZ: -30 },
  { id: 'sw-inner', minX: -175, maxX: -84, minZ: 112, maxZ: 245 },
  { id: 'se-inner', minX: 84, maxX: 175, minZ: 112, maxZ: 245 },
  { id: 'nw-outer', minX: -325, maxX: -185, minZ: -162, maxZ: -30 },
  { id: 'sw-outer', minX: -325, maxX: -185, minZ: 112, maxZ: 245 },
  { id: 'ne-outer', minX: 185, maxX: 300, minZ: -162, maxZ: -30 },
  { id: 'se-outer', minX: 185, maxX: 300, minZ: 112, maxZ: 245 },
];

function deterministicRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function isSpotClearForNature(
  x: number,
  z: number,
  houses: SampleResidentHouse[]
): boolean {
  // Keep away from roads & sidewalks (check center + 4.5m buffer)
  if (getGroundSurfaceAt(x, z).surface !== 'snow') return false;
  if (getGroundSurfaceAt(x + 4.5, z).surface !== 'snow') return false;
  if (getGroundSurfaceAt(x - 4.5, z).surface !== 'snow') return false;
  if (getGroundSurfaceAt(x, z + 4.5).surface !== 'snow') return false;
  if (getGroundSurfaceAt(x, z - 4.5).surface !== 'snow') return false;

  // Outside Central Plaza
  if (x * x + z * z < 24 * 24) return false;

  // Outside South Public District (Workshop, Cafe, Ice Rink, Gift Zone, Wells)
  if (x >= -44 && x <= 44 && z >= 18 && z <= 102) return false;

  // Outside NE Snowball Fight Arena & Toymaker Stall (keeps arena clear for battles)
  if (x >= 80 && x <= 114 && z >= -52 && z <= -22) return false;

  // Outside Mission 03 Monster Cave clearing near East perimeter wall (303, 96)
  if (x >= 286 && x <= 315 && z >= 82 && z <= 110) return false;

  // Outside every house plot compound
  for (let i = 0; i < houses.length; i++) {
    const p = houses[i].plot;
    const dx = x - p.plotX;
    const dz = z - p.plotZ;
    if (dx * dx + dz * dz < 7.8 * 7.8) return false;
  }

  return true;
}

export function generateAllSnowSpaceTrees(
  houses: SampleResidentHouse[],
  targetCount: number,
  seedBase: number,
  minScale: number,
  maxScale: number
): TreePlacement[] {
  const items: TreePlacement[] = [];
  let attempt = 0;
  const maxAttempts = targetCount * 6;

  while (items.length < targetCount && attempt < maxAttempts) {
    attempt++;
    const rx = deterministicRand(seedBase + attempt * 5 + 1);
    const rz = deterministicRand(seedBase + attempt * 5 + 2);
    const rr = deterministicRand(seedBase + attempt * 5 + 3);
    const rs = deterministicRand(seedBase + attempt * 5 + 4);

    const x = -330 + rx * (304 - -330);
    const z = -175 + rz * (258 - -175);

    if (!isSpotClearForNature(x, z, houses)) continue;

    items.push({
      x,
      z,
      rotY: rr * Math.PI * 2,
      scale: minScale + rs * (maxScale - minScale),
    });
  }

  return items;
}

function StaticInstancedNaturePart({
  geometry,
  material,
  matrices,
  count,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
  matrices: Float32Array;
  count: number;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const tmp = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      tmp.fromArray(matrices, i * 16);
      mesh.setMatrixAt(i, tmp);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [matrices, count]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, count]}
      frustumCulled={false}
    />
  );
}

function InstancedNatureProp({
  url,
  baseHeight,
  items,
}: {
  url: string;
  baseHeight: number;
  items: TreePlacement[];
}) {
  const { rawScene } = useGLBAsset(url, baseHeight);

  const batches = useMemo(() => {
    if (!rawScene || items.length === 0) return null;
    const parts = extractInstancedParts(rawScene, baseHeight);
    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();

    return parts.map((part) => {
      const matrices = new Float32Array(items.length * 16);
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        dummy.position.set(it.x, 0, it.z);
        dummy.rotation.set(0, it.rotY, 0);
        dummy.scale.setScalar(it.scale);
        dummy.updateMatrix();
        mat4.multiplyMatrices(dummy.matrix, part.localMatrix);
        mat4.toArray(matrices, i * 16);
      }
      return { part, matrices };
    });
  }, [rawScene, baseHeight, items]);

  if (!batches) return null;

  return (
    <group>
      {batches.map((b, idx) => (
        <StaticInstancedNaturePart
          key={`nature-${url}-${idx}-${items.length}`}
          geometry={b.part.geometry}
          material={b.part.material}
          matrices={b.matrices}
          count={items.length}
        />
      ))}
    </group>
  );
}

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, factor);
}

function ReindeerGLBVisual({
  clipNameRef,
}: {
  clipNameRef: React.MutableRefObject<string>;
}) {
  const { scene, animations } = useGLBAsset('/assets/models/reindeer/reindeer.glb', 1.6, {
    castShadow: false,
  });
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<Record<string, THREE.AnimationAction>>({});
  const currentClipRef = useRef<string | null>(null);

  useEffect(() => {
    if (!scene) return;
    const mixer = new THREE.AnimationMixer(scene);
    const map: Record<string, THREE.AnimationAction> = {};
    for (const clip of animations) {
      map[clip.name.toLowerCase()] = mixer.clipAction(clip);
    }
    mixerRef.current = mixer;
    actionsRef.current = map;
    const init = map.idle ?? (animations[0] ? map[animations[0].name.toLowerCase()] : undefined);
    init?.play();
    currentClipRef.current = init?.getClip().name.toLowerCase() ?? null;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      mixerRef.current = null;
      actionsRef.current = {};
    };
  }, [scene, animations]);

  useFrame((_, delta) => {
    if (!mixerRef.current) return;
    const dt = Math.min(delta, 0.05);
    const desired = clipNameRef.current;
    const targetKey = actionsRef.current[desired] ? desired : 'idle';
    if (targetKey !== currentClipRef.current) {
      const next = actionsRef.current[targetKey];
      const prev = currentClipRef.current ? actionsRef.current[currentClipRef.current] : null;
      if (next) {
        next.reset().play();
        if (prev && prev !== next) prev.crossFadeTo(next, 0.25, true);
        currentClipRef.current = targetKey;
      }
    }
    mixerRef.current.update(dt);
  });

  if (!scene) return null;
  return <primitive object={scene} />;
}

function MeadowWildReindeer({
  meadow,
  index,
  playerStateRef,
  renderRadius,
}: {
  meadow: MeadowBox;
  index: number;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius: number;
}) {
  const [withinRenderRange, setWithinRenderRange] = useState(false);
  const rootRef = useRef<THREE.Group>(null);
  const clipNameRef = useRef<string>('idle');

  const startX =
    meadow.minX + 10 + deterministicRand(index * 17 + 1) * (meadow.maxX - meadow.minX - 20);
  const startZ =
    meadow.minZ + 10 + deterministicRand(index * 17 + 2) * (meadow.maxZ - meadow.minZ - 20);

  const roamRef = useRef({
    x: startX,
    z: startZ,
    rotY: deterministicRand(index * 17 + 3) * Math.PI * 2,
    targetX: startX + 14,
    targetZ: startZ + 12,
    pauseTimer: (index % 3) * 1.1,
    seedStep: index * 11 + 5,
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const r = roamRef.current;
    const p = playerStateRef.current;

    const dSq = (p.x - r.x) ** 2 + (p.z - r.z) ** 2;
    const shouldShow = dSq < renderRadius * renderRadius;
    if (shouldShow !== withinRenderRange) {
      setWithinRenderRange(shouldShow);
    }

    if (!shouldShow) return;

    let clipName = 'idle';

    if (r.pauseTimer > 0) {
      r.pauseTimer -= dt;
      clipName = index % 2 === 0 ? 'graze' : 'idle';
    } else {
      const dx = r.targetX - r.x;
      const dz = r.targetZ - r.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.8) {
        r.pauseTimer = 2.0 + deterministicRand(r.seedStep++) * 3.0;
        r.targetX =
          meadow.minX + 8 + deterministicRand(r.seedStep++) * (meadow.maxX - meadow.minX - 16);
        r.targetZ =
          meadow.minZ + 8 + deterministicRand(r.seedStep++) * (meadow.maxZ - meadow.minZ - 16);
      } else {
        clipName = 'walk';
        const step = Math.min(dist, 2.3 * dt);
        r.x += (dx / dist) * step;
        r.z += (dz / dist) * step;
        r.rotY = lerpAngle(r.rotY, Math.atan2(dx, dz), dt * 5);
      }
    }

    clipNameRef.current = clipName;

    if (rootRef.current) {
      rootRef.current.position.set(r.x, 0.02, r.z);
      rootRef.current.rotation.y = r.rotY;
    }
  });

  return (
    <group ref={rootRef} position={[startX, 0.02, startZ]}>
      {withinRenderRange && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <circleGeometry args={[0.6, 10]} />
            <meshBasicMaterial color="#0b162c" transparent opacity={0.22} depthWrite={false} />
          </mesh>
          <ReindeerGLBVisual clipNameRef={clipNameRef} />
        </>
      )}
    </group>
  );
}

function MammothGLBVisual() {
  const { scene } = useGLBAsset('/assets/models/nature/mammoth.glb', 3.4, {
    castShadow: false,
  });
  if (!scene) return null;
  return <primitive object={scene} />;
}

/**
 * Walking Woolly Mammoth confined strictly inside an outer snow meadow (off roads).
 * Only loads and renders its GLB when the player is actually near the meadow.
 */
function MeadowMammoth({
  meadow,
  seed,
  playerStateRef,
  renderRadius,
}: {
  meadow: MeadowBox;
  seed: number;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius: number;
}) {
  const [withinRenderRange, setWithinRenderRange] = useState(false);
  const rootRef = useRef<THREE.Group>(null);
  const animRef = useRef<THREE.Group>(null);

  const startX =
    meadow.minX + 18 + deterministicRand(seed + 1) * (meadow.maxX - meadow.minX - 36);
  const startZ =
    meadow.minZ + 18 + deterministicRand(seed + 2) * (meadow.maxZ - meadow.minZ - 36);

  const roamRef = useRef({
    x: startX,
    z: startZ,
    rotY: deterministicRand(seed + 3) * Math.PI * 2,
    targetX: startX + 16,
    targetZ: startZ - 14,
    pauseTimer: (seed % 3) * 1.2,
    s: seed + 10,
  });

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const r = roamRef.current;
    const p = playerStateRef.current;

    const dSq = (p.x - r.x) ** 2 + (p.z - r.z) ** 2;
    const shouldShow = dSq < renderRadius * renderRadius;
    if (shouldShow !== withinRenderRange) {
      setWithinRenderRange(shouldShow);
    }

    if (!shouldShow) return;

    let isWalking = false;
    if (r.pauseTimer > 0) {
      r.pauseTimer -= dt;
    } else {
      isWalking = true;
      const dx = r.targetX - r.x;
      const dz = r.targetZ - r.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.2) {
        r.pauseTimer = 2.2 + deterministicRand(r.s++) * 3.0;
        r.targetX =
          meadow.minX + 14 + deterministicRand(r.s++) * (meadow.maxX - meadow.minX - 28);
        r.targetZ =
          meadow.minZ + 14 + deterministicRand(r.s++) * (meadow.maxZ - meadow.minZ - 28);
      } else {
        const step = Math.min(dist, 1.8 * dt);
        r.x += (dx / dist) * step;
        r.z += (dz / dist) * step;
        r.rotY = lerpAngle(r.rotY, Math.atan2(dx, dz), dt * 3.5);
      }
    }

    if (rootRef.current) {
      rootRef.current.position.set(r.x, 0.02, r.z);
      rootRef.current.rotation.y = r.rotY;
    }

    if (animRef.current) {
      const t = state.clock.elapsedTime + seed;
      if (isWalking) {
        animRef.current.position.y = Math.abs(Math.sin(t * 4.2)) * 0.11;
        animRef.current.rotation.z = Math.sin(t * 4.2) * 0.035;
      } else {
        animRef.current.position.y = 0;
        animRef.current.rotation.z = 0;
        animRef.current.scale.y = 1 + Math.sin(t * 1.8) * 0.015;
      }
    }
  });

  return (
    <group ref={rootRef} position={[startX, 0.02, startZ]}>
      {withinRenderRange && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
            <circleGeometry args={[1.45, 12]} />
            <meshBasicMaterial color="#0b162c" transparent opacity={0.26} depthWrite={false} />
          </mesh>
          <group ref={animRef}>
            <MammothGLBVisual />
          </group>
        </>
      )}
    </group>
  );
}

/**
 * Fills ALL open white snow spaces across the entire open world with Nature models
 * plus proximity-culled roaming Reindeer and Woolly Mammoths (off roads & houses).
 */
export function NatureWilderness({
  houses,
  playerStateRef,
  treeScaleFactor = 1,
  renderRadius = 56,
}: {
  houses: SampleResidentHouse[];
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  treeScaleFactor?: number;
  renderRadius?: number;
}) {
  const { pines, apples, baobabs, smallFirs, stumps } = useMemo(() => {
    const scale = (n: number) => Math.max(12, Math.round(n * treeScaleFactor));
    return {
      pines: generateAllSnowSpaceTrees(houses, scale(220), 1000, 0.85, 1.45),
      apples: generateAllSnowSpaceTrees(houses, scale(65), 3000, 0.85, 1.2),
      baobabs: generateAllSnowSpaceTrees(houses, scale(38), 5000, 0.85, 1.15),
      smallFirs: generateAllSnowSpaceTrees(houses, scale(55), 7000, 0.8, 1.25),
      stumps: generateAllSnowSpaceTrees(houses, scale(75), 9000, 0.8, 1.35),
    };
  }, [houses, treeScaleFactor]);

  return (
    <group>
      <InstancedNatureProp
        url="/assets/models/nature/snowy-pine-tree.glb"
        baseHeight={5.6}
        items={pines}
      />
      <InstancedNatureProp
        url="/assets/models/nature/apple-tree.glb"
        baseHeight={4.2}
        items={apples}
      />
      <InstancedNatureProp
        url="/assets/models/nature/baobab-tree.glb"
        baseHeight={5.8}
        items={baobabs}
      />
      <InstancedNatureProp
        url="/assets/models/nature/christmas-tree.glb"
        baseHeight={4.6}
        items={smallFirs}
      />
      <InstancedNatureProp
        url="/assets/models/nature/tree-stump.glb"
        baseHeight={0.65}
        items={stumps}
      />

      {/* Proximity-culled Wild Reindeer + Walking Woolly Mammoths across 8 outer snow meadows */}
      {OUTER_MEADOWS.map((m, idx) => (
        <group key={m.id}>
          <MeadowWildReindeer
            meadow={m}
            index={idx * 2}
            playerStateRef={playerStateRef}
            renderRadius={renderRadius}
          />
          <MeadowWildReindeer
            meadow={m}
            index={idx * 2 + 1}
            playerStateRef={playerStateRef}
            renderRadius={renderRadius}
          />
          <MeadowMammoth
            meadow={m}
            seed={400 + idx * 37}
            playerStateRef={playerStateRef}
            renderRadius={renderRadius + 10}
          />
        </group>
      ))}
    </group>
  );
}
