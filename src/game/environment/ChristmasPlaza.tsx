import { Text } from '@react-three/drei';
import type { PlayerRuntimeState } from '../../types/game';
import { ChristmasTree } from './ChristmasTree';
import { GiftBox } from './Decorations';
import { IceSkatingRink } from './IceSkatingRink';
import { ProximityZone } from './ProximityZone';
import { RoadNetwork } from './RoadNetwork';

function LandmarkBuilding({
  position,
  title,
  wallColor,
  roofColor,
  accentColor,
}: {
  position: [number, number, number];
  title: string;
  wallColor: string;
  roofColor: string;
  accentColor: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 1.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.2, 3.6, 7.2]} />
        <meshStandardMaterial color={wallColor} roughness={0.8} />
      </mesh>
      <mesh position={[0, 4.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[7.2, 2.6, 4]} />
        <meshStandardMaterial color={roofColor} roughness={0.75} />
      </mesh>
      <mesh position={[0, 5.2, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[5.5, 1.7, 4]} />
        <meshStandardMaterial color="#f4f8fb" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.15, 3.64]}>
        <boxGeometry args={[1.6, 2.3, 0.12]} />
        <meshStandardMaterial color="#5d4037" />
      </mesh>
      <mesh position={[-2.6, 2.0, 3.64]}>
        <boxGeometry args={[1.5, 1.3, 0.12]} />
        <meshStandardMaterial color="#ffe082" emissive="#ffb300" emissiveIntensity={1.25} />
      </mesh>
      <mesh position={[2.6, 2.0, 3.64]}>
        <boxGeometry args={[1.5, 1.3, 0.12]} />
        <meshStandardMaterial color="#ffe082" emissive="#ffb300" emissiveIntensity={1.25} />
      </mesh>
      <mesh position={[0, 3.25, 3.72]}>
        <boxGeometry args={[5.6, 0.8, 0.16]} />
        <meshStandardMaterial color={accentColor} roughness={0.6} />
      </mesh>
      <Text
        position={[0, 3.25, 3.84]}
        fontSize={0.42}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#1b1b1b"
      >
        {title}
      </Text>
    </group>
  );
}

/**
 * Low, cozy timber-and-snow enclosure (`height = 1.1m` matching perimeter/compound walls)
 * surrounding BOTH Santa's Workshop AND the Reindeer Stable + 4-Reindeer Sleigh Yard
 * (`x in [-38, -9], z in [24, 68]`), with a front archway facing East toward South Ave.
 */
function SantasWalledCompound() {
  const wallColor = '#6d4c41';
  const trimColor = '#c62828';
  const snowCap = '#f4f8fb';

  const wallSegments: ReadonlyArray<{
    pos: [number, number, number];
    size: [number, number, number];
  }> = [
    // West back wall (x = -38, z = 24..68)
    { pos: [-38, 0.55, 46], size: [0.42, 1.1, 44.4] },
    // North wall (x = -38..-9, z = 24)
    { pos: [-23.5, 0.55, 24], size: [29.4, 1.1, 0.42] },
    // South wall (x = -38..-9, z = 68)
    { pos: [-23.5, 0.55, 68], size: [29.4, 1.1, 0.42] },
    // East wall North of gate (x = -9, z = 24..42)
    { pos: [-9, 0.55, 33], size: [0.42, 1.1, 18.2] },
    // East wall South of gate (x = -9, z = 48..68)
    { pos: [-9, 0.55, 58], size: [0.42, 1.1, 20.2] },
  ];

  return (
    <group>
      {/* Stone & Snow Workshop + Sleigh Yard Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-23.5, 0.015, 46]} receiveShadow>
        <planeGeometry args={[29, 44]} />
        <meshStandardMaterial color="#b7c6d6" roughness={0.9} />
      </mesh>

      {wallSegments.map((w, idx) => (
        <group key={idx}>
          <mesh position={w.pos} castShadow receiveShadow>
            <boxGeometry args={w.size} />
            <meshStandardMaterial color={wallColor} roughness={0.85} />
          </mesh>
          <mesh position={[w.pos[0], 1.17, w.pos[2]]}>
            <boxGeometry args={[w.size[0] + 0.1, 0.14, w.size[2] + 0.1]} />
            <meshStandardMaterial color={snowCap} roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Cozy Entry Walkway to South Ave */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-7, 0.02, 45]} receiveShadow>
        <planeGeometry args={[4.5, 5.5]} />
        <meshStandardMaterial color="#8fa3b8" roughness={0.9} />
      </mesh>

      {/* Gate Pillars & Festive Sign Arch (East gate x = -9, z = 42..48) */}
      <mesh position={[-9, 1.15, 41.9]} castShadow>
        <boxGeometry args={[0.72, 2.3, 0.72]} />
        <meshStandardMaterial color={trimColor} roughness={0.65} />
      </mesh>
      <mesh position={[-9, 1.15, 48.1]} castShadow>
        <boxGeometry args={[0.72, 2.3, 0.72]} />
        <meshStandardMaterial color={trimColor} roughness={0.65} />
      </mesh>
      <mesh position={[-9, 2.55, 45]} castShadow>
        <boxGeometry args={[0.65, 0.6, 7.0]} />
        <meshStandardMaterial color="#1b5e20" roughness={0.7} />
      </mesh>
      <Text
        position={[-8.6, 2.55, 45]}
        rotation={[0, Math.PI / 2, 0]}
        fontSize={0.36}
        color="#ffd54f"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.03}
        outlineColor="#0b162c"
      >
        SANTA&apos;S WORKSHOP &amp; STABLES
      </Text>
    </group>
  );
}

/**
 * Open-world terrain, Central Christmas Plaza, instanced GLB RoadNetwork,
 * Unified Santa Workshop & Reindeer Yard, Christmas Cafe, Gift Zone, and Ice Skating Rink.
 */
export function ChristmasPlaza({
  playerStateRef,
  renderRadius = 60,
}: {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius?: number;
}) {
  return (
    <group>
      {/* Open-World Snow Ground Plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-12, -0.02, 42]} receiveShadow>
        <planeGeometry args={[760, 560]} />
        <meshStandardMaterial color="#e8f1f8" roughness={0.95} />
      </mesh>

      {/* Central Christmas Plaza Cobblestone Pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[19.5, 40]} />
        <meshStandardMaterial color="#c8d6e5" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <ringGeometry args={[12.5, 13.7, 40]} />
        <meshStandardMaterial color="#c62828" roughness={0.7} />
      </mesh>

      {/* Instanced 3D Road Network */}
      <RoadNetwork />

      {/* Giant Real 3D Central Christmas Tree (proximity-culled) */}
      <ProximityZone
        centerX={0}
        centerZ={0}
        radius={renderRadius + 24}
        playerStateRef={playerStateRef}
      >
        <ChristmasTree position={[0, 0, 0]} giant />
      </ProximityZone>

      {/* Unified Low-Walled Santa's Workshop & Reindeer Compound */}
      <SantasWalledCompound />
      <LandmarkBuilding
        position={[-28, 0, 32]}
        title="SANTA'S WORKSHOP"
        wallColor="#b71c1c"
        roofColor="#1b5e20"
        accentColor="#2e7d32"
      />

      {/* Christmas Cafe */}
      <LandmarkBuilding
        position={[24, 0, 36]}
        title="CHRISTMAS CAFE"
        wallColor="#f5e6d3"
        roofColor="#c62828"
        accentColor="#6d4c41"
      />

      {/* Gift Collection Zone */}
      <group position={[24, 0, 62]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
          <planeGeometry args={[12, 10]} />
          <meshStandardMaterial color="#d7e4f0" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.9, 0]} castShadow>
          <boxGeometry args={[4.6, 1.8, 3.2]} />
          <meshStandardMaterial color="#2e7d32" roughness={0.75} />
        </mesh>
        <ProximityZone
          centerX={24}
          centerZ={62}
          radius={renderRadius + 18}
          playerStateRef={playerStateRef}
        >
          <GiftBox position={[-1.4, 1.8, 0]} size={0.9} variant="red" />
          <GiftBox position={[0, 1.8, 0.2]} size={1.05} variant="checked" />
          <GiftBox position={[1.4, 1.8, -0.1]} size={0.85} variant="dotted" />
        </ProximityZone>
        <Text
          position={[0, 3.3, 0]}
          fontSize={0.48}
          color="#ffd54f"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.04}
          outlineColor="#0b162c"
        >
          GIFT COLLECTION ZONE
        </Text>
      </group>

      {/* Snowman Park Label */}
      <Text
        position={[24, 3.5, 76]}
        fontSize={0.5}
        color="#b3e5fc"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.04}
        outlineColor="#0b162c"
      >
        SNOWMAN PARK
      </Text>

      {/* Real 3D Ice Skating Rink (proximity-culled) */}
      <ProximityZone
        centerX={0}
        centerZ={86}
        radius={renderRadius + 28}
        playerStateRef={playerStateRef}
      >
        <IceSkatingRink position={[0, 0, 86]} />
      </ProximityZone>
    </group>
  );
}
