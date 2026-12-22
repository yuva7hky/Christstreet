export type HeistPhase =
  | 'IDLE'
  | 'GIFT_AVAILABLE'
  | 'GIFT_PICKED'
  | 'SANTA_RELEASE_SEQUENCE'
  | 'REINDEER_RELEASED'
  | 'CHASE_ACTIVE'
  | 'PLAYER_CAUGHT'
  | 'PLAYER_RECOVERY'
  | 'HIDING_REACHED'
  | 'MISSION_SUCCESS'
  | 'MISSION_FAILED';

export interface HidingTreeSpot {
  id: string;
  x: number;
  z: number;
  scale: number;
  distFromWorkshop: number;
}

export interface HeistRuntimeState {
  phase: HeistPhase;
  santaX: number;
  santaZ: number;
  santaRotY: number;
  santaAnim: 'idle' | 'walk' | 'run' | 'release';
  santaArrivedAtSleigh: boolean;
  santaReleaseTimer: number;
  reindeerX: number;
  reindeerZ: number;
  reindeerRotY: number;
  reindeerAnim: 'idle' | 'walk' | 'trot' | 'graze';
  reindeerReleasedFromHarness: boolean;
  headStartTimer: number;
  cinematicTimer: number;
  sequenceElapsed: number;
  chaseRemaining: number;
  chancesLeft: number;
  catchCooldown: number;
  recoveryTimer: number;
  knockbackVx: number;
  knockbackVz: number;
  reindeerPauseTimer: number;
  searchTimer: number;
  hideHoldTimer: number;
  stuckTimer: number;
  stuckSteerSign: 1 | -1;
}

export const HEIST_DURATION_SECONDS = 60;
export const HEIST_REWARD_COINS = 150;
export const HEIST_MAX_CHANCES = 3;
export const HEIST_HEAD_START_SECONDS = 3;
export const HEIST_RECOVERY_GRACE_SECONDS = 4.5;

/** Workshop gift pile coordinate beside Workshop Santa (-20.5, 40.5). */
export const WORKSHOP_GIFT_SPOT = {
  x: -25.1,
  z: 41.3,
  triggerRadius: 4.5,
} as const;

export const WORKSHOP_SANTA_HOME = {
  x: -20.5,
  z: 40.5,
  rotY: 0.8,
} as const;

/** Sleigh release waypoint where Santa runs to free the lead reindeer. */
export const SLEIGH_RELEASE_SPOT = {
  x: -16.4,
  z: 59.6,
} as const;

/** Front-left harnessed reindeer slot detached during Santa's Gift Heist. */
export const RELEASED_REINDEER_HOME = {
  x: -14.8,
  z: 60.7,
  rotY: Math.PI / 2,
} as const;
