import { Text } from '@react-three/drei';
import { WORLD_CONFIG } from '../../config/gameConfig';

interface HouseNameboardProps {
  username: string;
  plotId: string;
  accentColor: string;
}

/**
 * Signboard plate + @username text mounted onto the instanced post beside each house gate.
 */
export function HouseNameboard({ username, plotId, accentColor }: HouseNameboardProps) {
  const zPos = WORLD_CONFIG.compoundHalfSize + 0.35;

  return (
    <group position={[-2.1, 0, zPos]}>
      <mesh position={[0, 1.38, 0.04]} castShadow>
        <boxGeometry args={[2.35, 0.72, 0.12]} />
        <meshStandardMaterial color={accentColor} roughness={0.65} />
      </mesh>
      <mesh position={[0, 1.38, 0.08]}>
        <boxGeometry args={[2.16, 0.56, 0.08]} />
        <meshStandardMaterial color="#1a2639" roughness={0.7} />
      </mesh>
      <Text
        position={[0, 1.46, 0.14]}
        fontSize={0.18}
        maxWidth={2.02}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
      >
        {`@${username}`}
      </Text>
      <Text
        position={[0, 1.22, 0.14]}
        fontSize={0.12}
        color="#ffd54f"
        anchorX="center"
        anchorY="middle"
      >
        {plotId}
      </Text>
    </group>
  );
}
