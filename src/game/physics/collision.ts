import { WORLD_CONFIG } from '../../config/gameConfig';
import {
  STATIC_BOX_COLLIDERS,
  STATIC_CIRCLE_COLLIDERS,
} from '../../data/worldLocations';
import type {
  ColliderBox,
  ColliderCircle,
  SampleResidentHouse,
} from '../../types/game';

export interface WorldColliders {
  boxes: ColliderBox[];
  circles: ColliderCircle[];
}

function rotateLocalBox(
  id: string,
  plotX: number,
  plotZ: number,
  facingYaw: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): ColliderBox {
  const cos = Math.round(Math.cos(facingYaw));
  if (cos < 0) {
    return {
      id,
      minX: plotX - maxX,
      maxX: plotX - minX,
      minZ: plotZ - maxZ,
      maxZ: plotZ - minZ,
    };
  }
  return {
    id,
    minX: plotX + minX,
    maxX: plotX + maxX,
    minZ: plotZ + minZ,
    maxZ: plotZ + maxZ,
  };
}

/**
 * Builds static landmark + all 419 residential house/compound wall colliders with open front gates.
 */
export function buildWorldColliders(houses: SampleResidentHouse[]): WorldColliders {
  const boxes: ColliderBox[] = [...STATIC_BOX_COLLIDERS];
  const circles: ColliderCircle[] = [...STATIC_CIRCLE_COLLIDERS];

  const cHalf = WORLD_CONFIG.compoundHalfSize; // 4.6
  const wallThick = 0.24;

  for (const h of houses) {
    const { plotX, plotZ, facingYaw, plotId } = h.plot;

    // House footprint inside back of compound
    boxes.push(
      rotateLocalBox(
        `house-${plotId}`,
        plotX,
        plotZ,
        facingYaw,
        -3.2,
        3.2,
        -3.6,
        1.2
      )
    );

    // Back compound wall
    boxes.push(
      rotateLocalBox(
        `wall-back-${plotId}`,
        plotX,
        plotZ,
        facingYaw,
        -cHalf,
        cHalf,
        -cHalf - wallThick,
        -cHalf + wallThick
      )
    );

    // Left & Right compound walls
    boxes.push(
      rotateLocalBox(
        `wall-left-${plotId}`,
        plotX,
        plotZ,
        facingYaw,
        -cHalf - wallThick,
        -cHalf + wallThick,
        -cHalf,
        cHalf
      )
    );
    boxes.push(
      rotateLocalBox(
        `wall-right-${plotId}`,
        plotX,
        plotZ,
        facingYaw,
        cHalf - wallThick,
        cHalf + wallThick,
        -cHalf,
        cHalf
      )
    );

    // Front wall left & right segments leaving center gate [-1.35, 1.35] open
    boxes.push(
      rotateLocalBox(
        `wall-front-l-${plotId}`,
        plotX,
        plotZ,
        facingYaw,
        -cHalf,
        -1.35,
        cHalf - wallThick,
        cHalf + wallThick
      )
    );
    boxes.push(
      rotateLocalBox(
        `wall-front-r-${plotId}`,
        plotX,
        plotZ,
        facingYaw,
        1.35,
        cHalf,
        cHalf - wallThick,
        cHalf + wallThick
      )
    );
  }

  return { boxes, circles };
}

/**
 * Builds tall obstacle colliders used by the third-person camera to avoid clipping
 * through houses, high workshop walls, landmarks, and trees.
 */
export function buildCameraObstacles(houses: SampleResidentHouse[]): WorldColliders {
  const boxes: ColliderBox[] = STATIC_BOX_COLLIDERS.filter(
    (b) => !b.id.startsWith('bench-')
  );
  const circles: ColliderCircle[] = [...STATIC_CIRCLE_COLLIDERS];

  for (const h of houses) {
    const { plotX, plotZ, facingYaw, plotId } = h.plot;
    boxes.push(
      rotateLocalBox(
        `cam-house-${plotId}`,
        plotX,
        plotZ,
        facingYaw,
        -3.2,
        3.2,
        -3.6,
        1.2
      )
    );
  }

  return { boxes, circles };
}

/**
 * Resolves 2D circle-vs-AABB and circle-vs-circle collisions with fast AABB broadphase.
 */
export function resolveWorldCollision(
  x: number,
  z: number,
  radius: number,
  colliders: WorldColliders,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.boxes.length; i++) {
      const b = colliders.boxes[i];
      if (
        px < b.minX - radius ||
        px > b.maxX + radius ||
        pz < b.minZ - radius ||
        pz > b.maxZ + radius
      ) {
        continue;
      }

      const closestX = px < b.minX ? b.minX : px > b.maxX ? b.maxX : px;
      const closestZ = pz < b.minZ ? b.minZ : pz > b.maxZ ? b.maxZ : pz;
      const dx = px - closestX;
      const dz = pz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = radius - dist;
          px += (dx / dist) * overlap;
          pz += (dz / dist) * overlap;
        } else {
          const leftPen = Math.abs(px - b.minX);
          const rightPen = Math.abs(b.maxX - px);
          const topPen = Math.abs(pz - b.minZ);
          const bottomPen = Math.abs(b.maxZ - pz);
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) px = b.minX - radius;
          else if (minPen === rightPen) px = b.maxX + radius;
          else if (minPen === topPen) pz = b.minZ - radius;
          else pz = b.maxZ + radius;
        }
      }
    }

    for (let i = 0; i < colliders.circles.length; i++) {
      const c = colliders.circles[i];
      const minDist = radius + c.radius;
      const dx = px - c.x;
      const dz = pz - c.z;
      if (Math.abs(dx) > minDist || Math.abs(dz) > minDist) continue;
      const distSq = dx * dx + dz * dz;

      if (distSq < minDist * minDist) {
        if (distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const overlap = minDist - dist;
          px += (dx / dist) * overlap;
          pz += (dz / dist) * overlap;
        } else {
          pz += minDist;
        }
      }
    }
  }

  if (px < bounds.minX) px = bounds.minX;
  if (px > bounds.maxX) px = bounds.maxX;
  if (pz < bounds.minZ) pz = bounds.minZ;
  if (pz > bounds.maxZ) pz = bounds.maxZ;

  return { x: px, z: pz };
}
