import type { HouseStyle } from '../../types/game';

interface HouseModelProps {
  style: HouseStyle;
}

const EAVE_BULB_OFFSETS = [-1.6, -0.8, 0, 0.8, 1.6] as const;

/**
 * Cute stylized low-poly Christmas cottage with snow-capped roof, chimney,
 * warm glowing windows, and festive eave lights.
 */
export function HouseModel({ style }: HouseModelProps) {
  return (
    <group position={[0, 0, -0.65]}>
      {/* Main cottage body */}
      <mesh position={[0, 1.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.9, 2.3, 3.3]} />
        <meshStandardMaterial color={style.wallColor} roughness={0.82} />
      </mesh>

      {/* Festive roof */}
      <mesh position={[0, 3.05, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[3.25, 1.85, 4]} />
        <meshStandardMaterial color={style.roofColor} roughness={0.75} />
      </mesh>

      {/* Snow layer on roof */}
      <mesh position={[0, 3.32, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[2.65, 1.35, 4]} />
        <meshStandardMaterial color="#f4f8fb" roughness={0.88} />
      </mesh>

      {/* Chimney */}
      <mesh position={[1.15, 3.15, -0.6]} castShadow>
        <boxGeometry args={[0.56, 1.4, 0.56]} />
        <meshStandardMaterial color="#795548" roughness={0.9} />
      </mesh>
      <mesh position={[1.15, 3.9, -0.6]}>
        <boxGeometry args={[0.68, 0.14, 0.68]} />
        <meshStandardMaterial color="#f4f8fb" roughness={0.85} />
      </mesh>

      {/* Front Door */}
      <mesh position={[0, 0.8, 1.67]}>
        <boxGeometry args={[0.88, 1.55, 0.08]} />
        <meshStandardMaterial color={style.doorColor} roughness={0.65} />
      </mesh>
      {/* Door Wreath */}
      <mesh position={[0, 1.15, 1.73]}>
        <torusGeometry args={[0.2, 0.06, 6, 10]} />
        <meshStandardMaterial color="#2e7d32" roughness={0.7} />
      </mesh>

      {/* Warm Glowing Front Windows */}
      <mesh position={[-1.15, 1.25, 1.67]}>
        <boxGeometry args={[0.72, 0.72, 0.08]} />
        <meshStandardMaterial
          color="#ffe082"
          emissive="#ffb300"
          emissiveIntensity={1.2}
        />
      </mesh>
      <mesh position={[1.15, 1.25, 1.67]}>
        <boxGeometry args={[0.72, 0.72, 0.08]} />
        <meshStandardMaterial
          color="#ffe082"
          emissive="#ffb300"
          emissiveIntensity={1.2}
        />
      </mesh>

      {/* Side Windows (variant 1 & 2 add extra glow on sides) */}
      {style.variant !== 0 && (
        <>
          <mesh position={[-1.97, 1.25, 0]}>
            <boxGeometry args={[0.08, 0.68, 0.72]} />
            <meshStandardMaterial
              color="#ffe082"
              emissive="#ffb300"
              emissiveIntensity={1.0}
            />
          </mesh>
          <mesh position={[1.97, 1.25, 0]}>
            <boxGeometry args={[0.08, 0.68, 0.72]} />
            <meshStandardMaterial
              color="#ffe082"
              emissive="#ffb300"
              emissiveIntensity={1.0}
            />
          </mesh>
        </>
      )}

      {/* Eave Christmas String Lights */}
      {EAVE_BULB_OFFSETS.map((lx, idx) => (
        <mesh key={idx} position={[lx, 2.25, 1.7]}>
          <sphereGeometry args={[0.08, 6, 6]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? style.lightAccent : '#ffd54f'}
            emissive={idx % 2 === 0 ? style.lightAccent : '#ffd54f'}
            emissiveIntensity={1.5}
          />
        </mesh>
      ))}
    </group>
  );
}
