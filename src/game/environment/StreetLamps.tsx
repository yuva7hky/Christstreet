import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { extractInstancedParts, useGLBAsset } from '../../lib/assetLoader';

interface LampItem {
  x: number;
  z: number;
  rotY: number;
  kind: 'candy' | 'christmas';
}

const STREET_LAMPS: ReadonlyArray<LampItem> = [
  // Plaza corners
  { x: -15, z: -15, rotY: 0.78, kind: 'christmas' },
  { x: 15, z: -15, rotY: -0.78, kind: 'candy' },
  { x: -15, z: 15, rotY: 2.35, kind: 'christmas' },
  { x: 15, z: 15, rotY: -2.35, kind: 'candy' },

  // Christmas Village Ave (North)
  { x: -5.4, z: -26, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: -26, rotY: -Math.PI / 2, kind: 'christmas' },
  { x: -5.4, z: -48, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: -48, rotY: -Math.PI / 2, kind: 'christmas' },
  { x: -5.4, z: -80, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: -80, rotY: -Math.PI / 2, kind: 'christmas' },
  { x: -5.4, z: -112, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: -112, rotY: -Math.PI / 2, kind: 'christmas' },

  // Elf & Mushroom Hollow (West)
  { x: -25, z: -5.4, rotY: 0, kind: 'christmas' },
  { x: -25, z: 5.4, rotY: Math.PI, kind: 'christmas' },
  { x: -50, z: -5.4, rotY: 0, kind: 'christmas' },
  { x: -50, z: 5.4, rotY: Math.PI, kind: 'christmas' },
  { x: -80, z: -5.4, rotY: 0, kind: 'christmas' },
  { x: -80, z: 5.4, rotY: Math.PI, kind: 'christmas' },

  // Gingerbread & Rowhouse Lane (East) - Candy Cane Lamps!
  { x: 25, z: -5.4, rotY: 0, kind: 'candy' },
  { x: 25, z: 5.4, rotY: Math.PI, kind: 'candy' },
  { x: 50, z: -5.4, rotY: 0, kind: 'candy' },
  { x: 50, z: 5.4, rotY: Math.PI, kind: 'candy' },
  { x: 80, z: -5.4, rotY: 0, kind: 'candy' },
  { x: 80, z: 5.4, rotY: Math.PI, kind: 'candy' },
  { x: 115, z: -5.4, rotY: 0, kind: 'candy' },
  { x: 115, z: 5.4, rotY: Math.PI, kind: 'candy' },

  // South Public District & Frost Crescent
  { x: -5.4, z: 26, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: 26, rotY: -Math.PI / 2, kind: 'candy' },
  { x: -5.4, z: 54, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: 54, rotY: -Math.PI / 2, kind: 'candy' },
  { x: -5.4, z: 108, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: 108, rotY: -Math.PI / 2, kind: 'christmas' },
  { x: -5.4, z: 138, rotY: Math.PI / 2, kind: 'christmas' },
  { x: 5.4, z: 138, rotY: -Math.PI / 2, kind: 'christmas' },
];

function StaticInstancedLampPart({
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

function InstancedLampBatch({
  url,
  items,
}: {
  url: string;
  items: LampItem[];
}) {
  const { rawScene } = useGLBAsset(url, 3.4);

  const batches = useMemo(() => {
    if (!rawScene || items.length === 0) return null;
    const parts = extractInstancedParts(rawScene, 3.4);
    const dummy = new THREE.Object3D();
    const mat4 = new THREE.Matrix4();

    return parts.map((part) => {
      const matrices = new Float32Array(items.length * 16);
      for (let i = 0; i < items.length; i++) {
        dummy.position.set(items[i].x, 0, items[i].z);
        dummy.rotation.set(0, items[i].rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mat4.multiplyMatrices(dummy.matrix, part.localMatrix);
        mat4.toArray(matrices, i * 16);
      }
      return { part, matrices };
    });
  }, [rawScene, items]);

  if (!batches) return null;

  return (
    <group>
      {batches.map((b, idx) => (
        <StaticInstancedLampPart
          key={`lamp-${idx}-${items.length}`}
          geometry={b.part.geometry}
          material={b.part.material}
          matrices={b.matrices}
          count={items.length}
        />
      ))}
    </group>
  );
}

/**
 * Instanced real 3D Candy Cane & Christmas Lamp Posts across the open world.
 */
export function StreetLamps() {
  const candyLamps = useMemo(
    () => STREET_LAMPS.filter((l) => l.kind === 'candy'),
    []
  );
  const christmasLamps = useMemo(
    () => STREET_LAMPS.filter((l) => l.kind === 'christmas'),
    []
  );

  return (
    <group>
      <InstancedLampBatch
        url="/assets/models/environment/candy-cane-lamp-post.glb"
        items={candyLamps}
      />
      <InstancedLampBatch
        url="/assets/models/environment/christmas-lamp-post.glb"
        items={christmasLamps}
      />
    </group>
  );
}
