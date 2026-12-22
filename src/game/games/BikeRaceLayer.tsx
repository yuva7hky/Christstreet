import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { VEHICLE_CATALOG } from '../../data/bikes';
import {
  BIKE_RACE_CHECKPOINTS,
  BIKE_RACE_GRID_SLOTS,
  BIKE_RACE_PORTAL,
  BIKE_RACE_START_ARCH,
  type BikeRacePhase,
  type BikeRaceRuntimeState,
} from '../../features/games/bikeRaceTypes';
import { useGLBAsset } from '../../lib/assetLoader';
import type { AvatarAnimationState, PlayerRuntimeState } from '../../types/game';
import { AvatarModel } from '../characters/AvatarModel';
import { PlayerNameTag } from '../characters/PlayerNameTag';

interface BikeRaceLayerProps {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  renderRadius: number;
  phase: BikeRacePhase;
  checkpointIndex: number;
  participants: import('../../features/games/bikeRaceTypes').RaceParticipantInfo[];
  runtimeRef: React.MutableRefObject<BikeRaceRuntimeState>;
}

function StaticGridMotorcycle({
  x,
  z,
  rotY,
  highlight,
}: {
  x: number;
  z: number;
  rotY: number;
  highlight?: boolean;
}) {
  const { scene } = useGLBAsset('/assets/models/bikes/motorcycle.glb', 1.2, {
    maxFootprintXZ: 1.9,
  });
  const arrowRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    if (arrowRef.current) {
      arrowRef.current.position.y = 2.0 + Math.sin(clock.elapsedTime * 4.5) * 0.16;
    }
  });

  return (
    <group position={[x, 0.04, z]} rotation={[0, rotY, 0]}>
      {scene && <primitive object={scene} />}
      {highlight && (
        <>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
            <ringGeometry args={[0.9, 1.25, 24]} />
            <meshBasicMaterial color="#ec4899" transparent opacity={0.75} side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={arrowRef} position={[0, 2.0, 0]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.28, 0.52, 4]} />
            <meshStandardMaterial
              color="#ec4899"
              emissive="#ec4899"
              emissiveIntensity={1.6}
              toneMapped={false}
            />
          </mesh>
        </>
      )}
    </group>
  );
}

function NpcRaceBiker({
  index,
  username,
  outfitId,
  runtimeRef,
}: {
  index: number;
  username: string;
  outfitId: string;
  runtimeRef: React.MutableRefObject<BikeRaceRuntimeState>;
}) {
  const { scene } = useGLBAsset('/assets/models/bikes/motorcycle.glb', 1.2, {
    maxFootprintXZ: 1.9,
  });
  const rootRef = useRef<THREE.Group>(null);
  const animRef = useRef<AvatarAnimationState>('sit');
  const prevSpeedRef = useRef(0);
  const prevYawRef = useRef(Math.PI);

  const frontWheel = useMemo(
    () => (scene ? scene.getObjectByName('motorcycle_wheel_front') ?? null : null),
    [scene]
  );
  const rearWheel = useMemo(
    () => (scene ? scene.getObjectByName('motorcycle_wheel_rear') ?? null : null),
    [scene]
  );

  useFrame((_, delta) => {
    const npc = runtimeRef.current.npcs[index];
    const root = rootRef.current;
    if (!npc || !root) return;

    root.position.set(npc.x, npc.y + 0.04, npc.z);
    root.rotation.y = npc.rotY;

    const dt = Math.min(delta, 0.05);
    const spin = npc.speed * dt * 2.4;
    if (frontWheel) frontWheel.rotation.x += spin;
    if (rearWheel) rearWheel.rotation.x += spin;

    const yawDiff = npc.rotY - prevYawRef.current;
    prevYawRef.current = npc.rotY;
    prevSpeedRef.current = npc.speed;
    if (frontWheel && Math.abs(yawDiff) > 0.001) {
      frontWheel.rotation.y = THREE.MathUtils.clamp(yawDiff * 3, -0.35, 0.35);
    }
  });

  const appearance = useMemo(
    () => ({
      outfitId,
      bodyColor: '#dc2626',
      skinTone: '#f4c7a1',
      hatStyle: 'santa' as const,
      scarfColor: '#facc15',
      accessories: [],
    }),
    [outfitId]
  );

  return (
    <group ref={rootRef}>
      {scene && <primitive object={scene} />}
      <group position={[0, VEHICLE_CATALOG.motorcycle.riderOffsetY, 0]}>
        <AvatarModel
          appearance={appearance}
          animRef={animRef}
          ridingVehicleKind="motorcycle"
        />
        <PlayerNameTag username={username} isLocal={false} />
      </group>
    </group>
  );
}

function PinkCheckpointArch({
  x,
  z,
  rotY,
  isPrimary,
  isFinish,
}: {
  x: number;
  z: number;
  rotY: number;
  isPrimary: boolean;
  isFinish?: boolean;
}) {
  const arrowGroupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (arrowGroupRef.current) {
      arrowGroupRef.current.position.y = (isPrimary ? 5.6 : 4.9) + Math.sin(t * 4.2) * 0.42;
      arrowGroupRef.current.rotation.y = t * 1.1;
    }
    if (ringRef.current) {
      const s = 1 + Math.sin(t * 4.5) * 0.04;
      ringRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group position={[x, 0.08, z]} rotation={[0, rotY, 0]}>
      {/* Glowing GTA Vice City pink half-dome / archway across road */}
      {isPrimary && (
        <>
          {/* Glowing pink arch tunnel */}
          <mesh rotation={[0, 0, 0]}>
            <torusGeometry args={[4.2, 0.36, 12, 28, Math.PI]} />
            <meshStandardMaterial
              color={isFinish ? '#fde047' : '#ec4899'}
              emissive={isFinish ? '#f59e0b' : '#ec4899'}
              emissiveIntensity={1.9}
              transparent
              opacity={0.92}
              toneMapped={false}
            />
          </mesh>

          {/* Soft glowing inner pink semi-transparent beam screen */}
          <mesh rotation={[0, 0, 0]}>
            <circleGeometry args={[4.1, 24, 0, Math.PI]} />
            <meshBasicMaterial
              color={isFinish ? '#fde047' : '#f472b6'}
              transparent
              opacity={0.26}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          {/* Ground glowing pink circle ring */}
          <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
            <ringGeometry args={[3.4, 4.4, 32]} />
            <meshBasicMaterial
              color={isFinish ? '#facc15' : '#ec4899'}
              transparent
              opacity={0.8}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </>
      )}

      {/* Bouncing downward pink arrow above checkpoint (and next checkpoint preview) */}
      <group ref={arrowGroupRef} position={[0, isPrimary ? 5.6 : 4.9, 0]}>
        <mesh position={[0, 0.72, 0]}>
          <boxGeometry args={[0.62, 0.95, 0.62]} />
          <meshStandardMaterial
            color="#f472b6"
            emissive="#ec4899"
            emissiveIntensity={isPrimary ? 2.0 : 1.15}
            transparent
            opacity={isPrimary ? 0.96 : 0.6}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, -0.05, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.82, 0.92, 4]} />
          <meshStandardMaterial
            color="#f472b6"
            emissive="#ec4899"
            emissiveIntensity={isPrimary ? 2.0 : 1.15}
            transparent
            opacity={isPrimary ? 0.96 : 0.6}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

/**
 * 3D Layer for Game 04: Vice Village Bullet Bike Race.
 * Renders Start Arch + Pink Portal, staggered Bullet Bikes, 4 NPC AI racers in Solo,
 * and fixed 10 GTA Vice City glowing pink checkpoint arcs.
 */
export function BikeRaceLayer({
  playerStateRef,
  renderRadius,
  phase,
  checkpointIndex,
  participants,
  runtimeRef,
}: BikeRaceLayerProps) {
  const nearGroupRef = useRef<THREE.Group>(null);
  const portalGlowRef = useRef<THREE.Mesh>(null);
  const portalArrowRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const p = playerStateRef.current;
    if (nearGroupRef.current) {
      const distToStart = Math.hypot(
        p.x - BIKE_RACE_START_ARCH.x,
        p.z - BIKE_RACE_START_ARCH.z
      );
      nearGroupRef.current.visible =
        phase !== 'IDLE' || distToStart <= Math.max(renderRadius, 75);
    }
    const t = clock.elapsedTime;
    if (portalGlowRef.current) {
      const pulse = 1 + Math.sin(t * 4) * 0.08;
      portalGlowRef.current.scale.set(pulse, 1, pulse);
    }
    if (portalArrowRef.current) {
      portalArrowRef.current.position.y = 2.7 + Math.sin(t * 4.2) * 0.22;
    }
  });

  const rt = runtimeRef.current;
  const activeCp =
    phase === 'COUNTDOWN' || phase === 'RACING'
      ? BIKE_RACE_CHECKPOINTS[checkpointIndex] ?? null
      : null;
  const previewCp =
    phase === 'COUNTDOWN' || phase === 'RACING'
      ? BIKE_RACE_CHECKPOINTS[checkpointIndex + 1] ?? null
      : null;
  const occupiedSlots = useMemo(
    () =>
      new Set(
        participants.filter((pt) => pt.seatedOnBike).map((pt) => pt.slotIndex)
      ),
    [participants]
  );

  const showDecorativeStartBikes =
    phase === 'IDLE' || phase === 'MISSION_PREVIEW' || phase === 'PARTY_LOBBY';

  return (
    <group>
      {/* Start / Finish Arch + Pink Portal + Grid Bullet Bikes */}
      <group ref={nearGroupRef}>
        {/* Start/Finish Archway */}
        <group
          position={[BIKE_RACE_START_ARCH.x, 0.06, BIKE_RACE_START_ARCH.z]}
          rotation={[0, BIKE_RACE_START_ARCH.rotY, 0]}
        >
          <mesh position={[-4.3, 2.2, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 4.4, 8]} />
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </mesh>
          <mesh position={[4.3, 2.2, 0]}>
            <cylinderGeometry args={[0.18, 0.22, 4.4, 8]} />
            <meshStandardMaterial color="#dc2626" roughness={0.5} />
          </mesh>
          <mesh position={[0, 4.25, 0]}>
            <boxGeometry args={[9.0, 0.72, 0.4]} />
            <meshStandardMaterial
              color="#ec4899"
              emissive="#be185d"
              emissiveIntensity={0.9}
              roughness={0.3}
            />
          </mesh>
        </group>

        {/* Glowing Pink Mission Portal beside Start Grid */}
        {(phase === 'IDLE' || phase === 'MISSION_PREVIEW' || phase === 'PARTY_LOBBY') && (
          <group position={[BIKE_RACE_PORTAL.x, 0.08, BIKE_RACE_PORTAL.z]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[1.05, 1.55, 28]} />
              <meshBasicMaterial
                color="#ec4899"
                transparent
                opacity={0.9}
                side={THREE.DoubleSide}
              />
            </mesh>
            <mesh ref={portalGlowRef} position={[0, 1.05, 0]}>
              <cylinderGeometry args={[1.05, 1.05, 2.1, 20, 1, true]} />
              <meshBasicMaterial
                color="#f472b6"
                transparent
                opacity={0.32}
                side={THREE.DoubleSide}
                depthWrite={false}
              />
            </mesh>
            <mesh ref={portalArrowRef} position={[0, 2.7, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.38, 0.72, 4]} />
              <meshStandardMaterial
                color="#f472b6"
                emissive="#ec4899"
                emissiveIntensity={1.8}
                toneMapped={false}
              />
            </mesh>
          </group>
        )}

        {/* Parked showcase Bullet Bikes in Village / Preview / Lobby */}
        {showDecorativeStartBikes &&
          BIKE_RACE_GRID_SLOTS.map((slot) => (
            <StaticGridMotorcycle
              key={`preview-bike-${slot.slotIndex}`}
              x={slot.x}
              z={slot.z}
              rotY={slot.rotY}
            />
          ))}

        {/* Interactive Spawned Bikes during Multiplayer GRID_BOARDING */}
        {phase === 'GRID_BOARDING' &&
          rt.gridBikes
            .filter((gb) => !occupiedSlots.has(gb.slotIndex))
            .map((gb) => (
              <StaticGridMotorcycle
                key={`board-bike-${gb.slotIndex}`}
                x={gb.x}
                z={gb.z}
                rotY={gb.rotY}
                highlight
              />
            ))}
      </group>

      {/* Active 10 Pink Checkpoint Arcs */}
      {activeCp && (
        <PinkCheckpointArch
          key={`cp-active-${activeCp.id}`}
          x={activeCp.x}
          z={activeCp.z}
          rotY={activeCp.rotY}
          isPrimary
          isFinish={activeCp.isFinish}
        />
      )}
      {previewCp && (
        <PinkCheckpointArch
          key={`cp-preview-${previewCp.id}`}
          x={previewCp.x}
          z={previewCp.z}
          rotY={previewCp.rotY}
          isPrimary={false}
          isFinish={previewCp.isFinish}
        />
      )}

      {/* 4 Solo AI NPC Bullet Bikers */}
      {rt.mode === 'solo' &&
        (phase === 'COUNTDOWN' ||
          phase === 'RACING' ||
          phase === 'MISSION_SUCCESS' ||
          phase === 'MISSION_FAILED') &&
        rt.npcs.map((npc, idx) => (
          <NpcRaceBiker
            key={npc.id}
            index={idx}
            username={npc.username}
            outfitId={npc.outfitId}
            runtimeRef={runtimeRef}
          />
        ))}
    </group>
  );
}
