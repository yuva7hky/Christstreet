export type StolenSleighMode = 'solo' | 'coop';

export type StolenSleighPhase =
  | 'IDLE'
  | 'MISSION_PREVIEW'
  | 'PARTY_LOBBY'
  | 'MISSION_STARTING'
  | 'OPENING_CINEMATIC'
  | 'MONSTER_STEALS_SLEIGH'
  | 'MONSTER_AT_CAVE'
  | 'PLAYER_NAVIGATING_TO_CAVE'
  | 'MONSTER_CHASE_ACTIVE'
  | 'SLEIGH_RESCUED'
  | 'ESCAPING_TO_WORKSHOP'
  | 'PLAYER_CAUGHT'
  | 'PLAYER_RECOVERY'
  | 'WAITING_REBOARD'
  | 'SLEIGH_DELIVERED'
  | 'MISSION_COMPLETED'
  | 'PLAYER_DISCONNECTED'
  | 'MISSION_FAILED'
  | 'MISSION_CANCELLED';

export const SLEIGH_SOLO_REWARD_COINS = 200;
export const SLEIGH_MONSTER_MAX_HP = 4;
export const SLEIGH_DEFENDER_SNOWBALLS = 4;
export const SLEIGH_REBOARD_SECONDS = 10;
export const SLEIGH_MONSTER_STUN_SECONDS = 2.2;
export const SLEIGH_DRIVER_FORWARD_OFFSET = 0.38;
export const SLEIGH_DRIVER_OFFSET_Y = 0.56;
export const SLEIGH_PASSENGER_BACK_OFFSET = 1.16;
export const SLEIGH_PASSENGER_OFFSET_Y = 0.34;

/** Pink mission ring & final sleigh delivery spot at Santa's Reindeer Sleigh yard. */
export const SLEIGH_START_RING = {
  x: -18.5,
  z: 62.0,
  triggerRadius: 5.2,
} as const;

export const SLEIGH_WORKSHOP_HOME = {
  x: -21.5,
  z: 61.5,
  rotY: Math.PI / 2,
} as const;

export const REINDEER_SANTA_HOME = {
  x: -21.5,
  z: 64.6,
  rotY: 0.6,
} as const;

/** Monster cave near the opposite East perimeter wall (x = 315), clear of all 420 houses & roads. */
export const MONSTER_CAVE_SPOT = {
  x: 303.0,
  z: 96.0,
  rotY: -Math.PI / 2,
} as const;

/** Where the stolen sleigh & harnessed 4 reindeer rest outside the cave entrance. */
export const STOLEN_SLEIGH_CAVE_REST = {
  x: 291.5,
  z: 95.5,
  rotY: -Math.PI * 0.72,
} as const;

/** Deep inside the cave entrance so the Troll hides inside until the sleigh is actually rescued! */
export const TROLL_CAVE_GUARD_HOME = {
  x: 304.2,
  z: 96.0,
  rotY: -Math.PI / 2,
} as const;

export interface SleighPartyInvite {
  inviteId: string;
  hostId: string;
  hostUsername: string;
  targetId: string;
  targetUsername: string;
  ts: number;
}

export interface SleighPartyMember {
  residentId: string;
  username: string;
  outfitId: string;
  ready: boolean;
}

export interface DefenderSnowballShot {
  id: string;
  shooterId: string;
  startX: number;
  startY: number;
  startZ: number;
  vx: number;
  vy: number;
  vz: number;
  elapsed: number;
  isLocal: boolean;
  hitResolved: boolean;
}

export interface DefenderSnowSplash {
  id: string;
  x: number;
  y: number;
  z: number;
  age: number;
}

export interface StolenSleighRuntimeState {
  phase: StolenSleighPhase;
  mode: StolenSleighMode;
  cinematicElapsed: number;
  monsterX: number;
  monsterZ: number;
  monsterRotY: number;
  monsterAnim:
    | 'idle'
    | 'walk'
    | 'run'
    | 'roar'
    | 'attack'
    | 'riding'
    | 'stunned'
    | 'defeated';
  monsterHp: number;
  monsterDefeated: boolean;
  monsterStunnedTimer: number;
  sleighX: number;
  sleighZ: number;
  sleighRotY: number;
  sleighSpeed: number;
  sleighState: 'at_workshop' | 'being_stolen' | 'at_cave' | 'driven' | 'delivered';
  sleighDriverId: string | null;
  sleighPassengerId: string | null;
  reboardTimer: number;
  santaReactionTimer: number;
  roarTimer: number;
  attackCooldown: number;
  recoveryTimer: number;
  knockbackVx: number;
  knockbackVz: number;
  monsterPauseTimer: number;
  deliveryCelebTimer: number;
  stuckTimer: number;
  stuckSteerSign: 1 | -1;
}
