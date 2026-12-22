export const SNOWBALL_COST_COINS = 6;
export const SNOWBALL_HIT_REWARD_COINS = 10;
export const SNOWBALL_GRAVITY = 15.5;
export const SNOWBALL_SPEED = 17.5;
export const SNOWBALL_HIT_RADIUS = 1.05;

export const TOYMAKER_STALL_SPOT = {
  x: 96,
  z: -30,
  triggerRadius: 4.4,
} as const;

export const SNOWBALL_ARENA_CENTER = {
  x: 96,
  z: -38,
  radius: 22,
} as const;

export interface SnowballFlightState {
  id: string;
  shooterId: string;
  shooterUsername: string;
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

export interface SnowballImpactBurst {
  id: string;
  x: number;
  y: number;
  z: number;
  isPlayerHit: boolean;
  age: number;
}

export interface PracticeSnowTarget {
  id: string;
  label: string;
  x: number;
  z: number;
  rotY: number;
  hitFlashTimer: number;
}

export const INITIAL_PRACTICE_TARGETS: PracticeSnowTarget[] = [
  { id: 'target-north', label: 'Snowman Target', x: 90, z: -46, rotY: 0.4, hitFlashTimer: 0 },
  { id: 'target-east', label: 'Snowman Target', x: 105, z: -42, rotY: -0.6, hitFlashTimer: 0 },
];
