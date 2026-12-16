import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { extractInstancedParts, useGLBAsset } from '../../lib/assetLoader';

interface RoadPlacement {
  x: number;
  z: number;
  rotY: number;
}

/**
 * Fills a straight road span cleanly with ~10-unit segments (slight overlap prevents gaps).
 * Note: `road-segment-straight.glb` natively runs along the X-axis (East-West at rotY = 0),
 * so East-West spans use rotY = 0 and North-South spans use rotY = Math.PI / 2.
 */
function addRoadSpan(
  segments: RoadPlacement[],
  fixedCoord: number,
  from: number,
  to: number,
  axis: 'x' | 'z'
): void {
  const min = Math.min(from, to);
  const max = Math.max(from, to);
  const len = max - min;
  if (len <= 1) return;

  const count = Math.max(1, Math.ceil(len / 9.8));
  const step = len / count;

  for (let i = 0; i < count; i++) {
    const pos = min + step * (i + 0.5);
    if (axis === 'x') {
      segments.push({ x: pos, z: fixedCoord, rotY: 0 });
    } else {
      segments.push({ x: fixedCoord, z: pos, rotY: Math.PI / 2 });
    }
  }
}

function buildRoadLayout(): {
  segments: RoadPlacement[];
  intersections: Array<{ x: number; z: number }>;
} {
  const segments: RoadPlacement[] = [];
  const intersections: Array<{ x: number; z: number }> = [];
  const seenInter = new Set<string>();

  const addIntersection = (x: number, z: number) => {
    const key = `${Math.round(x)},${Math.round(z)}`;
    if (!seenInter.has(key)) {
      seenInter.add(key);
      intersections.push({ x, z });
    }
  };

  // === NORTH SPINE (Christmas Village Ave, x = 0, z = -19 .. -170) ===
  const northCrossZ = [-51, -83, -115, -147];
  let prevZ = -19;
  for (const cz of northCrossZ) {
    addIntersection(0, cz);
    addRoadSpan(segments, 0, prevZ, cz + 5, 'z');
    prevZ = cz - 5;
  }
  addRoadSpan(segments, 0, prevZ, -170, 'z');

  for (const cz of northCrossZ) {
    addRoadSpan(segments, cz, -70, -5, 'x');
    addRoadSpan(segments, cz, 5, 70, 'x');
  }

  // === SOUTH SPINE (Public District + Frost Crescent, x = 0, z = 19 .. 260) ===
  const southNodes = [37, 62];
  prevZ = 19;
  for (const sz of southNodes) {
    addIntersection(0, sz);
    addRoadSpan(segments, 0, prevZ, sz - 5, 'z');
    prevZ = sz + 5;
  }
  // Connect cleanly up to the Ice Skating Rink entrance (z = 80) and continue from 94 -> Frost Crescent
  addRoadSpan(segments, 0, prevZ, 80, 'z');
  // East links to Christmas Cafe & Gift Zone (West side stays clear for Santa's walled compound!)
  addRoadSpan(segments, 37, 5, 19, 'x');
  addRoadSpan(segments, 62, 5, 21, 'x');

  const frostCrossZ = [133, 165, 197, 229];
  prevZ = 93;
  for (const cz of frostCrossZ) {
    addIntersection(0, cz);
    addRoadSpan(segments, 0, prevZ, cz - 5, 'z');
    prevZ = cz + 5;
  }
  addRoadSpan(segments, 0, prevZ, 260, 'z');

  for (const cz of frostCrossZ) {
    addRoadSpan(segments, cz, -70, -5, 'x');
    addRoadSpan(segments, cz, 5, 70, 'x');
  }

  // === WEST SPINE (Elf & Mushroom Hollow, z = 0, x = -19 .. -330) ===
  const westCrossX = [-72, -104, -136, -168, -200, -232, -264, -296];
  let prevX = -19;
  for (const cx of westCrossX) {
    addIntersection(cx, 0);
    addIntersection(cx, 32);
    addIntersection(cx, 64);
    addRoadSpan(segments, 0, prevX, cx + 5, 'x');
    prevX = cx - 5;
  }
  addRoadSpan(segments, 0, prevX, -328, 'x');

  for (const cx of westCrossX) {
    addRoadSpan(segments, cx, -16, -5, 'z');
    addRoadSpan(segments, cx, 5, 27, 'z');
    addRoadSpan(segments, cx, 37, 59, 'z');
    addRoadSpan(segments, cx, 69, 78, 'z');
  }
  for (const sz of [32, 64]) {
    let sx = -42;
    for (const cx of westCrossX) {
      addRoadSpan(segments, sz, sx, cx + 5, 'x');
      sx = cx - 5;
    }
    addRoadSpan(segments, sz, sx, -328, 'x');
  }

  // === EAST SPINE (Gingerbread & Rowhouse Lane, z = 0, x = 19 .. 295) ===
  const eastCrossX = [83, 126, 169, 212, 255];
  prevX = 19;
  for (const cx of eastCrossX) {
    addIntersection(cx, 0);
    addIntersection(cx, 32);
    addIntersection(cx, 64);
    addRoadSpan(segments, 0, prevX, cx - 5, 'x');
    prevX = cx + 5;
  }
  addRoadSpan(segments, 0, prevX, 295, 'x');

  for (const cx of eastCrossX) {
    addRoadSpan(segments, cx, -16, -5, 'z');
    addRoadSpan(segments, cx, 5, 27, 'z');
    addRoadSpan(segments, cx, 37, 59, 'z');
    addRoadSpan(segments, cx, 69, 78, 'z');
  }
  for (const sz of [32, 64]) {
    let sx = 42;
    for (const cx of eastCrossX) {
      addRoadSpan(segments, sz, sx, cx - 5, 'x');
      sx = cx + 5;
    }
    addRoadSpan(segments, sz, sx, 295, 'x');
  }

  return { segments, intersections };
}

function StaticInstancedRoadPart({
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
      receiveShadow
    />
  );
}

/**
 * Instanced 3D GLB road segments (`road-segment-straight.glb`) oriented accurately
 * along East-West (rotY = 0) and North-South (rotY = Math.PI/2) streets, with flush
 * raised intersection pads matching the road surface height.
 */
export function RoadNetwork() {
  const { rawScene } = useGLBAsset(
    '/assets/models/environment/road-segment-straight.glb',
    0.35
  );

  const { segments, intersections } = useMemo(() => buildRoadLayout(), []);

  const instancedParts = useMemo(() => {
    if (!rawScene) return null;
    const parts = extractInstancedParts(rawScene, 0.34, {
      exactFootprintX: 10.2,
      exactFootprintZ: 10.0,
    });

    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();

    return parts.map((part) => {
      const matrices = new Float32Array(segments.length * 16);
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        dummy.position.set(s.x, 0.01, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mat4.multiplyMatrices(dummy.matrix, part.localMatrix);
        mat4.toArray(matrices, i * 16);
      }
      return { part, matrices };
    });
  }, [rawScene, segments]);

  const interRef = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const mesh = interRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < intersections.length; i++) {
      dummy.position.set(intersections[i].x, 0.1, intersections[i].z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }, [intersections]);

  return (
    <group>
      {/* Fallback snow-stone strips while GLB decodes */}
      {!instancedParts &&
        segments.map((s, idx) => (
          <mesh
            key={idx}
            position={[s.x, 0.02, s.z]}
            rotation={[-Math.PI / 2, 0, s.rotY]}
            receiveShadow
          >
            <planeGeometry args={[10, 9.6]} />
            <meshStandardMaterial color="#38414d" roughness={0.9} />
          </mesh>
        ))}

      {/* Instanced real 3D road segments */}
      {instancedParts &&
        instancedParts.map((item, idx) => (
          <StaticInstancedRoadPart
            key={`road-part-${idx}-${segments.length}`}
            geometry={item.part.geometry}
            material={item.part.material}
            matrices={item.matrices}
            count={segments.length}
          />
        ))}

      {/* Raised flush asphalt road intersections (top y = 0.21 matching road asphalt) */}
      <instancedMesh
        ref={interRef}
        key={`intersections-${intersections.length}`}
        args={[undefined, undefined, intersections.length]}
        frustumCulled={false}
        receiveShadow
      >
        <boxGeometry args={[10.1, 0.21, 10.1]} />
        <meshStandardMaterial color="#2c333c" roughness={0.92} />
      </instancedMesh>
    </group>
  );
}
