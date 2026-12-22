export type BikeRaceMode = 'solo' | 'multiplayer';

export type BikeRacePhase =
  | 'IDLE'
  | 'MISSION_PREVIEW'
  | 'PARTY_LOBBY'
  | 'GRID_BOARDING'
  | 'COUNTDOWN'
  | 'RACING'
  | 'MISSION_SUCCESS'
  | 'MISSION_FAILED';

export const BIKE_RACE_REWARD_COINS = 150;
export const BIKE_RACE_SOLO_DURATION_SEC = 120;
export const BIKE_RACE_MAX_PLAYERS = 5;
export const BIKE_RACE_GRID_COUNTDOWN_SEC = 5;
export const BIKE_RACE_CHECKPOINT_TRIGGER_RADIUS = 5.0;
export const BIKE_RACE_BUMP_DISTANCE = 1.6;
export const BIKE_RACE_BUMP_SLOW_DURATION = 0.85;
export const BIKE_RACE_BUMP_SPEED_FACTOR = 0.48;

export const BIKE_RACE_PORTAL = {
  x: -172.1,
  z: 74.2,
  interactRadius: 3.1,
};

export const BIKE_RACE_START_ARCH = {
  x: -168,
  z: 72.5,
  rotY: Math.PI,
};

export interface RaceCheckpointDef {
  id: number;
  x: number;
  z: number;
  rotY: number;
  label: string;
  isFinish?: boolean;
}

/**
 * Fixed 10-checkpoint GTA Vice City style street loop along Elf & Mushroom Hollow asphalt.
 * All 10 checkpoints stay permanently in these exact positions across Solo & Multiplayer races.
 * Checkpoint 10 returns cleanly to the Start/Finish Arch.
 */
export const BIKE_RACE_CHECKPOINTS: RaceCheckpointDef[] = [
  { id: 1, x: -232, z: 64, rotY: -Math.PI / 2, label: 'South Mushroom Bend' },
  { id: 2, x: -296, z: 32, rotY: Math.PI, label: 'West Hollow Curve' },
  { id: 3, x: -264, z: 0, rotY: Math.PI / 2, label: 'Main West Straight' },
  { id: 4, x: -168, z: 0, rotY: Math.PI / 2, label: 'Lantern Avenue Sprint' },
  { id: 5, x: -72, z: 0, rotY: Math.PI / 2, label: 'East Hollow Corner' },
  { id: 6, x: -72, z: 64, rotY: 0, label: 'Southbound Dash' },
  { id: 7, x: -104, z: 32, rotY: Math.PI, label: 'Toadstool Chicane' },
  { id: 8, x: -200, z: 32, rotY: -Math.PI / 2, label: 'Mid-Street Backstretch' },
  { id: 9, x: -200, z: 64, rotY: Math.PI / 2, label: 'Final Hairpin Approach' },
  { id: 10, x: -168, z: 72.5, rotY: 0, label: 'Finish Arch', isFinish: true },
];

/**
 * Ordered road centerline navigation nodes for AI NPC bikers so they stay cleanly
 * on asphalt streets through all 90-degree corners from Start to CP 10.
 */
export const BIKE_RACE_NPC_WAYPOINTS: Array<{
  x: number;
  z: number;
  completesCheckpointIndex?: number;
}> = [
  { x: -168, z: 64 },
  { x: -232, z: 64, completesCheckpointIndex: 0 },
  { x: -296, z: 64 },
  { x: -296, z: 32, completesCheckpointIndex: 1 },
  { x: -296, z: 0 },
  { x: -264, z: 0, completesCheckpointIndex: 2 },
  { x: -168, z: 0, completesCheckpointIndex: 3 },
  { x: -72, z: 0, completesCheckpointIndex: 4 },
  { x: -72, z: 64, completesCheckpointIndex: 5 },
  { x: -104, z: 64 },
  { x: -104, z: 32, completesCheckpointIndex: 6 },
  { x: -200, z: 32, completesCheckpointIndex: 7 },
  { x: -200, z: 64, completesCheckpointIndex: 8 },
  { x: -168, z: 64 },
  { x: -168, z: 73.2, completesCheckpointIndex: 9 },
];

export interface GridSlotSpec {
  slotIndex: number;
  x: number;
  z: number;
  rotY: number;
}

export const BIKE_RACE_GRID_SLOTS: GridSlotSpec[] = [
  { slotIndex: 0, x: -169.5, z: 74.2, rotY: Math.PI },
  { slotIndex: 1, x: -166.5, z: 74.2, rotY: Math.PI },
  { slotIndex: 2, x: -169.5, z: 76.2, rotY: Math.PI },
  { slotIndex: 3, x: -166.5, z: 76.2, rotY: Math.PI },
  { slotIndex: 4, x: -168.0, z: 77.7, rotY: Math.PI },
];

export interface RaceParticipantInfo {
  residentId: string;
  username: string;
  outfitId: string;
  slotIndex: number;
  seatedOnBike: boolean;
  checkpointsPassed: number;
  finished: boolean;
}

export interface RaceNpcRacerState {
  id: string;
  username: string;
  outfitId: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  speed: number;
  basePace: number;
  laneOffset: number;
  waypointIndex: number;
  checkpointsPassed: number;
  slowTimer: number;
  finished: boolean;
  finishTime: number | null;
}

export interface RaceInviteBanner {
  sessionId: string;
  hostResidentId: string;
  hostUsername: string;
  sentAt: number;
}

export interface RaceGridBikeVisual {
  slotIndex: number;
  x: number;
  z: number;
  rotY: number;
  occupiedByResidentId: string | null;
  occupiedByName: string | null;
}

export interface BikeRaceRuntimeState {
  phase: BikeRacePhase;
  mode: BikeRaceMode;
  npcs: RaceNpcRacerState[];
  gridBikes: RaceGridBikeVisual[];
  nextCheckpointIndex: number;
  bumpSlowTimer: number;
  bumpBannerTimer: number;
  countdownRemaining: number;
  raceTimeRemaining: number;
  rank: number;
  totalRacers: number;
}
