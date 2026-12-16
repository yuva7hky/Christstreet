import { CAMERA_CONFIG } from '../../config/gameConfig';
import type { CameraBasis, InteractableTarget } from '../../types/game';
import type { WorldColliders } from '../physics/collision';
import { PHASE1_BOUNDS } from '../physics/movement';

export interface CameraTargetState {
  targetX: number;
  targetZ: number;
  zoom: number;
  focusOverride: { x: number; z: number } | null;
}

export interface DynamicCameraState {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  zoom: number;
  yawOffset: number;
  pitchOffset: number;
  focusOverride: { x: number; z: number } | null;
}

export function clampPitchOffset(pitch: number): number {
  return Math.max(-0.35, Math.min(0.45, pitch));
}

/**
 * Clamps camera zoom within configured desktop & mobile limits.
 */
export function clampZoom(zoom: number): number {
  return Math.max(CAMERA_CONFIG.minZoom, Math.min(CAMERA_CONFIG.maxZoom, zoom));
}

/**
 * Clamps camera look-at target inside world boundaries so the player never stares into empty void.
 */
export function clampCameraTarget(x: number, z: number): { x: number; z: number } {
  const pad = 4;
  return {
    x: Math.max(PHASE1_BOUNDS.minX + pad, Math.min(PHASE1_BOUNDS.maxX - pad, x)),
    z: Math.max(PHASE1_BOUNDS.minZ + pad, Math.min(PHASE1_BOUNDS.maxZ - pad, z)),
  };
}

/**
 * Computes damped isometric camera position and lookAt target.
 */
export function stepCameraFollow(
  camState: CameraTargetState,
  playerX: number,
  playerZ: number,
  dt: number
): { camX: number; camY: number; camZ: number; lookX: number; lookZ: number } {
  const clampedDt = Math.min(dt, 0.05);
  const desired = camState.focusOverride ?? { x: playerX, z: playerZ };
  const bounded = clampCameraTarget(desired.x, desired.z);

  const alpha = 1 - Math.exp(-CAMERA_CONFIG.followSmoothing * clampedDt);
  camState.targetX += (bounded.x - camState.targetX) * alpha;
  camState.targetZ += (bounded.z - camState.targetZ) * alpha;

  const invZoom = 1 / camState.zoom;
  return {
    camX: camState.targetX + CAMERA_CONFIG.offsetX * invZoom,
    camY: CAMERA_CONFIG.offsetY * invZoom,
    camZ: camState.targetZ + CAMERA_CONFIG.offsetZ * invZoom,
    lookX: camState.targetX,
    lookZ: camState.targetZ,
  };
}

/**
 * Computes earliest ray intersection fraction t in [0, 1] against a 2D padded AABB.
 */
function rayIntersectBox2D(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number
): number | null {
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ox < minX || ox > maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - ox) * invD;
    let t2 = (maxX - ox) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (oz < minZ || oz > maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - oz) * invD;
    let t2 = (maxZ - oz) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= 1 ? tmin : null;
}

/**
 * Prevents the third-person camera from clipping into buildings, trees, or props.
 */
export function resolveCameraObstructions(
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  desiredX: number,
  desiredY: number,
  desiredZ: number,
  obstacles: WorldColliders
): { x: number; y: number; z: number } {
  const dx = desiredX - anchorX;
  const dy = desiredY - anchorY;
  const dz = desiredZ - anchorZ;
  const camPad = 0.55;

  let minT = 1;

  for (let i = 0; i < obstacles.boxes.length; i++) {
    const b = obstacles.boxes[i];
    const hitT = rayIntersectBox2D(
      anchorX,
      anchorZ,
      dx,
      dz,
      b.minX - camPad,
      b.maxX + camPad,
      b.minZ - camPad,
      b.maxZ + camPad
    );
    if (hitT !== null && hitT < minT) {
      minT = hitT;
    }
  }

  const segLenSq = dx * dx + dz * dz;
  if (segLenSq > 1e-6) {
    for (let i = 0; i < obstacles.circles.length; i++) {
      const c = obstacles.circles[i];
      const r = c.radius + camPad;
      const fx = anchorX - c.x;
      const fz = anchorZ - c.z;
      const b = 2 * (fx * dx + fz * dz);
      const cVal = fx * fx + fz * fz - r * r;
      const disc = b * b - 4 * segLenSq * cVal;
      if (disc >= 0) {
        const sqrtDisc = Math.sqrt(disc);
        const t1 = (-b - sqrtDisc) / (2 * segLenSq);
        if (t1 >= 0 && t1 <= 1 && t1 < minT) {
          minT = t1;
        }
      }
    }
  }

  if (minT < 1) {
    // Keep camera strictly on the unobstructed side of the hit (never exceed minT)
    const safeT = Math.max(0.02, minT - 0.03);
    const liftY = (1 - safeT) * 1.8;
    return {
      x: anchorX + dx * safeT,
      y: Math.max(2.2, anchorY + dy * safeT + liftY),
      z: anchorZ + dz * safeT,
    };
  }

  return {
    x: desiredX,
    y: Math.max(1.8, desiredY),
    z: desiredZ,
  };
}

/**
 * Advances the dual-mode camera smoothly toward either:
 * - Mode 1: Isometric Bird's-Eye Exploration
 * - Mode 2: Third-Person Interaction framing player + target
 * Also updates `basisOut` so movement stays camera-relative across transitions.
 */
export function stepDynamicCamera(
  camState: DynamicCameraState,
  player: { x: number; y: number; z: number; rotY: number },
  interactionTarget: InteractableTarget | null,
  obstacles: WorldColliders,
  dt: number,
  basisOut?: CameraBasis,
  isRidingBike = false
): void {
  const clampedDt = Math.min(dt, 0.05);

  let desiredCamX: number;
  let desiredCamY: number;
  let desiredCamZ: number;
  let desiredLookX: number;
  let desiredLookY: number;
  let desiredLookZ: number;
  let smoothingSpeed: number;

  if (isRidingBike && !camState.focusOverride) {
    // MODE 2 (Riding): Third-Person Chase Camera with 360° Free-Look Orbit
    const cosY = Math.cos(camState.yawOffset);
    const sinY = Math.sin(camState.yawOffset);
    const baseDirX = Math.sin(player.rotY);
    const baseDirZ = Math.cos(player.rotY);
    const dirX = baseDirX * cosY - baseDirZ * sinY;
    const dirZ = baseDirX * sinY + baseDirZ * cosY;

    const camDist = 6.2;
    const camHeight = Math.max(1.7, Math.min(6.4, 2.9 + camState.pitchOffset * 4.2));

    const rawCamX = player.x - dirX * camDist;
    const rawCamY = player.y + camHeight;
    const rawCamZ = player.z - dirZ * camDist;

    const resolved = resolveCameraObstructions(
      player.x,
      player.y + 1.4,
      player.z,
      rawCamX,
      rawCamY,
      rawCamZ,
      obstacles
    );

    desiredCamX = resolved.x;
    desiredCamY = resolved.y;
    desiredCamZ = resolved.z;

    desiredLookX = player.x + dirX * 3.5;
    desiredLookY = player.y + 1.3;
    desiredLookZ = player.z + dirZ * 3.5;
    smoothingSpeed = 5.4;
  } else if (interactionTarget && !camState.focusOverride) {
    // MODE 2: Third-Person Interaction Camera with touch-orbit adjustment
    const dx = interactionTarget.x - player.x;
    const dz = interactionTarget.z - player.z;
    const distXZ = Math.hypot(dx, dz);

    let baseDirX: number;
    let baseDirZ: number;
    if (distXZ > 0.25) {
      baseDirX = dx / distXZ;
      baseDirZ = dz / distXZ;
    } else {
      baseDirX = Math.sin(player.rotY);
      baseDirZ = Math.cos(player.rotY);
    }

    const cosY = Math.cos(camState.yawOffset);
    const sinY = Math.sin(camState.yawOffset);
    const dirX = baseDirX * cosY - baseDirZ * sinY;
    const dirZ = baseDirX * sinY + baseDirZ * cosY;

    const rightX = -dirZ;
    const rightZ = dirX;

    const camDist = interactionTarget.cameraDistance;
    const camHeight = Math.max(
      1.7,
      Math.min(6.5, interactionTarget.cameraHeight + camState.pitchOffset * 3.5)
    );
    const shoulder = CAMERA_CONFIG.thirdPerson.shoulderOffset;

    const rawCamX = player.x - dirX * camDist + rightX * shoulder;
    const rawCamY = player.y + camHeight;
    const rawCamZ = player.z - dirZ * camDist + rightZ * shoulder;

    const resolved = resolveCameraObstructions(
      player.x,
      player.y + CAMERA_CONFIG.thirdPerson.lookHeightOffset,
      player.z,
      rawCamX,
      rawCamY,
      rawCamZ,
      obstacles
    );

    desiredCamX = resolved.x;
    desiredCamY = resolved.y;
    desiredCamZ = resolved.z;

    desiredLookX = player.x * 0.45 + interactionTarget.x * 0.55;
    desiredLookY =
      (player.y + CAMERA_CONFIG.thirdPerson.lookHeightOffset) * 0.55 +
      interactionTarget.y * 0.45;
    desiredLookZ = player.z * 0.45 + interactionTarget.z * 0.55;

    const duration = Math.max(0.25, interactionTarget.transitionDuration);
    smoothingSpeed = 4.2 / duration;
  } else {
    // MODE 1: Isometric / Orbit Exploration Camera (360° Free-Look Swipe + Zoom)
    const focus = camState.focusOverride ?? { x: player.x, z: player.z };
    const bounded = clampCameraTarget(focus.x, focus.z);
    const invZoom = 1 / camState.zoom;

    const cosY = Math.cos(camState.yawOffset);
    const sinY = Math.sin(camState.yawOffset);
    const baseX = CAMERA_CONFIG.offsetX * invZoom;
    const baseZ = CAMERA_CONFIG.offsetZ * invZoom;
    const rotX = baseX * cosY + baseZ * sinY;
    const rotZ = -baseX * sinY + baseZ * cosY;
    const camY = Math.max(5.5, CAMERA_CONFIG.offsetY * invZoom * (1 + camState.pitchOffset));

    desiredLookX = bounded.x;
    desiredLookY = 0.8;
    desiredLookZ = bounded.z;

    desiredCamX = bounded.x + rotX;
    desiredCamY = camY;
    desiredCamZ = bounded.z + rotZ;
    smoothingSpeed = CAMERA_CONFIG.followSmoothing;
  }

  const alpha = 1 - Math.exp(-smoothingSpeed * clampedDt);
  camState.camX += (desiredCamX - camState.camX) * alpha;
  camState.camY += (desiredCamY - camState.camY) * alpha;
  camState.camZ += (desiredCamZ - camState.camZ) * alpha;

  camState.lookX += (desiredLookX - camState.lookX) * alpha;
  camState.lookY += (desiredLookY - camState.lookY) * alpha;
  camState.lookZ += (desiredLookZ - camState.lookZ) * alpha;

  if (basisOut) {
    const fx = camState.lookX - camState.camX;
    const fz = camState.lookZ - camState.camZ;
    const len = Math.hypot(fx, fz);
    if (len > 1e-4) {
      const nfx = fx / len;
      const nfz = fz / len;
      basisOut.forwardX = nfx;
      basisOut.forwardZ = nfz;
      basisOut.rightX = -nfz;
      basisOut.rightZ = nfx;
    }
  }
}
