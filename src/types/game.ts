export type NeighbourhoodId =
  | 'christmas_village_street'
  | 'gingerbread_lane'
  | 'elf_mushroom_street'
  | 'frost_crescent';

export type HouseTypeId =
  | 'christmas-village-house'
  | 'cottage-house'
  | 'tiny-house'
  | 'gingerbread-house'
  | 'gingerbread-house-v1-lod0'
  | 'realistic-gingerbread-house'
  | 'row-houses'
  | 'elf-cottage'
  | 'fantasy-mushroom-house'
  | 'mushroom-house'
  | 'dome-house'
  | 'igloo'
  | 'adobe-house';

export type RowHouseRole = 'left' | 'center' | 'right';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type AvatarAnimationState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'jump'
  | 'wave'
  | 'dance'
  | 'sit';

export interface HouseStyle {
  wallColor: string;
  roofColor: string;
  trimColor: string;
  doorColor: string;
  lightAccent: string;
  variant: 0 | 1 | 2;
}

export interface PlotAssignment {
  plotIndex: number;
  plotId: string;
  neighbourhoodId: NeighbourhoodId;
  houseType: HouseTypeId;
  rowHouseRole?: RowHouseRole;
  plotX: number;
  plotZ: number;
  facingYaw: number;
  spawnX: number;
  spawnZ: number;
  houseStyle: HouseStyle;
}

export interface ResidentRecord {
  resident_id: string;
  username: string;
  username_normalized: string;
  instagram_url: string;
  follow_timestamp: number;
  house_id: string;
  house_type: HouseTypeId;
  row_house_role?: RowHouseRole;
  plot_index: number;
  plot_id: string;
  plot_x: number;
  plot_z: number;
  facing_yaw: number;
  spawn_x: number;
  spawn_z: number;
  neighbourhood_id: NeighbourhoodId;
  house_style: HouseStyle;
}

export interface SampleResidentHouse {
  residentId: string;
  username: string;
  houseId: string;
  plot: PlotAssignment;
}

export interface AvatarAppearance {
  outfitId: string;
  bodyColor: string;
  hatStyle: 'santa' | 'beanie' | 'elf';
  scarfColor: string;
  skinTone: string;
}

export interface ColliderBox {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ColliderCircle {
  id: string;
  x: number;
  z: number;
  radius: number;
}

export interface WorldLocation {
  id: string;
  name: string;
  description: string;
  x: number;
  z: number;
  kind: 'plaza' | 'neighbourhood' | 'landmark' | 'arena';
}

export interface PlayerRuntimeState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  grounded: boolean;
  anim: AvatarAnimationState;
  emoteTimer: number;
  emoteKind: 'wave' | 'dance' | 'sit' | null;
}

export type CameraMode = 'exploration' | 'interaction';

export interface CameraBasis {
  forwardX: number;
  forwardZ: number;
  rightX: number;
  rightZ: number;
}

export type InteractableKind =
  | 'snowman'
  | 'santa'
  | 'reindeer'
  | 'nutcracker'
  | 'player'
  | 'gift'
  | 'tree'
  | 'cafe'
  | 'workshop'
  | 'generic';

export interface InteractableTarget {
  id: string;
  kind: InteractableKind;
  label: string;
  promptText: string;
  description: string;
  /** World position of the visual object / target */
  x: number;
  y: number;
  z: number;
  /** Optional trigger center if player approaches a front doorway instead of building center */
  triggerX?: number;
  triggerZ?: number;
  interactionRadius: number;
  cameraDistance: number;
  cameraHeight: number;
  transitionDuration: number;
  priority: number;
  /** Whether entering proximity automatically transitions to third-person camera (false for players) */
  autoThirdPerson?: boolean;
  /** Optional availability flag; unavailable targets safely drop back to exploration mode */
  available?: boolean;
}

