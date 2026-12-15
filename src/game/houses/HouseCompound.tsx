import { WORLD_CONFIG } from '../../config/gameConfig';
import type { SampleResidentHouse } from '../../types/game';
import { HouseModel } from './HouseModel';
import { HouseNameboard } from './HouseNameboard';

interface HouseCompoundProps {
  resident: SampleResidentHouse;
  isOwnHouse?: boolean;
}

const FENCE_POST_X = [-3.9, -2.5, -1.25, 1.25, 2.5, 3.9] as const;
const FENCE_SIDE_Z = [-3.9, -1.95, 0, 1.95, 3.9] as const;

/**
 * Individual residential plot with snow yard, pathway, open front gate,
 * fenced compound, garden shrub, nameboard, and cottage.
 */
export function HouseCompound({ resident, isOwnHouse = false }: HouseCompoundProps) {
  const { plot, username } = resident;
  const cHalf = WORLD_CONFIG.compoundHalfSize; // 3.9

  return (
    <group position={[plot.plotX, 0, plot.plotZ]} rotation={[0, plot.facingYaw, 0]}>
      {/* Yard snow pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[cHalf * 2, cHalf * 2]} />
        <meshStandardMaterial
          color={isOwnHouse ? '#e3f4ff' : '#eef5fb'}
          roughness={0.92}
        />
      </mesh>

      {/* Front stone pathway from door to gate */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 2.55]} receiveShadow>
        <planeGeometry args={[1.4, 2.8]} />
        <meshStandardMaterial color="#b0c2d4" roughness={0.85} />
      </mesh>

      {/* Back Fence Rail */}
      <mesh position={[0, 0.42, -cHalf]} castShadow>
        <boxGeometry args={[cHalf * 2, 0.14, 0.12]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.85} />
      </mesh>
      {/* Left & Right Fence Rails */}
      <mesh position={[-cHalf, 0.42, 0]} castShadow>
        <boxGeometry args={[0.12, 0.14, cHalf * 2]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.85} />
      </mesh>
      <mesh position={[cHalf, 0.42, 0]} castShadow>
        <boxGeometry args={[0.12, 0.14, cHalf * 2]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.85} />
      </mesh>
      {/* Front Fence Left & Right Segments (open center gate [-1.2, +1.2]) */}
      <mesh position={[-2.55, 0.42, cHalf]} castShadow>
        <boxGeometry args={[2.7, 0.14, 0.12]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.85} />
      </mesh>
      <mesh position={[2.55, 0.42, cHalf]} castShadow>
        <boxGeometry args={[2.7, 0.14, 0.12]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.85} />
      </mesh>

      {/* Fence Posts (Front & Back) */}
      {FENCE_POST_X.map((px, i) => (
        <group key={`fb-${i}`}>
          <mesh position={[px, 0.4, cHalf]} castShadow>
            <boxGeometry args={[0.18, 0.8, 0.18]} />
            <meshStandardMaterial color="#f4f8fb" roughness={0.8} />
          </mesh>
          <mesh position={[px, 0.4, -cHalf]} castShadow>
            <boxGeometry args={[0.18, 0.8, 0.18]} />
            <meshStandardMaterial color="#f4f8fb" roughness={0.8} />
          </mesh>
        </group>
      ))}
      {/* Fence Posts (Left & Right) */}
      {FENCE_SIDE_Z.slice(1, -1).map((pz, i) => (
        <group key={`lr-${i}`}>
          <mesh position={[-cHalf, 0.4, pz]} castShadow>
            <boxGeometry args={[0.18, 0.8, 0.18]} />
            <meshStandardMaterial color="#f4f8fb" roughness={0.8} />
          </mesh>
          <mesh position={[cHalf, 0.4, pz]} castShadow>
            <boxGeometry args={[0.18, 0.8, 0.18]} />
            <meshStandardMaterial color="#f4f8fb" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Small Garden Evergreen Bush */}
      <mesh position={[2.45, 0.48, 2.3]} castShadow>
        <coneGeometry args={[0.52, 0.95, 7]} />
        <meshStandardMaterial color="#2e7d32" roughness={0.85} />
      </mesh>
      {isOwnHouse && (
        <mesh position={[2.45, 1.02, 2.3]}>
          <sphereGeometry args={[0.12, 8, 8]} />
          <meshStandardMaterial color="#ffd54f" emissive="#ffb300" emissiveIntensity={1.5} />
        </mesh>
      )}

      <HouseModel style={plot.houseStyle} />
      <HouseNameboard
        username={username}
        plotId={plot.plotId}
        accentColor={plot.houseStyle.trimColor}
      />
    </group>
  );
}
