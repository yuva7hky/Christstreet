import type { MutableRefObject } from 'react';
import { useGLBAsset } from '../../lib/assetLoader';
import type { PlayerRuntimeState } from '../../types/game';
import { ChristmasTree } from './ChristmasTree';
import { NutcrackerNPC } from './NutcrackerNPC';
import { ProximityZone } from './ProximityZone';
import { Reindeer } from './Reindeer';
import { SantaClaus } from './SantaClaus';
import { Snowman } from './Snowman';

type GiftVariant = 'checked' | 'dotted' | 'red';

const GIFT_URL: Record<GiftVariant, string> = {
  checked: '/assets/models/npcs/gift-checked.glb',
  dotted: '/assets/models/npcs/gift-dotted.glb',
  red: '/assets/models/npcs/gift-red.glb',
};

interface GiftBoxProps {
  position: [number, number, number];
  size?: number;
  variant?: GiftVariant;
  rotY?: number;
}

export function GiftBox({
  position,
  size = 0.85,
  variant = 'checked',
  rotY = 0,
}: GiftBoxProps) {
  const { scene } = useGLBAsset(GIFT_URL[variant], size);
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      {scene && <primitive object={scene} />}
    </group>
  );
}

function StaticGLBProp({
  url,
  targetHeight,
  position,
  rotationY = 0,
}: {
  url: string;
  targetHeight: number;
  position: [number, number, number];
  rotationY?: number;
}) {
  const { scene } = useGLBAsset(url, targetHeight);
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {scene && <primitive object={scene} />}
    </group>
  );
}

/**
 * Festive red-and-gold harness reins connecting Santa's sleigh to the 4 harnessed reindeer.
 */
function SleighReins() {
  const leftLeadPos: [number, number, number] = [-17.4, 0.72, 60.7];
  const rightLeadPos: [number, number, number] = [-17.4, 0.72, 62.3];
  return (
    <group>
      {/* Left rein line from sleigh (-20.4, 0.72, 61.1) through back & front left reindeer */}
      <mesh position={[-17.4, 0.72, 60.7]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 6.4, 6]} />
        <meshStandardMaterial color="#b71c1c" roughness={0.6} />
      </mesh>
      {/* Right rein line through back & front right reindeer */}
      <mesh position={[-17.4, 0.72, 62.3]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.035, 0.035, 6.4, 6]} />
        <meshStandardMaterial color="#b71c1c" roughness={0.6} />
      </mesh>
      {/* Cross yoke bar between rear pair and front pair */}
      <mesh position={leftLeadPos} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.2, 6]} />
        <meshStandardMaterial color="#ffd54f" />
      </mesh>
      <mesh position={rightLeadPos} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.2, 6]} />
        <meshStandardMaterial color="#ffd54f" />
      </mesh>
      <mesh position={[-18.0, 0.72, 61.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 1.7, 6]} />
        <meshStandardMaterial color="#6d4c41" />
      </mesh>
      <mesh position={[-14.8, 0.72, 61.5]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 1.7, 6]} />
        <meshStandardMaterial color="#6d4c41" />
      </mesh>
    </group>
  );
}

export function ParkBench({
  position,
  rotY = 0,
}: {
  position: [number, number, number];
  rotY?: number;
}) {
  return (
    <group position={position} rotation={[0, rotY, 0]}>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[2.2, 0.14, 0.7]} />
        <meshStandardMaterial color="#8d6e63" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.82, -0.28]} castShadow>
        <boxGeometry args={[2.2, 0.52, 0.12]} />
        <meshStandardMaterial color="#6d4c41" roughness={0.85} />
      </mesh>
      <mesh position={[-0.85, 0.21, 0]}>
        <boxGeometry args={[0.16, 0.42, 0.6]} />
        <meshStandardMaterial color="#37474f" />
      </mesh>
      <mesh position={[0.85, 0.21, 0]}>
        <boxGeometry args={[0.16, 0.42, 0.6]} />
        <meshStandardMaterial color="#37474f" />
      </mesh>
    </group>
  );
}

export function CandyCaneProp({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.11, 0.11, 1.7, 8]} />
        <meshStandardMaterial color="#d32f2f" roughness={0.4} />
      </mesh>
      <mesh position={[0.2, 1.7, 0]} rotation={[0, 0, Math.PI * 0.15]}>
        <torusGeometry args={[0.22, 0.1, 6, 10, Math.PI]} />
        <meshStandardMaterial color="#ffffff" roughness={0.4} />
      </mesh>
    </group>
  );
}

const VILLAGE_TREES: ReadonlyArray<{ pos: [number, number, number]; scale: number }> = [
  { pos: [-17, 0, -17], scale: 1.05 },
  { pos: [17, 0, -17], scale: 1.15 },
  { pos: [-17, 0, 17], scale: 1.0 },
  { pos: [17, 0, 17], scale: 1.1 },
  { pos: [36, 0, 24], scale: 1.1 },
  { pos: [36, 0, 72], scale: 1.15 },
  { pos: [-22, 0, 86], scale: 1.2 },
  { pos: [22, 0, 86], scale: 1.2 },
  { pos: [-8, 0, -38], scale: 1.1 },
  { pos: [8, 0, -38], scale: 1.15 },
];

/**
 * Festive village props:
 * - Unified walled Santa's Workshop & Reindeer Yard (`x in [-38, -9], z in [24, 68]`):
 *   - Workshop Santa, sorting chute, conveyor belt, gifts
 *   - Reindeer stable, trough, sleigh with 4 connected reindeer, and Santa Claus
 * - Village Wells placed cleanly off roads at open snow corners
 * - Plaza gifts, snowmen, nutcrackers, benches, candy canes, and pine trees
 */
export function Decorations({
  playerStateRef,
  renderRadius = 60,
  hideHeistActors = false,
  hideStolenSleigh = false,
}: {
  playerStateRef: MutableRefObject<PlayerRuntimeState>;
  renderRadius?: number;
  hideHeistActors?: boolean;
  hideStolenSleigh?: boolean;
}) {
  return (
    <group>
      {/* 4 Benches around Central Plaza tree (lightweight procedural props) */}
      <ParkBench position={[0, 0, -7.5]} rotY={0} />
      <ParkBench position={[0, 0, 7.5]} rotY={Math.PI} />
      <ParkBench position={[-7.5, 0, 0]} rotY={Math.PI / 2} />
      <ParkBench position={[7.5, 0, 0]} rotY={-Math.PI / 2} />

      {/* Candy Cane accents near Gingerbread Lane & Plaza */}
      <CandyCaneProp position={[21, 0, -3.5]} scale={1.1} />
      <CandyCaneProp position={[21, 0, 3.5]} scale={1.1} />
      <CandyCaneProp position={[33, 0, -3.5]} scale={1.1} />
      <CandyCaneProp position={[33, 0, 3.5]} scale={1.1} />

      {/* Central Plaza GLB Props (proximity-culled) */}
      <ProximityZone
        centerX={0}
        centerZ={0}
        radius={renderRadius + 24}
        playerStateRef={playerStateRef}
      >
        <GiftBox position={[3.2, 0, 2.2]} size={0.95} variant="checked" rotY={0.3} />
        <GiftBox position={[-3.1, 0, 2.4]} size={0.85} variant="dotted" rotY={-0.4} />
        <GiftBox position={[2.8, 0, -2.5]} size={0.8} variant="red" rotY={0.8} />
        <StaticGLBProp
          url="/assets/models/npcs/sack-of-presents.glb"
          targetHeight={1.25}
          position={[-3.2, 0, -2.1]}
          rotationY={0.4}
        />
        <Snowman position={[-6.5, 0, 6.5]} rotationY={0.7} />
        <NutcrackerNPC position={[4.5, 0, 12.2]} rotationY={-0.3} />
        <NutcrackerNPC position={[-4.5, 0, 12.2]} rotationY={0.3} />
        {VILLAGE_TREES.slice(0, 4).map((tree, idx) => (
          <ChristmasTree key={idx} position={tree.pos} scale={tree.scale} />
        ))}
      </ProximityZone>

      {/* Santa's Workshop & Reindeer Compound GLB Props (proximity-culled) */}
      <ProximityZone
        centerX={-22}
        centerZ={48}
        radius={renderRadius + 26}
        playerStateRef={playerStateRef}
      >
        {!hideHeistActors && (
          <SantaClaus
            variant="workshop"
            label="Workshop Santa"
            position={[-20.5, 0, 40.5]}
            rotationY={0.8}
          />
        )}
        <StaticGLBProp
          url="/assets/models/npcs/present-sorting-chute.glb"
          targetHeight={2.0}
          position={[-17.5, 0, 30.5]}
          rotationY={0.2}
        />
        <StaticGLBProp
          url="/assets/models/npcs/toy-conveyor-belt.glb"
          targetHeight={1.9}
          position={[-17.5, 0, 34.0]}
          rotationY={Math.PI / 2}
        />
        <GiftBox position={[-24.0, 0, 41.5]} size={1.1} variant="checked" rotY={0.2} />
        {!hideHeistActors && (
          <GiftBox position={[-25.5, 0, 42.0]} size={0.95} variant="red" rotY={0.7} />
        )}
        <GiftBox position={[-24.8, 0, 40.4]} size={0.85} variant="dotted" rotY={-0.5} />
        <StaticGLBProp
          url="/assets/models/npcs/sack-of-presents.glb"
          targetHeight={1.45}
          position={[-27.0, 0, 41.2]}
          rotationY={0.3}
        />
        <StaticGLBProp
          url="/assets/models/reindeer/reindeer-stable.glb"
          targetHeight={5.0}
          position={[-29.5, 0, 54.0]}
          rotationY={0.05}
        />
        <StaticGLBProp
          url="/assets/models/reindeer/reindeer-feed-trough.glb"
          targetHeight={1.35}
          position={[-21.5, 0, 52.5]}
          rotationY={0.2}
        />
        {!hideStolenSleigh && (
          <>
            <StaticGLBProp
              url="/assets/models/santa/sleigh.glb"
              targetHeight={1.65}
              position={[-21.5, 0, 61.5]}
              rotationY={Math.PI / 2}
            />
            <SantaClaus
              variant="reindeer"
              label="Santa Claus"
              position={[-21.5, 0, 64.6]}
              rotationY={0.6}
            />
            <SleighReins />
            <Reindeer position={[-18.0, 0, 60.7]} rotationY={Math.PI / 2} phaseOffset={0.1} />
            <Reindeer position={[-18.0, 0, 62.3]} rotationY={Math.PI / 2} phaseOffset={0.9} />
            {!hideHeistActors && (
              <Reindeer position={[-14.8, 0, 60.7]} rotationY={Math.PI / 2} phaseOffset={1.7} />
            )}
            <Reindeer position={[-14.8, 0, 62.3]} rotationY={Math.PI / 2} phaseOffset={2.5} />
          </>
        )}
        <StaticGLBProp
          url="/assets/models/npcs/village-well.glb"
          targetHeight={2.5}
          position={[-41.5, 0, 22.0]}
          rotationY={-0.3}
        />
      </ProximityZone>

      {/* South-East Snowman Park & Wells (proximity-culled) */}
      <ProximityZone
        centerX={20}
        centerZ={58}
        radius={renderRadius + 26}
        playerStateRef={playerStateRef}
      >
        <Snowman position={[20, 0, 77]} rotationY={0.4} scale={1.15} />
        <Snowman position={[26, 0, 80]} rotationY={-0.3} scale={0.95} />
        <Snowman position={[22, 0, 84]} rotationY={0.9} scale={0.85} />
        <StaticGLBProp
          url="/assets/models/npcs/village-well.glb"
          targetHeight={2.5}
          position={[15.5, 0, 24.5]}
          rotationY={-0.4}
        />
        <StaticGLBProp
          url="/assets/models/npcs/village-well.glb"
          targetHeight={2.5}
          position={[15.5, 0, 72.5]}
          rotationY={0.5}
        />
        {VILLAGE_TREES.slice(4).map((tree, idx) => (
          <ChristmasTree key={idx + 4} position={tree.pos} scale={tree.scale} />
        ))}
      </ProximityZone>
    </group>
  );
}
