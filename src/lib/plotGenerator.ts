import { WORLD_CONFIG } from '../config/gameConfig';
import {
  HOUSE_CATALOG,
  HOUSE_TYPES_BY_NEIGHBOURHOOD,
} from '../data/houseCatalog';
import type {
  HouseStyle,
  HouseTypeId,
  NeighbourhoodId,
  PlotAssignment,
  RowHouseRole,
} from '../types/game';

const TRIM_PALETTE = ['#ffd54f', '#2e7d32', '#d32f2f', '#ffffff'] as const;
const DOOR_PALETTE = ['#6d4c41', '#b71c1c', '#1b5e20', '#ffb300'] as const;
const LIGHT_PALETTE = ['#ffd54f', '#ff8a65', '#80deea', '#f48fb1'] as const;

const NEIGHBOURHOOD_ORDER: ReadonlyArray<NeighbourhoodId> = [
  'christmas_village_street',
  'gingerbread_lane',
  'elf_mushroom_street',
  'frost_crescent',
];

const NEIGHBOURHOOD_PREFIX: Record<NeighbourhoodId, string> = {
  christmas_village_street: 'CV',
  gingerbread_lane: 'GB',
  elf_mushroom_street: 'EM',
  frost_crescent: 'FC',
};

/**
 * Computes deterministic house style metadata matching the assigned house GLB type.
 */
export function getDeterministicHouseStyle(
  plotIndex: number,
  houseType: HouseTypeId
): HouseStyle {
  const safe = Math.abs(Math.floor(plotIndex));
  const spec = HOUSE_CATALOG[houseType];
  return {
    wallColor: spec.proxyWallColor,
    roofColor: spec.proxyRoofColor,
    trimColor: TRIM_PALETTE[(safe * 5 + 2) % TRIM_PALETTE.length],
    doorColor: DOOR_PALETTE[(safe * 7 + 3) % DOOR_PALETTE.length],
    lightAccent: LIGHT_PALETTE[(safe * 11 + 1) % LIGHT_PALETTE.length],
    variant: (safe % 3) as 0 | 1 | 2,
  };
}

function getHouseTypeForSlot(
  neighbourhoodId: NeighbourhoodId,
  localIndex: number
): { houseType: HouseTypeId; rowHouseRole?: RowHouseRole } {
  if (neighbourhoodId === 'gingerbread_lane') {
    // Every 3-column block has 6 rows -> 18 slots per block.
    // Assign the first 6 slots (row 0 & row 1 = 2 triplets) per block as 3-house `row-houses`!
    const inBlock18 = localIndex % 18;
    if (inBlock18 < 6) {
      const colInTriplet = inBlock18 % 3;
      const role: RowHouseRole =
        colInTriplet === 0 ? 'left' : colInTriplet === 1 ? 'center' : 'right';
      return { houseType: 'row-houses', rowHouseRole: role };
    }
    const singlePool = HOUSE_TYPES_BY_NEIGHBOURHOOD.gingerbread_lane;
    // Keep heavy 800k-tri model slightly rarer (~1/6) for great FPS
    const pick =
      inBlock18 % 6 === 5 ? singlePool[2] : singlePool[inBlock18 % 2];
    return { houseType: pick };
  }

  const pool = HOUSE_TYPES_BY_NEIGHBOURHOOD[neighbourhoodId];
  if (neighbourhoodId === 'elf_mushroom_street') {
    // Keep heavy 800k-tri mushroom-house at ~1/5 frequency
    const pick = localIndex % 5 === 4 ? pool[2] : pool[localIndex % 2];
    return { houseType: pick };
  }

  return { houseType: pool[localIndex % pool.length] };
}

/**
 * Deterministically maps a permanent `plotIndex` to a themed open-world street slot.
 *
 * Layout guarantees:
 * - Zero overlap across Central Plaza ([-20, 20]^2), South Public District ([-40, 40] x [20, 102]),
 *   and all 4 themed residential districts.
 * - 11x11 plot pitch with 9.2x9.2 walled compounds and 10-unit main & cross streets.
 * - `row-houses` occupies 3 adjacent plots along Gingerbread Lane (3 residents per Row-House).
 */
export function generatePlotAssignment(plotIndex: number): PlotAssignment {
  if (!Number.isInteger(plotIndex) || plotIndex < 0) {
    throw new Error(`Invalid plotIndex: ${plotIndex}. Must be a non-negative integer.`);
  }

  const neighbourhoodId = NEIGHBOURHOOD_ORDER[plotIndex % 4];
  const localIndex = Math.floor(plotIndex / 4);
  const plotId = `${NEIGHBOURHOOD_PREFIX[neighbourhoodId]}-${String(localIndex + 1).padStart(3, '0')}`;
  const { houseType, rowHouseRole } = getHouseTypeForSlot(neighbourhoodId, localIndex);

  let plotX = 0;
  let plotZ = 0;
  let facingYaw = 0;

  if (neighbourhoodId === 'christmas_village_street') {
    // North sector: z <= -24, x in [-72, 72]
    const colsPerRow = 12;
    const plotsPerTier = colsPerRow * 2;
    const tier = Math.floor(localIndex / plotsPerTier);
    const inTier = localIndex % plotsPerTier;
    const rowInTier = Math.floor(inTier / colsPerRow);
    const colOrderIndex = inTier % colsPerRow;

    const colPair = Math.floor(colOrderIndex / 2);
    const sideSign = colOrderIndex % 2 === 0 ? -1 : 1;
    plotX = sideSign * (11.5 + colPair * WORLD_CONFIG.plotSize);

    const tierBaseZ = -29.5 - tier * 32;
    plotZ = rowInTier === 0 ? tierBaseZ : tierBaseZ - WORLD_CONFIG.plotSize;
    facingYaw = rowInTier === 0 ? 0 : Math.PI;
  } else if (neighbourhoodId === 'frost_crescent') {
    // South sector: z >= 106, x in [-72, 72]
    const colsPerRow = 12;
    const plotsPerTier = colsPerRow * 2;
    const tier = Math.floor(localIndex / plotsPerTier);
    const inTier = localIndex % plotsPerTier;
    const rowInTier = Math.floor(inTier / colsPerRow);
    const colOrderIndex = inTier % colsPerRow;

    const colPair = Math.floor(colOrderIndex / 2);
    const sideSign = colOrderIndex % 2 === 0 ? -1 : 1;
    plotX = sideSign * (11.5 + colPair * WORLD_CONFIG.plotSize);

    const tierBaseZ = 111.5 + tier * 32;
    plotZ = rowInTier === 0 ? tierBaseZ : tierBaseZ + WORLD_CONFIG.plotSize;
    facingYaw = rowInTier === 0 ? Math.PI : 0;
  } else if (neighbourhoodId === 'elf_mushroom_street') {
    // West sector: x <= -45, z in [-17, 79], 6 Z-rows, 2 X-cols per 32-unit tier
    const rowConfigs: ReadonlyArray<{ z: number; yaw: number }> = [
      { z: -11.5, yaw: 0 },
      { z: 11.5, yaw: Math.PI },
      { z: 22.5, yaw: 0 },
      { z: 42.5, yaw: Math.PI },
      { z: 53.5, yaw: 0 },
      { z: 73.5, yaw: Math.PI },
    ];
    const rowsCount = rowConfigs.length;
    const plotsPerTier = rowsCount * 2;
    const tier = Math.floor(localIndex / plotsPerTier);
    const inTier = localIndex % plotsPerTier;
    const colInTier = Math.floor(inTier / rowsCount);
    const rowIdx = inTier % rowsCount;

    plotX = -(50.5 + tier * 32 + colInTier * WORLD_CONFIG.plotSize);
    plotZ = rowConfigs[rowIdx].z;
    facingYaw = rowConfigs[rowIdx].yaw;
  } else {
    // East sector (gingerbread_lane): x >= +45, z in [-17, 79], 6 Z-rows, 3 X-cols per 43-unit tier
    // Organized in 3-col triplets so Row-Houses sit seamlessly on cols 0, 1, 2 of a row!
    const rowConfigs: ReadonlyArray<{ z: number; yaw: number }> = [
      { z: -11.5, yaw: 0 },
      { z: 11.5, yaw: Math.PI },
      { z: 22.5, yaw: 0 },
      { z: 42.5, yaw: Math.PI },
      { z: 53.5, yaw: 0 },
      { z: 73.5, yaw: Math.PI },
    ];
    const rowsCount = rowConfigs.length;
    const colsPerBlock = 3;
    const plotsPerBlock = rowsCount * colsPerBlock; // 18
    const blockIdx = Math.floor(localIndex / plotsPerBlock);
    const inBlock = localIndex % plotsPerBlock;
    const rowIdx = Math.floor(inBlock / colsPerBlock);
    const colInBlock = inBlock % colsPerBlock;

    plotX = 50.5 + blockIdx * 43 + colInBlock * WORLD_CONFIG.plotSize;
    plotZ = rowConfigs[rowIdx].z;
    facingYaw = rowConfigs[rowIdx].yaw;
  }

  // Spawn inside front yard compound wall (3.0 units forward from plot center, gate at 4.6)
  const spawnOffset = 3.0;
  const spawnX = plotX + Math.sin(facingYaw) * spawnOffset;
  const spawnZ = plotZ + Math.cos(facingYaw) * spawnOffset;

  return {
    plotIndex,
    plotId,
    neighbourhoodId,
    houseType,
    rowHouseRole,
    plotX,
    plotZ,
    facingYaw,
    spawnX,
    spawnZ,
    houseStyle: getDeterministicHouseStyle(plotIndex, houseType),
  };
}

export function generatePlotBatch(count: number, startIndex = 0): PlotAssignment[] {
  const plots: PlotAssignment[] = [];
  for (let i = 0; i < count; i++) {
    plots.push(generatePlotAssignment(startIndex + i));
  }
  return plots;
}
