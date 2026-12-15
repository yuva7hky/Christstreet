import { useGLBAsset } from '../../lib/assetLoader';

interface SnowmanProps {
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
  scarfColor?: string;
}

/**
 * Real 3D GLB Snowman prop replacing the old primitive sphere snowman.
 */
export function Snowman({
  position,
  rotationY = 0,
  scale = 1,
}: SnowmanProps) {
  const { scene } = useGLBAsset('/assets/models/npcs/snowman.glb', 1.9 * scale);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.6 * scale, 14]} />
        <meshBasicMaterial color="#0b162c" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {scene ? (
        <primitive object={scene} />
      ) : (
        <mesh position={[0, 0.9 * scale, 0]}>
          <sphereGeometry args={[0.55 * scale, 8, 8]} />
          <meshStandardMaterial color="#f5f9fc" roughness={0.85} />
        </mesh>
      )}
    </group>
  );
}
