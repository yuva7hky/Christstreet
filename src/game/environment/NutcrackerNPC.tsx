import { useGLBAsset } from '../../lib/assetLoader';

interface NutcrackerNPCProps {
  position: [number, number, number];
  rotationY?: number;
  targetHeight?: number;
}

/**
 * Real 3D GLB Nutcracker Soldier NPC standing guard at festive village zones.
 */
export function NutcrackerNPC({
  position,
  rotationY = 0,
  targetHeight = 2.0,
}: NutcrackerNPCProps) {
  const { scene } = useGLBAsset('/assets/models/npcs/nutcracker.glb', targetHeight);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <circleGeometry args={[0.45, 14]} />
        <meshBasicMaterial color="#0b162c" transparent opacity={0.25} depthWrite={false} />
      </mesh>
      {scene && <primitive object={scene} />}
    </group>
  );
}
