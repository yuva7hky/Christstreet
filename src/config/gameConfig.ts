import type { AvatarAppearance, GraphicsQuality } from '../types/game';

export interface QualityPreset {
  dpr: number | [number, number];
  shadows: boolean;
  antialias: boolean;
  snowCount: number;
  houseRadius: number;
  nameboardRadius: number;
  nameboardLimit: number;
  npcRenderRadius: number;
  treeScaleFactor: number;
  farClip: number;
  fogNear: number;
  fogFar: number;
  starCount: number;
}

export const QUALITY_PRESETS: Record<GraphicsQuality, QualityPreset> = {
  low: {
    dpr: 1.15,
    shadows: false,
    antialias: false,
    snowCount: 130,
    houseRadius: 36,
    nameboardRadius: 32,
    nameboardLimit: 12,
    npcRenderRadius: 44,
    treeScaleFactor: 0.45,
    farClip: 125,
    fogNear: 55,
    fogFar: 118,
    starCount: 300,
  },
  medium: {
    dpr: [1, 1.5],
    shadows: true,
    antialias: true,
    snowCount: 480,
    houseRadius: 46,
    nameboardRadius: 34,
    nameboardLimit: 16,
    npcRenderRadius: 68,
    treeScaleFactor: 1,
    farClip: 195,
    fogNear: 75,
    fogFar: 185,
    starCount: 950,
  },
  high: {
    dpr: [1, 2],
    shadows: true,
    antialias: true,
    snowCount: 900,
    houseRadius: 56,
    nameboardRadius: 42,
    nameboardLimit: 22,
    npcRenderRadius: 85,
    treeScaleFactor: 1,
    farClip: 240,
    fogNear: 80,
    fogFar: 215,
    starCount: 1400,
  },
};

export const WORLD_CONFIG = {
  plazaRadius: 20,
  worldBounds: {
    minX: -340,
    maxX: 315,
    minZ: -185,
    maxZ: 270,
  },
  plotSize: 11,
  compoundHalfSize: 4.6,
  houseHalfWidth: 3.4,
  houseHalfDepth: 3.2,
  playerRadius: 0.48,
  walkSpeed: 7.8,
  runSpeed: 12.2,
  acceleration: 28,
  deceleration: 22,
  jumpVelocity: 7.4,
  gravity: 21,
} as const;

export const CAMERA_CONFIG = {
  offsetX: 14,
  offsetY: 16,
  offsetZ: 14,
  minZoom: 0.65,
  maxZoom: 1.75,
  defaultZoom: 1.0,
  followSmoothing: 7.5,
  fov: 42,
  thirdPerson: {
    defaultDistance: 5.5,
    defaultHeight: 2.8,
    minDistance: 2.2,
    shoulderOffset: 0.9,
    lookHeightOffset: 1.35,
    defaultTransitionDuration: 0.55,
  },
} as const;

export const INTERACTION_CONFIG = {
  /** Extra distance beyond interactionRadius required to exit third-person mode */
  hysteresisMargin: 1.5,
  /** Minimum seconds between automatic camera mode switches */
  switchCooldownSeconds: 0.65,
} as const;

export const DEFAULT_AVATAR_APPEARANCE: AvatarAppearance = {
  outfitId: 'cozy-explorer',
  bodyColor: '#c62828',
  hatStyle: 'santa',
  scarfColor: '#ffd54f',
  skinTone: '#f7d5ba',
};

export function detectDefaultQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'medium';
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  // Default mobile/touch devices to ultra-smooth Low preset (user can raise anytime in Menu)
  if (isTouch) return 'low';
  return 'medium';
}
