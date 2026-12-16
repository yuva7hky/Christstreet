import { Suspense, useEffect, useMemo } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { CAMERA_CONFIG, QUALITY_PRESETS } from '../../config/gameConfig';
import type { RemotePlayerRuntime } from '../../features/multiplayer/multiplayerTypes';
import type { ActiveWorldBike } from '../../features/vehicles/useBikeSystem';
import type {
  AvatarAppearance,
  CameraBasis,
  GraphicsQuality,
  InteractableTarget,
  PlayerRuntimeState,
  SampleResidentHouse,
} from '../../types/game';
import { DynamicCameraController } from '../camera/DynamicCameraController';
import { PlayerAvatar } from '../characters/PlayerAvatar';
import { RemotePlayersLayer } from '../characters/RemotePlayersLayer';
import { ChristmasPlaza } from '../environment/ChristmasPlaza';
import { Decorations } from '../environment/Decorations';
import { NatureWilderness } from '../environment/NatureWilderness';
import { RoamingNPCs } from '../environment/RoamingNPCs';
import { StreetBikes } from '../environment/StreetBikes';
import { StreetLamps } from '../environment/StreetLamps';
import { HousesInstanced } from '../houses/HousesInstanced';
import { buildCameraObstacles } from '../physics/collision';
import { Snowfall } from './Snowfall';
import { WorldBounds } from './WorldBounds';
import { WorldEnvironment } from './WorldEnvironment';
import { WorldLighting } from './WorldLighting';

interface ChristmasWorldProps {
  quality: GraphicsQuality;
  snowEnabled: boolean;
  houses: SampleResidentHouse[];
  localResident: SampleResidentHouse;
  avatarAppearance: AvatarAppearance;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  riderOffsetYRef: React.MutableRefObject<number>;
  parkedBikes: ActiveWorldBike[];
  ridingBike: ActiveWorldBike | null;
  isPassenger?: boolean;
  localChatMessage?: string | null;
  onStepBikes: () => void;
  remoteIds: string[];
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
  cameraTargetRef: React.MutableRefObject<InteractableTarget | null>;
  cameraBasisRef: React.MutableRefObject<CameraBasis>;
  onStepPlayer: (dt: number) => void;
  onStepInteraction: (dt: number) => void;
  focusTarget: { x: number; z: number } | null;
  zoom: number;
  onZoomChange: (zoom: number) => void;
}

function CameraFarSync({ far }: { far: number }) {
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    camera.far = far;
    camera.updateProjectionMatrix();
  }, [camera, far]);
  return null;
}

/**
 * Root 3D WebGL scene for CHRIST STREET.
 * Keeps all Three.js / React Three Fiber rendering isolated from HTML UI overlays.
 */
export function ChristmasWorld({
  quality,
  snowEnabled,
  houses,
  localResident,
  avatarAppearance,
  playerStateRef,
  riderOffsetYRef,
  parkedBikes,
  ridingBike,
  isPassenger = false,
  localChatMessage = null,
  onStepBikes,
  remoteIds,
  remoteMapRef,
  cameraTargetRef,
  cameraBasisRef,
  onStepPlayer,
  onStepInteraction,
  focusTarget,
  zoom,
  onZoomChange,
}: ChristmasWorldProps) {
  const preset = QUALITY_PRESETS[quality];
  const cameraObstacles = useMemo(() => buildCameraObstacles(houses), [houses]);

  return (
    <Canvas
      className="h-full w-full"
      dpr={preset.dpr}
      shadows={preset.shadows}
      gl={{
        antialias: preset.antialias,
        powerPreference: 'high-performance',
      }}
      camera={{
        fov: CAMERA_CONFIG.fov,
        near: 0.5,
        far: 240,
        position: [
          localResident.plot.spawnX + CAMERA_CONFIG.offsetX,
          CAMERA_CONFIG.offsetY,
          localResident.plot.spawnZ + CAMERA_CONFIG.offsetZ,
        ],
      }}
    >
      <Suspense fallback={null}>
        <CameraFarSync far={preset.farClip} />
        <WorldEnvironment
          fogNear={preset.fogNear}
          fogFar={preset.fogFar}
          starCount={preset.starCount}
        />
        <WorldLighting shadowsEnabled={preset.shadows} playerStateRef={playerStateRef} />

        <ChristmasPlaza
          playerStateRef={playerStateRef}
          renderRadius={preset.npcRenderRadius}
        />
        <StreetLamps />
        <Decorations
          playerStateRef={playerStateRef}
          renderRadius={preset.npcRenderRadius}
        />
        <NatureWilderness
          houses={houses}
          playerStateRef={playerStateRef}
          treeScaleFactor={preset.treeScaleFactor}
          renderRadius={preset.npcRenderRadius}
        />
        <RoamingNPCs
          playerStateRef={playerStateRef}
          renderRadius={preset.npcRenderRadius}
        />
        <StreetBikes
          parkedBikes={parkedBikes}
          ridingBike={ridingBike}
          playerStateRef={playerStateRef}
          onStepBikes={onStepBikes}
        />
        <WorldBounds />

        <HousesInstanced
          houses={houses}
          localResidentId={localResident.residentId}
          playerStateRef={playerStateRef}
          nearRadius={preset.houseRadius}
          nameboardRadius={preset.nameboardRadius}
          nameboardLimit={preset.nameboardLimit}
        />

        <PlayerAvatar
          username={localResident.username}
          appearance={avatarAppearance}
          stateRef={playerStateRef}
          riderOffsetYRef={riderOffsetYRef}
          ridingVehicleKind={ridingBike?.kind ?? null}
          isPassenger={isPassenger}
          chatMessage={localChatMessage}
          isLocal
          onStep={onStepPlayer}
        />

        <RemotePlayersLayer
          remoteIds={remoteIds}
          remoteMapRef={remoteMapRef}
          localResidentId={localResident.residentId}
          localPlayerStateRef={playerStateRef}
          localVehicleKind={ridingBike?.kind ?? null}
        />

        <DynamicCameraController
          playerStateRef={playerStateRef}
          cameraTargetRef={cameraTargetRef}
          cameraBasisRef={cameraBasisRef}
          obstacles={cameraObstacles}
          focusTarget={focusTarget}
          isRidingBike={Boolean(ridingBike) || isPassenger}
          zoomExternal={zoom}
          onZoomChange={onZoomChange}
          onStepInteraction={onStepInteraction}
        />

        {snowEnabled && (
          <Snowfall count={preset.snowCount} playerStateRef={playerStateRef} />
        )}
      </Suspense>
    </Canvas>
  );
}
