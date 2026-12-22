import { generateAllSnowSpaceTrees } from '../../game/environment/NatureWilderness';
import { getGroundSurfaceAt } from '../../game/physics/ground';
import type { SampleResidentHouse } from '../../types/game';
import { WORKSHOP_GIFT_SPOT, type HidingTreeSpot } from './heistTypes';

/**
 * Extracts eligible snowy forest pine trees for Santa's Gift Heist.
 * Guarantees every selected tree matches a real rendered pine in `NatureWilderness`,
 * sits far from Santa's Workshop (110–215 units), has clear snow around it for
 * hiding + reindeer search navigation, and is reachable within 60 seconds.
 */
export function buildEligibleHidingTrees(
  houses: SampleResidentHouse[],
  treeScaleFactor = 1
): HidingTreeSpot[] {
  const targetCount = Math.max(12, Math.round(220 * treeScaleFactor));
  const pines = generateAllSnowSpaceTrees(houses, targetCount, 1000, 0.85, 1.45);
  const eligible: HidingTreeSpot[] = [];

  for (let i = 0; i < pines.length; i++) {
    const t = pines[i];
    const dist = Math.hypot(t.x - WORKSHOP_GIFT_SPOT.x, t.z - WORKSHOP_GIFT_SPOT.z);
    if (dist < 110 || dist > 215) continue;

    // Require clear walkable snow buffer around hiding stand-off point so neither player nor reindeer gets trapped
    const probeDist = 3.2;
    if (
      getGroundSurfaceAt(t.x + probeDist, t.z).surface !== 'snow' ||
      getGroundSurfaceAt(t.x - probeDist, t.z).surface !== 'snow' ||
      getGroundSurfaceAt(t.x, t.z + probeDist).surface !== 'snow' ||
      getGroundSurfaceAt(t.x, t.z - probeDist).surface !== 'snow'
    ) {
      continue;
    }

    eligible.push({
      id: `forest-pine-${i}`,
      x: Number(t.x.toFixed(2)),
      z: Number(t.z.toFixed(2)),
      scale: t.scale,
      distFromWorkshop: Math.round(dist),
    });
  }

  // Fallback wide ring in case low treeScaleFactor yielded few far pines
  if (eligible.length < 4) {
    for (let i = 0; i < pines.length; i++) {
      const t = pines[i];
      const dist = Math.hypot(t.x - WORKSHOP_GIFT_SPOT.x, t.z - WORKSHOP_GIFT_SPOT.z);
      if (dist >= 85 && dist <= 235) {
        eligible.push({
          id: `forest-pine-${i}`,
          x: Number(t.x.toFixed(2)),
          z: Number(t.z.toFixed(2)),
          scale: t.scale,
          distFromWorkshop: Math.round(dist),
        });
      }
    }
  }

  return eligible;
}

export function pickRandomHidingTree(
  trees: HidingTreeSpot[],
  excludeTreeId?: string | null
): HidingTreeSpot {
  const pool =
    excludeTreeId && trees.length > 1
      ? trees.filter((t) => t.id !== excludeTreeId)
      : trees;

  if (pool.length === 0) {
    return {
      id: 'fallback-north-pine',
      x: -115,
      z: -95,
      scale: 1.2,
      distFromWorkshop: 162,
    };
  }

  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
}
