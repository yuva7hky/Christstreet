export type GroundSurface = 'snow' | 'road' | 'sidewalk' | 'ice';

export interface GroundInfo {
  groundY: number;
  surface: GroundSurface;
}

const NORTH_CROSS_Z = [-51, -83, -115, -147];
const FROST_CROSS_Z = [133, 165, 197, 229];
const WEST_CROSS_X = [-72, -104, -136, -168, -200, -232, -264, -296];
const EAST_CROSS_X = [83, 126, 169, 212, 255];

const ASPHALT_Y = 0.21;
const SIDEWALK_Y = 0.35;
const SNOW_Y = 0.02;
const ICE_Y = 0.22;

function roadBandDistance(coord: number, center: number): number {
  return Math.abs(coord - center);
}

/**
 * Computes exact ground elevation (snow, asphalt road, raised sidewalk platform, or ice rink)
 * so player, NPCs, and bikes never sink into road or curb geometry.
 */
export function getGroundSurfaceAt(x: number, z: number): GroundInfo {
  // 1. Ice Skating Rink surface at (0, 86), ice interior ~ [-9.4..9.4] x [81.2..90.8]
  if (x >= -9.4 && x <= 9.4 && z >= 81.2 && z <= 90.8) {
    return { groundY: ICE_Y, surface: 'ice' };
  }

  // 2. Central Plaza circle (radius 19.5) sits at snow/cobblestone height
  if (x * x + z * z <= 19.5 * 19.5) {
    return { groundY: SNOW_Y, surface: 'snow' };
  }

  let onRoadHalfDist = Infinity;

  // North & South Main Spine (x = 0)
  if ((z <= -19 && z >= -170) || (z >= 19 && z <= 77) || (z >= 94 && z <= 260)) {
    onRoadHalfDist = Math.min(onRoadHalfDist, roadBandDistance(x, 0));
  }

  // East Cafe & Gift Zone road spurs (x = 5..21 at z = 37 & z = 62)
  if (x >= 0 && x <= 21) {
    onRoadHalfDist = Math.min(
      onRoadHalfDist,
      roadBandDistance(z, 37),
      roadBandDistance(z, 62)
    );
  }

  // North & Frost cross-streets (x in [-70, 70])
  if (x >= -70 && x <= 70) {
    for (let i = 0; i < NORTH_CROSS_Z.length; i++) {
      onRoadHalfDist = Math.min(onRoadHalfDist, roadBandDistance(z, NORTH_CROSS_Z[i]));
    }
    for (let i = 0; i < FROST_CROSS_Z.length; i++) {
      onRoadHalfDist = Math.min(onRoadHalfDist, roadBandDistance(z, FROST_CROSS_Z[i]));
    }
  }

  // West Main & Side Streets (x in [-328, -19] / [-328, -42])
  if (x <= -19 && x >= -328) {
    onRoadHalfDist = Math.min(onRoadHalfDist, roadBandDistance(z, 0));
    if (x <= -42) {
      onRoadHalfDist = Math.min(
        onRoadHalfDist,
        roadBandDistance(z, 32),
        roadBandDistance(z, 64)
      );
    }
    if (z >= -16 && z <= 78) {
      for (let i = 0; i < WEST_CROSS_X.length; i++) {
        onRoadHalfDist = Math.min(onRoadHalfDist, roadBandDistance(x, WEST_CROSS_X[i]));
      }
    }
  }

  // East Main & Side Streets (x in [19, 295] / [42, 295])
  if (x >= 19 && x <= 295) {
    onRoadHalfDist = Math.min(onRoadHalfDist, roadBandDistance(z, 0));
    if (x >= 42) {
      onRoadHalfDist = Math.min(
        onRoadHalfDist,
        roadBandDistance(z, 32),
        roadBandDistance(z, 64)
      );
    }
    if (z >= -16 && z <= 78) {
      for (let i = 0; i < EAST_CROSS_X.length; i++) {
        onRoadHalfDist = Math.min(onRoadHalfDist, roadBandDistance(x, EAST_CROSS_X[i]));
      }
    }
  }

  if (onRoadHalfDist <= 3.25) {
    return { groundY: ASPHALT_Y, surface: 'road' };
  }
  if (onRoadHalfDist <= 5.05) {
    return { groundY: SIDEWALK_Y, surface: 'sidewalk' };
  }

  return { groundY: SNOW_Y, surface: 'snow' };
}
