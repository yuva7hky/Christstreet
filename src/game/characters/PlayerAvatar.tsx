import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { VehicleKind } from '../../data/bikes';
import type {
  AvatarAnimationState,
  AvatarAppearance,
  PlayerRuntimeState,
} from '../../types/game';
import { AvatarModel } from './AvatarModel';
import { PlayerNameTag } from './PlayerNameTag';

interface PlayerAvatarProps {
  username: string;
  appearance: AvatarAppearance;
  stateRef: React.MutableRefObject<PlayerRuntimeState>;
  riderOffsetYRef?: React.MutableRefObject<number>;
  ridingVehicleKind?: VehicleKind | null;
  sleighSeat?: 'driver' | 'passenger' | null;
  isPassenger?: boolean;
  carryingGift?: boolean;
  holdingSnowball?: boolean;
  knockdownActive?: boolean;
  chatMessage?: string | null;
  isLocal?: boolean;
  onStep?: (dt: number) => void;
}

/**
 * Controllable 3D GLB player avatar. Reads/writes mutable stateRef inside useFrame
 * so movement and skeletal animation run smoothly without React re-renders.
 */
export function PlayerAvatar({
  username,
  appearance,
  stateRef,
  riderOffsetYRef,
  ridingVehicleKind = null,
  sleighSeat = null,
  isPassenger = false,
  carryingGift = false,
  holdingSnowball = false,
  knockdownActive = false,
  chatMessage = null,
  isLocal = true,
  onStep,
}: PlayerAvatarProps) {
  const rootRef = useRef<THREE.Group>(null);
  const animRef = useRef<AvatarAnimationState>('idle');

  useFrame((_, delta) => {
    if (onStep) {
      onStep(delta);
    }

    const s = stateRef.current;
    animRef.current = s.anim;
    const riderOffset = riderOffsetYRef?.current ?? 0;

    const root = rootRef.current;
    if (root) {
      root.position.set(s.x, s.y + riderOffset, s.z);
      root.rotation.y = s.rotY;
    }
  });

  return (
    <group
      ref={rootRef}
      position={[stateRef.current.x, stateRef.current.y, stateRef.current.z]}
    >
      <AvatarModel
        appearance={appearance}
        animRef={animRef}
        ridingVehicleKind={ridingVehicleKind}
        sleighSeat={sleighSeat}
        isPassenger={isPassenger}
        carryingGift={carryingGift}
        holdingSnowball={holdingSnowball}
        knockdownActive={knockdownActive}
      />
      <PlayerNameTag username={username} isLocal={isLocal} chatMessage={chatMessage} />
    </group>
  );
}
