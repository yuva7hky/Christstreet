import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildWorldColliders, resolveWorldCollision, type WorldColliders } from '../../game/physics/collision';
import { getGroundSurfaceAt } from '../../game/physics/ground';
import { PHASE1_BOUNDS } from '../../game/physics/movement';
import type { PlayerRuntimeState, SampleResidentHouse } from '../../types/game';
import {
  claimHeistReward,
  fetchChristCoinsBalance,
  markHeistAttemptFailed,
  startServerHeistAttempt,
} from './coinService';
import {
  HEIST_DURATION_SECONDS,
  HEIST_HEAD_START_SECONDS,
  HEIST_MAX_CHANCES,
  HEIST_RECOVERY_GRACE_SECONDS,
  HEIST_REWARD_COINS,
  RELEASED_REINDEER_HOME,
  SLEIGH_RELEASE_SPOT,
  WORKSHOP_GIFT_SPOT,
  WORKSHOP_SANTA_HOME,
  type HeistPhase,
  type HeistRuntimeState,
  type HidingTreeSpot,
} from './heistTypes';
import { buildEligibleHidingTrees, pickRandomHidingTree } from './hidingTrees';

interface UseSantaHeistOptions {
  residentId: string;
  houses: SampleResidentHouse[];
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  isRidingVehicleRef: React.MutableRefObject<boolean>;
  forceDismountVehicleRef: React.MutableRefObject<() => boolean>;
  teleportPlayer: (x: number, z: number) => void;
  disabled?: boolean;
}

const FEELER_ANGLES = [
  0,
  0.42,
  -0.42,
  0.88,
  -0.88,
  1.38,
  -1.38,
  1.92,
  -1.92,
  2.45,
  -2.45,
];

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, factor);
}

function probeClearanceScore(
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  colliders: WorldColliders
): number {
  // Check both short-range (1.6m) and mid-range (3.8m) feelers so walls are avoided before impact
  const px1 = x + dirX * 1.65;
  const pz1 = z + dirZ * 1.65;
  const res1 = resolveWorldCollision(px1, pz1, 0.72, colliders, PHASE1_BOUNDS);
  const pen1 = Math.hypot(res1.x - px1, res1.z - pz1);

  const px2 = x + dirX * 3.8;
  const pz2 = z + dirZ * 3.8;
  const res2 = resolveWorldCollision(px2, pz2, 0.72, colliders, PHASE1_BOUNDS);
  const pen2 = Math.hypot(res2.x - px2, res2.z - pz2);

  return pen1 * 1.6 + pen2;
}

function stepObstacleAwareMove(
  currX: number,
  currZ: number,
  targetX: number,
  targetZ: number,
  speed: number,
  dt: number,
  colliders: WorldColliders,
  runtime: HeistRuntimeState
): { x: number; z: number; yaw: number; moved: number } {
  // If trapped inside Santa's walled compound (-38..-9, 24..68) while player is outside, steer cleanly out the East Gate (-8.5, 45)
  let navX = targetX;
  let navZ = targetZ;
  const reindeerInsideCompound =
    currX >= -38.5 && currX <= -9.2 && currZ >= 23.8 && currZ <= 68.2;
  const targetOutsideCompound =
    targetX > -8.5 || targetX < -39 || targetZ < 23 || targetZ > 69;

  if (reindeerInsideCompound && targetOutsideCompound) {
    navX = -7.2;
    navZ = 45.0;
  }

  const toX = navX - currX;
  const toZ = navZ - currZ;
  const distToTarget = Math.hypot(toX, toZ);
  if (distToTarget < 0.05) {
    return { x: currX, z: currZ, yaw: runtime.reindeerRotY, moved: 0 };
  }

  const baseAngle = Math.atan2(toX, toZ);
  let bestAngle = baseAngle;
  let bestScore = Infinity;

  for (const offset of FEELER_ANGLES) {
    const candAngle = baseAngle + offset;
    const dx = Math.sin(candAngle);
    const dz = Math.cos(candAngle);
    const pushPenalty = probeClearanceScore(currX, currZ, dx, dz, colliders);
    const anglePenalty = Math.abs(offset) * 0.55;
    // Commit strongly to the active detour side when clearing a wall
    const stuckBias =
      runtime.stuckTimer > 0.2 && Math.sign(offset) === runtime.stuckSteerSign
        ? -1.35
        : 0;
    const score = pushPenalty * 4.8 + anglePenalty + stuckBias;
    if (score < bestScore) {
      bestScore = score;
      bestAngle = candAngle;
    }
  }

  const stepDist = Math.min(distToTarget, speed * dt);
  const rawNextX = currX + Math.sin(bestAngle) * stepDist;
  const rawNextZ = currZ + Math.cos(bestAngle) * stepDist;
  const resolved = resolveWorldCollision(rawNextX, rawNextZ, 0.54, colliders, PHASE1_BOUNDS);
  const moved = Math.hypot(resolved.x - currX, resolved.z - currZ);

  if (moved < stepDist * 0.32) {
    runtime.stuckTimer += dt;
    if (runtime.stuckTimer > 0.95) {
      runtime.stuckSteerSign = runtime.stuckSteerSign === 1 ? -1 : 1;
      runtime.stuckTimer = 0.35;
    }
  } else {
    runtime.stuckTimer = Math.max(0, runtime.stuckTimer - dt * 0.8);
  }

  return {
    x: resolved.x,
    z: resolved.z,
    yaw: moved > 0.01 ? Math.atan2(resolved.x - currX, resolved.z - currZ) : bestAngle,
    moved,
  };
}

function createInitialRuntime(): HeistRuntimeState {
  return {
    phase: 'IDLE',
    santaX: WORKSHOP_SANTA_HOME.x,
    santaZ: WORKSHOP_SANTA_HOME.z,
    santaRotY: WORKSHOP_SANTA_HOME.rotY,
    santaAnim: 'idle',
    santaArrivedAtSleigh: false,
    santaReleaseTimer: 0,
    reindeerX: RELEASED_REINDEER_HOME.x,
    reindeerZ: RELEASED_REINDEER_HOME.z,
    reindeerRotY: RELEASED_REINDEER_HOME.rotY,
    reindeerAnim: 'idle',
    reindeerReleasedFromHarness: false,
    headStartTimer: HEIST_HEAD_START_SECONDS,
    cinematicTimer: 0,
    sequenceElapsed: 0,
    chaseRemaining: HEIST_DURATION_SECONDS,
    chancesLeft: HEIST_MAX_CHANCES,
    catchCooldown: 0,
    recoveryTimer: 0,
    knockbackVx: 0,
    knockbackVz: 0,
    reindeerPauseTimer: 0,
    searchTimer: 0,
    hideHoldTimer: 0,
    stuckTimer: 0,
    stuckSteerSign: 1,
  };
}

/**
 * Manages Game 01: Santa's Gift Heist —
 * Pink Workshop Marker -> Santa Release Sequence -> 3-2-1 Head Start ->
 * 60s Reindeer Chase with 3 Chances, Flat Free-Fire Knockdown & 4.5s Grace Shield ->
 * Random Forest Hiding Tree & +150 ChristCoins Server Validation.
 */
export function useSantaHeistMission({
  residentId,
  houses,
  playerStateRef,
  isRidingVehicleRef,
  forceDismountVehicleRef,
  teleportPlayer,
  disabled = false,
}: UseSantaHeistOptions) {
  const [phase, setPhase] = useState<HeistPhase>('IDLE');
  const [introOpen, setIntroOpen] = useState(false);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(HEIST_DURATION_SECONDS);
  const [headStartDigit, setHeadStartDigit] = useState<number | null>(null);
  const [chancesLeft, setChancesLeft] = useState<number>(HEIST_MAX_CHANCES);
  const [graceSecondsLeft, setGraceSecondsLeft] = useState<number>(0);
  const [isKnockedDown, setIsKnockedDown] = useState<boolean>(false);
  const [failReason, setFailReason] = useState<'timer' | 'chances'>('timer');
  const [nearWorkshopGift, setNearWorkshopGift] = useState(false);
  const [nearHidingTree, setNearHidingTree] = useState(false);
  const [hidingTree, setHidingTree] = useState<HidingTreeSpot | null>(null);
  const [alertBanner, setAlertBanner] = useState<string | null>(null);
  const [coinsBalance, setCoinsBalance] = useState<number>(0);
  const [lastAwardedCoins, setLastAwardedCoins] = useState<number>(0);
  const [rewardStatusNote, setRewardStatusNote] = useState<string | null>(null);

  const runtimeRef = useRef<HeistRuntimeState>(createInitialRuntime());
  const attemptIdRef = useRef<string | null>(null);
  const lastTreeIdRef = useRef<string | null>(null);
  const rewardClaimedRef = useRef<boolean>(false);
  const hidingTreeRef = useRef<HidingTreeSpot | null>(null);
  const isRidingRef = isRidingVehicleRef;
  const forceDismountRef = forceDismountVehicleRef;
  const alertTimerRef = useRef<number | null>(null);

  hidingTreeRef.current = hidingTree;

  const colliders = useMemo(() => buildWorldColliders(houses), [houses]);
  const eligibleTrees = useMemo(() => buildEligibleHidingTrees(houses, 1), [houses]);

  useEffect(() => {
    let active = true;
    fetchChristCoinsBalance(residentId).then((bal) => {
      if (active) setCoinsBalance(bal);
    });
    return () => {
      active = false;
    };
  }, [residentId]);

  const showBanner = useCallback((msg: string, durationMs = 3000) => {
    setAlertBanner(msg);
    if (alertTimerRef.current !== null) {
      window.clearTimeout(alertTimerRef.current);
    }
    alertTimerRef.current = window.setTimeout(() => {
      setAlertBanner(null);
      alertTimerRef.current = null;
    }, durationMs);
  }, []);

  const commitPhase = useCallback((next: HeistPhase) => {
    runtimeRef.current.phase = next;
    setPhase(next);
  }, []);

  const openMissionIntro = useCallback(() => {
    if (disabled) return;
    const p = runtimeRef.current.phase;
    if (p !== 'IDLE' && p !== 'GIFT_AVAILABLE') return;
    setIntroOpen(true);
  }, [disabled]);

  const closeMissionIntro = useCallback(() => {
    setIntroOpen(false);
  }, []);

  const beginHeistFromGiftSpot = useCallback(() => {
    const chosenTree = pickRandomHidingTree(eligibleTrees, lastTreeIdRef.current);
    lastTreeIdRef.current = chosenTree.id;
    setHidingTree(chosenTree);
    setIntroOpen(false);
    setNearHidingTree(false);
    setNearWorkshopGift(false);
    setLastAwardedCoins(0);
    setRewardStatusNote(null);
    setHeadStartDigit(null);
    setChancesLeft(HEIST_MAX_CHANCES);
    setGraceSecondsLeft(0);
    setIsKnockedDown(false);
    setFailReason('timer');
    rewardClaimedRef.current = false;

    if (isRidingRef.current) {
      forceDismountRef.current();
    }

    const r = runtimeRef.current;
    Object.assign(r, createInitialRuntime());
    r.santaAnim = 'run';
    r.reindeerAnim = 'idle'; // Stays calmly hitched until Santa reaches & unhitches it!

    setTimeLeftSeconds(HEIST_DURATION_SECONDS);
    commitPhase('GIFT_PICKED');

    window.setTimeout(() => {
      if (runtimeRef.current.phase === 'GIFT_PICKED') {
        commitPhase('SANTA_RELEASE_SEQUENCE');
        showBanner('SANTA CAUGHT YOU! RUNNING TO THE SLEIGH!', 2600);
      }
    }, 280);

    attemptIdRef.current = null;
    void startServerHeistAttempt(residentId, chosenTree.id).then((res) => {
      attemptIdRef.current = res.attemptId;
      setCoinsBalance(res.balance);
    });
  }, [commitPhase, eligibleTrees, forceDismountRef, isRidingRef, residentId, showBanner]);

  const triggerHideAtTree = useCallback(() => {
    const r = runtimeRef.current;
    if (r.phase !== 'CHASE_ACTIVE' && r.phase !== 'PLAYER_RECOVERY') return;
    const tree = hidingTreeRef.current;
    if (!tree) return;

    const p = playerStateRef.current;
    const dist = Math.hypot(p.x - tree.x, p.z - tree.z);
    if (dist > 4.6) return;

    if (isRidingRef.current) {
      forceDismountRef.current();
    }

    const hideAngle = Math.atan2(p.x - tree.x, p.z - tree.z);
    const hx = tree.x + Math.sin(hideAngle) * 1.15;
    const hz = tree.z + Math.cos(hideAngle) * 1.15;
    p.x = hx;
    p.z = hz;
    p.y = getGroundSurfaceAt(hx, hz).groundY;
    p.vx = 0;
    p.vz = 0;
    p.rotY = Math.atan2(tree.x - hx, tree.z - hz);
    p.anim = 'sit';

    setIsKnockedDown(false);
    r.hideHoldTimer = 2.3;
    r.searchTimer = 0;
    setNearHidingTree(false);
    commitPhase('HIDING_REACHED');
    showBanner('HOLDING STILL... REINDEER SEARCHING!', 2300);
  }, [commitPhase, forceDismountRef, isRidingRef, playerStateRef, showBanner]);

  const exitMissionToVillage = useCallback(() => {
    const r = runtimeRef.current;
    if (attemptIdRef.current && !rewardClaimedRef.current && r.phase !== 'MISSION_SUCCESS') {
      void markHeistAttemptFailed(residentId, attemptIdRef.current);
    }
    attemptIdRef.current = null;
    rewardClaimedRef.current = false;

    Object.assign(runtimeRef.current, createInitialRuntime());
    setHidingTree(null);
    setIntroOpen(false);
    setNearHidingTree(false);
    setNearWorkshopGift(false);
    setAlertBanner(null);
    setHeadStartDigit(null);
    setChancesLeft(HEIST_MAX_CHANCES);
    setGraceSecondsLeft(0);
    setIsKnockedDown(false);
    setTimeLeftSeconds(HEIST_DURATION_SECONDS);
    setLastAwardedCoins(0);
    setRewardStatusNote(null);

    const p = playerStateRef.current;
    p.anim = 'idle';
    p.emoteKind = null;
    p.emoteTimer = 0;
    commitPhase('IDLE');
  }, [commitPhase, playerStateRef, residentId]);

  const retryMission = useCallback(() => {
    if (isRidingRef.current) {
      forceDismountRef.current();
    }
    teleportPlayer(WORKSHOP_GIFT_SPOT.x + 1.5, WORKSHOP_GIFT_SPOT.z + 1.2);
    beginHeistFromGiftSpot();
  }, [beginHeistFromGiftSpot, forceDismountRef, isRidingRef, teleportPlayer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || disabled) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code !== 'KeyE') return;

      const cur = runtimeRef.current.phase;
      if ((cur === 'IDLE' || cur === 'GIFT_AVAILABLE') && nearWorkshopGift && !introOpen) {
        openMissionIntro();
      } else if ((cur === 'CHASE_ACTIVE' || cur === 'PLAYER_RECOVERY') && nearHidingTree) {
        triggerHideAtTree();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, introOpen, nearHidingTree, nearWorkshopGift, openMissionIntro, triggerHideAtTree]);

  useEffect(() => {
    return () => {
      if (alertTimerRef.current !== null) {
        window.clearTimeout(alertTimerRef.current);
      }
    };
  }, []);

  // Automatically clear GTA end-of-mission overlay after 3.4s while keeping player right where they stand
  useEffect(() => {
    if (phase !== 'MISSION_SUCCESS' && phase !== 'MISSION_FAILED') return;
    const t = window.setTimeout(() => {
      exitMissionToVillage();
    }, 3400);
    return () => window.clearTimeout(t);
  }, [phase, exitMissionToVillage]);

  const stepMissionFrame = useCallback(
    (dt: number) => {
      const clampedDt = Math.min(dt, 0.05);
      const r = runtimeRef.current;
      const p = playerStateRef.current;

      // 1. Idle proximity check at Workshop Gift spot
      if (r.phase === 'IDLE' || r.phase === 'GIFT_AVAILABLE') {
        const distGift = Math.hypot(p.x - WORKSHOP_GIFT_SPOT.x, p.z - WORKSHOP_GIFT_SPOT.z);
        const isNear = distGift <= WORKSHOP_GIFT_SPOT.triggerRadius;
        if (isNear !== nearWorkshopGift) {
          setNearWorkshopGift(isNear);
          commitPhase(isNear ? 'GIFT_AVAILABLE' : 'IDLE');
        }
        return;
      }

      // 2. Santa Release Sequence: Santa runs FIRST -> Arrives -> Unhitches Reindeer!
      if (r.phase === 'GIFT_PICKED' || r.phase === 'SANTA_RELEASE_SEQUENCE') {
        r.sequenceElapsed += clampedDt;

        if (!r.santaArrivedAtSleigh) {
          const dxS = SLEIGH_RELEASE_SPOT.x - r.santaX;
          const dzS = SLEIGH_RELEASE_SPOT.z - r.santaZ;
          const distS = Math.hypot(dxS, dzS);
          if (distS > 0.4) {
            const step = Math.min(distS, 9.2 * clampedDt);
            r.santaX += (dxS / distS) * step;
            r.santaZ += (dzS / distS) * step;
            r.santaRotY = lerpAngle(r.santaRotY, Math.atan2(dxS, dzS), clampedDt * 12);
            r.santaAnim = 'run';
          } else {
            r.santaArrivedAtSleigh = true;
            r.santaReleaseTimer = 0;
            r.santaAnim = 'release';
            showBanner('SANTA IS UNHITCHING THE REINDEER!', 1600);
          }
          // Keep reindeer hitched & idle while Santa is still running toward sleigh
          r.reindeerAnim = 'idle';
          return;
        }

        // Santa has arrived beside sleigh -> unhitches harness cleanly before reindeer steps out
        r.santaReleaseTimer += clampedDt;
        r.santaAnim = 'release';
        r.santaRotY = lerpAngle(
          r.santaRotY,
          Math.atan2(r.reindeerX - r.santaX, r.reindeerZ - r.santaZ),
          clampedDt * 10
        );

        if (r.santaReleaseTimer >= 0.55) {
          if (!r.reindeerReleasedFromHarness) {
            r.reindeerReleasedFromHarness = true;
          }
          const toPlayerYaw = Math.atan2(p.x - r.reindeerX, p.z - r.reindeerZ);
          r.reindeerX += Math.sin(toPlayerYaw) * 2.1 * clampedDt;
          r.reindeerZ += Math.cos(toPlayerYaw) * 2.1 * clampedDt;
          r.reindeerRotY = lerpAngle(r.reindeerRotY, toPlayerYaw, clampedDt * 9);
          r.reindeerAnim = 'walk';
        }

        if (r.phase === 'SANTA_RELEASE_SEQUENCE' && r.santaReleaseTimer >= 1.25) {
          r.headStartTimer = HEIST_HEAD_START_SECONDS;
          r.reindeerAnim = 'idle';
          r.santaAnim = 'idle';
          setHeadStartDigit(HEIST_HEAD_START_SECONDS);
          commitPhase('REINDEER_RELEASED');
          showBanner('GET OUT OF THE WORKSHOP! RUN!', 2800);
        }
        return;
      }

      // 3. Head-Start 3-2-1 Countdown (Player regains full control on 3rd-person cam!)
      if (r.phase === 'REINDEER_RELEASED') {
        r.headStartTimer = Math.max(0, r.headStartTimer - clampedDt);
        const digit = Math.ceil(r.headStartTimer);
        setHeadStartDigit((prev) => (prev === digit ? prev : digit));

        // Reindeer watches player intensely without chasing yet
        const toPlayerYaw = Math.atan2(p.x - r.reindeerX, p.z - r.reindeerZ);
        r.reindeerRotY = lerpAngle(r.reindeerRotY, toPlayerYaw, clampedDt * 10);
        r.reindeerAnim = 'idle';

        if (r.headStartTimer <= 0) {
          setHeadStartDigit(0); // Flashes 'RUN!' briefly then cleared
          window.setTimeout(() => {
            setHeadStartDigit((cur) => (cur === 0 ? null : cur));
          }, 700);
          commitPhase('CHASE_ACTIVE');
          showBanner('REINDEER LOOSE! HIDE AT THE MARKED TREE!', 3200);
        }
        return;
      }

      // 4. Active Chase + Head-Butt Flat Knockdown + 3 Chances + 4.5s Grace Shield
      if (r.phase === 'CHASE_ACTIVE' || r.phase === 'PLAYER_CAUGHT' || r.phase === 'PLAYER_RECOVERY') {
        r.chaseRemaining = Math.max(0, r.chaseRemaining - clampedDt);
        const wholeSec = Math.ceil(r.chaseRemaining);
        setTimeLeftSeconds((prev) => (prev === wholeSec ? prev : wholeSec));

        if (r.chaseRemaining <= 0) {
          setIsKnockedDown(false);
          setFailReason('timer');
          commitPhase('MISSION_FAILED');
          setNearHidingTree(false);
          p.vx = 0;
          p.vz = 0;
          p.anim = 'idle';
          void markHeistAttemptFailed(residentId, attemptIdRef.current);
          return;
        }

        if (r.catchCooldown > 0) {
          r.catchCooldown = Math.max(0, r.catchCooldown - clampedDt);
          const gSec = Math.ceil(r.catchCooldown);
          setGraceSecondsLeft((prev) => (prev === gSec ? prev : gSec));
        } else if (graceSecondsLeft !== 0) {
          setGraceSecondsLeft(0);
        }

        // Far Free-Fire-style Knockdown Slide & Get-Up Recovery
        if (r.phase === 'PLAYER_RECOVERY') {
          r.recoveryTimer = Math.max(0, r.recoveryTimer - clampedDt);
          const knockedPhase = r.recoveryTimer > 0.25;
          setIsKnockedDown(knockedPhase);

          if (knockedPhase) {
            const nextPx = p.x + r.knockbackVx * clampedDt;
            const nextPz = p.z + r.knockbackVz * clampedDt;
            const safeP = resolveWorldCollision(nextPx, nextPz, 0.48, colliders, PHASE1_BOUNDS);
            p.x = safeP.x;
            p.z = safeP.z;
            p.y = getGroundSurfaceAt(p.x, p.z).groundY;
            p.vx = 0;
            p.vz = 0;
            p.anim = 'idle';
            // Strong deceleration near end so player flies ~12-14 units cleanly then slides flat to rest
            const decay = r.recoveryTimer > 0.55 ? 0.35 : 0.04;
            r.knockbackVx *= Math.pow(decay, clampedDt);
            r.knockbackVz *= Math.pow(decay, clampedDt);
          } else if (r.recoveryTimer <= 0) {
            setIsKnockedDown(false);
            if (r.chancesLeft <= 0) {
              setFailReason('chances');
              setNearHidingTree(false);
              p.anim = 'idle';
              commitPhase('MISSION_FAILED');
              void markHeistAttemptFailed(residentId, attemptIdRef.current);
              return;
            }
            commitPhase('CHASE_ACTIVE');
          }
        }

        // Reindeer Chase AI (pauses briefly after scoring a hit)
        if (r.reindeerPauseTimer > 0) {
          r.reindeerPauseTimer = Math.max(0, r.reindeerPauseTimer - clampedDt);
          r.reindeerAnim = 'idle';
          const lookYaw = Math.atan2(p.x - r.reindeerX, p.z - r.reindeerZ);
          r.reindeerRotY = lerpAngle(r.reindeerRotY, lookYaw, clampedDt * 8);
        } else {
          const distToPlayer = Math.hypot(p.x - r.reindeerX, p.z - r.reindeerZ);
          const progress = 1 - r.chaseRemaining / HEIST_DURATION_SECONDS;
          let reindeerSpeed = 9.4 + progress * 3.8;
          if (isRidingRef.current && distToPlayer > 14) {
            reindeerSpeed = Math.max(reindeerSpeed, 15.4);
          } else if (distToPlayer > 48) {
            reindeerSpeed = Math.max(reindeerSpeed, 14.4);
          }

          // Maintain slight head-butt contact envelope without overlapping through player's torso
          const stopBuffer = r.catchCooldown > 0 ? 2.4 : 1.75;
          if (distToPlayer > stopBuffer) {
            const moveRes = stepObstacleAwareMove(
              r.reindeerX,
              r.reindeerZ,
              p.x,
              p.z,
              reindeerSpeed,
              clampedDt,
              colliders,
              r
            );
            r.reindeerX = moveRes.x;
            r.reindeerZ = moveRes.z;
            r.reindeerRotY = lerpAngle(r.reindeerRotY, moveRes.yaw, clampedDt * 9);
            r.reindeerAnim = 'trot';
          } else {
            r.reindeerAnim = 'idle';
          }

          // Head-butt contact hit check -> launches player far away cleanly & deducts 1 chance
          const hitRadius = isRidingRef.current ? 2.45 : 1.98;
          if (distToPlayer <= hitRadius && r.catchCooldown <= 0) {
            const awayX =
              distToPlayer > 0.01 ? (p.x - r.reindeerX) / distToPlayer : Math.sin(r.reindeerRotY);
            const awayZ =
              distToPlayer > 0.01 ? (p.z - r.reindeerZ) / distToPlayer : Math.cos(r.reindeerRotY);

            const knockedFromVehicle = isRidingRef.current ? forceDismountRef.current() : false;

            // Immediately separate from reindeer head so meshes never merge
            const pushOut = resolveWorldCollision(
              p.x + awayX * 1.4,
              p.z + awayZ * 1.4,
              0.48,
              colliders,
              PHASE1_BOUNDS
            );
            p.x = pushOut.x;
            p.z = pushOut.z;
            p.y = getGroundSurfaceAt(p.x, p.z).groundY;
            p.rotY = Math.atan2(-awayX, -awayZ); // Face the oncoming reindeer while flying back

            r.chancesLeft = Math.max(0, r.chancesLeft - 1);
            setChancesLeft(r.chancesLeft);

            r.catchCooldown = HEIST_RECOVERY_GRACE_SECONDS;
            setGraceSecondsLeft(Math.ceil(HEIST_RECOVERY_GRACE_SECONDS));
            r.recoveryTimer = r.chancesLeft <= 0 ? 0.95 : 1.15;
            r.reindeerPauseTimer = 1.45;
            r.knockbackVx = awayX * (knockedFromVehicle ? 23.5 : 21.0);
            r.knockbackVz = awayZ * (knockedFromVehicle ? 23.5 : 21.0);

            setIsKnockedDown(true);
            commitPhase('PLAYER_RECOVERY');

            if (r.chancesLeft <= 0) {
              showBanner('KNOCKED OUT! NO CHANCES LEFT!', 2400);
            } else {
              showBanner(
                knockedFromVehicle
                  ? `VEHICLE HIT! ${r.chancesLeft} ${r.chancesLeft === 1 ? 'CHANCE' : 'CHANCES'} LEFT — RUN!`
                  : `REINDEER HIT! ${r.chancesLeft} ${r.chancesLeft === 1 ? 'CHANCE' : 'CHANCES'} LEFT!`,
                2600
              );
            }
          }
        }

        const tree = hidingTreeRef.current;
        if (tree) {
          const distTree = Math.hypot(p.x - tree.x, p.z - tree.z);
          const canHide = distTree <= 4.35;
          if (canHide !== nearHidingTree) {
            setNearHidingTree(canHide);
          }
        }
        return;
      }

      // 5. Hiding Reached -> Reindeer searches briefly then Mission Success
      if (r.phase === 'HIDING_REACHED') {
        p.anim = 'sit';
        r.hideHoldTimer = Math.max(0, r.hideHoldTimer - clampedDt);
        const tree = hidingTreeRef.current;

        if (tree) {
          const distTree = Math.hypot(tree.x - r.reindeerX, tree.z - r.reindeerZ);
          if (distTree > 4.2) {
            const moveRes = stepObstacleAwareMove(
              r.reindeerX,
              r.reindeerZ,
              tree.x,
              tree.z,
              8.5,
              clampedDt,
              colliders,
              r
            );
            r.reindeerX = moveRes.x;
            r.reindeerZ = moveRes.z;
            r.reindeerRotY = lerpAngle(r.reindeerRotY, moveRes.yaw, clampedDt * 8);
            r.reindeerAnim = 'trot';
          } else {
            r.searchTimer += clampedDt;
            r.reindeerAnim = r.searchTimer > 1.2 ? 'graze' : 'idle';
            r.reindeerRotY += Math.sin(r.searchTimer * 3.8) * 1.4 * clampedDt;
          }
        }

        if (r.hideHoldTimer <= 0 && !rewardClaimedRef.current) {
          rewardClaimedRef.current = true;
          r.reindeerAnim = 'walk';
          commitPhase('MISSION_SUCCESS');
          setAlertBanner('MISSION COMPLETED — YOU ESCAPED!');

          const activeAttemptId = attemptIdRef.current ?? `local-fallback-${Date.now()}`;
          void claimHeistReward(residentId, activeAttemptId).then((res) => {
            setCoinsBalance(res.balance);
            if (res.ok) {
              setLastAwardedCoins(res.awarded);
              setRewardStatusNote(
                res.serverValidated
                  ? '+150 ChristCoins verified & saved to your wallet!'
                  : `+${HEIST_REWARD_COINS} ChristCoins added to local wallet (apply SQL migration for Supabase sync).`
              );
            } else {
              setRewardStatusNote(res.error ?? 'Could not validate mission reward.');
            }
          });
        }
        return;
      }

      // 6. GTA-style calm walk-away after Mission Success or Failure while overlay displays
      if (r.phase === 'MISSION_SUCCESS' || r.phase === 'MISSION_FAILED') {
        const awayDx = r.reindeerX - p.x;
        const awayDz = r.reindeerZ - p.z;
        const awayLen = Math.hypot(awayDx, awayDz);
        const retreatAngle =
          awayLen > 0.1
            ? Math.atan2(awayDx, awayDz) + 0.45
            : r.reindeerRotY;
        const targetAwayX = r.reindeerX + Math.sin(retreatAngle) * 14;
        const targetAwayZ = r.reindeerZ + Math.cos(retreatAngle) * 14;
        const moveRes = stepObstacleAwareMove(
          r.reindeerX,
          r.reindeerZ,
          targetAwayX,
          targetAwayZ,
          3.1,
          clampedDt,
          colliders,
          r
        );
        r.reindeerX = moveRes.x;
        r.reindeerZ = moveRes.z;
        r.reindeerRotY = lerpAngle(r.reindeerRotY, moveRes.yaw, clampedDt * 6);
        r.reindeerAnim = 'walk';
      }
    },
    [
      colliders,
      commitPhase,
      forceDismountRef,
      graceSecondsLeft,
      isRidingRef,
      nearHidingTree,
      nearWorkshopGift,
      playerStateRef,
      residentId,
      showBanner,
    ]
  );

  // Notice: during `REINDEER_RELEASED` (3-2-1 head-start) & end overlays, player stays cleanly in place
  const shouldFreezePlayerControls =
    phase === 'GIFT_PICKED' ||
    phase === 'SANTA_RELEASE_SEQUENCE' ||
    phase === 'HIDING_REACHED';

  const isPlayerStunned =
    phase === 'PLAYER_CAUGHT' ||
    (phase === 'PLAYER_RECOVERY' && runtimeRef.current.recoveryTimer > 0.25);

  const isChaseCameraActive =
    phase === 'REINDEER_RELEASED' ||
    phase === 'CHASE_ACTIVE' ||
    phase === 'PLAYER_CAUGHT' ||
    phase === 'PLAYER_RECOVERY' ||
    phase === 'HIDING_REACHED';

  const isCinematicActive =
    phase === 'GIFT_PICKED' || phase === 'SANTA_RELEASE_SEQUENCE';

  const isPrivateMissionActive = phase !== 'IDLE' && phase !== 'GIFT_AVAILABLE';
  const isCarryingGift = isPrivateMissionActive && phase !== 'MISSION_FAILED';

  return {
    phase,
    runtimeRef,
    introOpen,
    timeLeftSeconds,
    headStartDigit,
    chancesLeft,
    graceSecondsLeft,
    isKnockedDown,
    failReason,
    nearWorkshopGift,
    nearHidingTree,
    hidingTree,
    alertBanner,
    coinsBalance,
    setCoinsBalance,
    lastAwardedCoins,
    rewardStatusNote,
    shouldFreezePlayerControls,
    isPlayerStunned,
    isChaseCameraActive,
    isCinematicActive,
    isPrivateMissionActive,
    isCarryingGift,
    openMissionIntro,
    closeMissionIntro,
    beginHeistFromGiftSpot,
    triggerHideAtTree,
    exitMissionToVillage,
    retryMission,
    stepMissionFrame,
  };
}
