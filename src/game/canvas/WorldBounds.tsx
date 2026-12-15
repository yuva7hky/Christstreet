import { PHASE1_BOUNDS } from '../physics/movement';

/**
 * Timber-and-snow perimeter wall framing the open-world village bounds
 * (matching the brown wall + top snow cap style while preserving the boundary thickness).
 */
export function WorldBounds() {
  const { minX, maxX, minZ, maxZ } = PHASE1_BOUNDS;
  const width = maxX - minX + 6;
  const depth = maxZ - minZ + 6;
  const centerX = (minX + maxX) * 0.5;
  const centerZ = (minZ + maxZ) * 0.5;

  const segments: ReadonlyArray<{
    pos: [number, number, number];
    size: [number, number, number];
  }> = [
    { pos: [centerX, 0.45, minZ - 2], size: [width, 0.9, 1.8] },
    { pos: [centerX, 0.45, maxZ + 2], size: [width, 0.9, 1.8] },
    { pos: [minX - 2, 0.45, centerZ], size: [1.8, 0.9, depth] },
    { pos: [maxX + 2, 0.45, centerZ], size: [1.8, 0.9, depth] },
  ];

  return (
    <group>
      {segments.map((seg, idx) => (
        <group key={idx}>
          <mesh position={seg.pos} castShadow receiveShadow>
            <boxGeometry args={seg.size} />
            <meshStandardMaterial color="#6d4c41" roughness={0.85} />
          </mesh>
          <mesh position={[seg.pos[0], 0.97, seg.pos[2]]} receiveShadow>
            <boxGeometry args={[seg.size[0] + 0.14, 0.16, seg.size[2] + 0.14]} />
            <meshStandardMaterial color="#f4f8fb" roughness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
