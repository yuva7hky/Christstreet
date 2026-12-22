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
  inMission?: boolean;
  missionSessionId?: string | null;
}

export interface SleighCoopInviteBroadcast {
  inviteId: string;
  sessionId: string;
  hostId: string;
  hostUsername: string;
  hostOutfitId: string;
  targetId: string;
  targetUsername: string;
  ts: number;
}

export interface SleighCoopInviteResponseBroadcast {
  inviteId: string;
  sessionId: string;
  responderId: string;
  responderUsername: string;
  responderOutfitId: string;
  accepted: boolean;
  ts: number;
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

export interface SnowballThrowBroadcast {
  id: string;
  shooterId: string;
  shooterUsername: string;
  startX: number;
  startY: number;
  startZ: number;
  vx: number;
  vy: number;
  vz: number;
  ts: number;
}

export interface SnowballHitBroadcast {
  hitKey: string;
  shooterId: string;
  shooterUsername: string;
  targetId: string;
  targetUsername: string;
  x: number;
  y: number;
  z: number;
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
