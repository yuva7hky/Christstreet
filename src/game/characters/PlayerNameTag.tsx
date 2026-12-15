import { Billboard, Text } from '@react-three/drei';

interface PlayerNameTagProps {
  username: string;
  isLocal?: boolean;
}

/**
 * Floating 3D billboard username tag rendered in WebGL (zero HTML DOM overhead).
 */
export function PlayerNameTag({ username, isLocal = false }: PlayerNameTagProps) {
  return (
    <Billboard position={[0, 2.38, 0]} follow>
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[Math.max(1.35, username.length * 0.13 + 0.5), 0.36]} />
        <meshBasicMaterial
          color={isLocal ? '#142642' : '#0f172a'}
          transparent
          opacity={0.78}
        />
      </mesh>
      <Text
        fontSize={0.18}
        color={isLocal ? '#ffd54f' : '#ffffff'}
        anchorX="center"
        anchorY="middle"
      >
        {`@${username}`}
      </Text>
    </Billboard>
  );
}
