import { WORLD_CONFIG } from '../../config/gameConfig';
import type { CameraBasis, PlayerRuntimeState } from '../../types/game';
import { resolveWorldCollision, type WorldColliders } from './collision';
import { getGroundSurfaceAt } from './ground';

export interface BikeSteerInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
}

export interface MovementInput {
  moveX: number;
  moveY: number;
  sprint: boolean;
  jumpPressed: boolean;
  cameraBasis?: CameraBasis;
  ridingSpeed?: number | null;
  bikeSteer?: BikeSteerInput;
  speedMultiplier?: number;
}

const INV_SQRT2 = Math.SQRT1_2;

export const DEFAULT_ISOMETRIC_BASIS: CameraBasis = {
  forwardX: -INV_SQRT2,
  forwardZ: -INV_SQRT2,
  rightX: INV_SQRT2,
  rightZ: -INV_SQRT2,
};

export const PHASE1_BOUNDS = {
  minX: -340,
  maxX: 315,
  minZ: -185,
  maxZ: 270,
};

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, factor);
}

/**
 * Advances local player physics across snow, asphalt roads, raised sidewalks, ice rink, and bikes.
 */
export function stepPlayerMovement(
  state: PlayerRuntimeState,
  input: MovementInput,
  colliders: WorldColliders,
  dt: number
): void {
  const clampedDt = Math.min(dt, 0.05);

  let ix = input.moveX;
  let iy = input.moveY;
  const inputLenSq = ix * ix + iy * iy;
  if (inputLenSq > 1) {
    const invLen = 1 / Math.sqrt(inputLenSq);
    ix *= invLen;
    iy *= invLen;
  }

  const basis = input.cameraBasis ?? DEFAULT_ISOMETRIC_BASIS;
  const steer = input.bikeSteer;
  const usingMobileSteer =
    Boolean(input.ridingSpeed && steer && (steer.forward || steer.backward || steer.left || steer.right));

  let worldDirX = ix * basis.rightX + iy * basis.forwardX;
  let worldDirZ = ix * basis.rightZ + iy * basis.forwardZ;
  let isMoving = inputLenSq > 0.01;

  let turnSpeedFactor = 1.0;

  if (usingMobileSteer && steer) {
    const turnRate = 1.45;
    if (steer.left) state.rotY += turnRate * clampedDt;
    if (steer.right) state.rotY -= turnRate * clampedDt;

    const throttle = (steer.forward ? 1 : 0) - (steer.backward ? 0.6 : 0);
    if (steer.left || steer.right) turnSpeedFactor = 0.72;
    isMoving = throttle !== 0;
    worldDirX = Math.sin(state.rotY) * throttle;
    worldDirZ = Math.cos(state.rotY) * throttle;
  }

  const { surface } = getGroundSurfaceAt(state.x, state.z);
  const isIce = surface === 'ice';
  const isRiding = Boolean(input.ridingSpeed && input.ridingSpeed > 0);

  if (isRiding && !usingMobileSteer && isMoving) {
    const targetYaw = Math.atan2(worldDirX, worldDirZ);
    const yawDiff = Math.abs(
      ((targetYaw - state.rotY + Math.PI) % (Math.PI * 2)) - Math.PI
    );
    if (yawDiff > 0.45) {
      turnSpeedFactor = 0.74;
    }
  }

  let maxSpeed: number = input.sprint ? WORLD_CONFIG.runSpeed : WORLD_CONFIG.walkSpeed;
  if (isRiding && input.ridingSpeed) {
    maxSpeed = input.ridingSpeed * turnSpeedFactor * (input.speedMultiplier ?? 1);
  } else if (isIce) {
    maxSpeed = input.sprint ? 12.8 : 9.8;
  } else if (input.speedMultiplier !== undefined) {
    maxSpeed *= input.speedMultiplier;
  }

  const targetVx = worldDirX * maxSpeed;
  const targetVz = worldDirZ * maxSpeed;

  const accelRate = isIce
    ? 6.5
    : isMoving
      ? WORLD_CONFIG.acceleration
      : WORLD_CONFIG.deceleration;
  const decelRate = isIce ? 2.4 : accelRate;
  const blend = Math.min(1, (isMoving ? accelRate : decelRate) * clampedDt);

  state.vx += (targetVx - state.vx) * blend;
  state.vz += (targetVz - state.vz) * blend;

  if (!isMoving && Math.hypot(state.vx, state.vz) < 0.05) {
    state.vx = 0;
    state.vz = 0;
  }

  // Jump impulse (disabled while riding a vehicle)
  if (input.jumpPressed && state.grounded && !isRiding) {
    state.vy = WORLD_CONFIG.jumpVelocity;
    state.grounded = false;
    state.emoteKind = null;
    state.emoteTimer = 0;
  }

  // Horizontal integration + collision pushout
  const nextX = state.x + state.vx * clampedDt;
  const nextZ = state.z + state.vz * clampedDt;
  const resolved = resolveWorldCollision(
    nextX,
    nextZ,
    WORLD_CONFIG.playerRadius,
    colliders,
    PHASE1_BOUNDS
  );
  state.x = resolved.x;
  state.z = resolved.z;

  const targetGroundY = getGroundSurfaceAt(state.x, state.z).groundY;

  // Vertical elevation tracking (keeps feet cleanly above road asphalt & sidewalk curbs)
  if (!state.grounded || state.y > targetGroundY + 0.02) {
    state.vy -= WORLD_CONFIG.gravity * clampedDt;
    state.y += state.vy * clampedDt;
    if (state.y <= targetGroundY) {
      state.y = targetGroundY;
      state.vy = 0;
      state.grounded = true;
    }
  } else {
    state.y += (targetGroundY - state.y) * Math.min(1, clampedDt * 22);
    state.vy = 0;
    state.grounded = true;
  }

  const horizontalSpeed = Math.hypot(state.vx, state.vz);
  if (horizontalSpeed > 0.25 && !usingMobileSteer) {
    const targetYaw = Math.atan2(state.vx, state.vz);
    const turnResponsiveness = isRiding ? 4.2 : 12;
    state.rotY = lerpAngle(state.rotY, targetYaw, clampedDt * turnResponsiveness);
    state.emoteKind = null;
    state.emoteTimer = 0;
  }

  if (state.emoteKind && state.emoteTimer > 0) {
    state.emoteTimer = Math.max(0, state.emoteTimer - clampedDt);
    if (state.emoteTimer === 0) {
      state.emoteKind = null;
    }
  }

  if (isRiding) {
    state.anim = 'sit';
  } else if (!state.grounded) {
    state.anim = 'jump';
  } else if (horizontalSpeed > 0.35) {
    if (isIce) {
      state.anim = 'run';
    } else {
      state.anim =
        input.sprint && horizontalSpeed > WORLD_CONFIG.walkSpeed * 0.9 ? 'run' : 'walk';
    }
  } else if (state.emoteKind) {
    state.anim = state.emoteKind;
  } else {
    state.anim = 'idle';
  }
}
