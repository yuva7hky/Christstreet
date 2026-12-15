import { Text } from '@react-three/drei';
import { useGLBAsset } from '../../lib/assetLoader';

interface IceSkatingRinkProps {
  position?: [number, number, number];
}

/**
 * Real 3D GLB Ice Skating Rink (`ice-skating-rink.glb`) replacing the old mini-game arena.
 * Players can enter and glide across the ice surface.
 */
export function IceSkatingRink({ position = [0, 0, 86] }: IceSkatingRinkProps) {
  const { scene } = useGLBAsset(
    '/assets/models/environment/ice-skating-rink.glb',
    3.37,
    {
      exactFootprintX: 24,
      exactFootprintZ: 12,
      castShadow: true,
      receiveShadow: true,
    }
  );

  return (
    <group position={position}>
      {scene ? (
        <primitive object={scene} />
      ) : (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
          <planeGeometry args={[22, 11]} />
          <meshStandardMaterial color="#bfe3ff" roughness={0.2} />
        </mesh>
      )}
      <Text
        position={[0, 3.85, -5.8]}
        fontSize={0.58}
        color="#b3e5fc"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.04}
        outlineColor="#0b162c"
      >
        ICE SKATING RINK
      </Text>
    </group>
  );
}
