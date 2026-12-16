import type { VehicleKind } from '../../data/bikes';
import type { AvatarAnimationState } from '../../types/game';

export const WORLD_REALTIME_CHANNEL = 'christ-street:world:main';

export interface PresencePlayerMeta {
  residentId: string;
  username: string;
  outfitId: string;
  plotId: string;
  x: number;
  z: number;
  joinedAt: number;
}

export interface PlayerMoveBroadcast {
  residentId: string;
  username: string;
  outfitId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: AvatarAnimationState;
  vehicleKind: VehicleKind | null;
  passengerOf?: string | null;
  ts: number;
}

export interface PlayerChatBroadcast {
  residentId: string;
  username: string;
  message: string;
  ts: number;
}

export interface RemotePlayerRuntime {
  residentId: string;
  username: string;
  outfitId: string;
  currentX: number;
  currentY: number;
  currentZ: number;
  currentRotY: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetRotY: number;
  anim: AvatarAnimationState;
  vehicleKind: VehicleKind | null;
  passengerOf: string | null;
  chatMessage?: string | null;
  chatExpiresAt?: number;
  lastSeenAt: number;
}
