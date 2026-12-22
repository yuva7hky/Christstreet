import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  buildWorldColliders,
  resolveWorldCollision,
  type WorldColliders,
} from '../../game/physics/collision';
import { getGroundSurfaceAt } from '../../game/physics/ground';
import { PHASE1_BOUNDS } from '../../game/physics/movement';
import { getSupabaseClient } from '../../lib/supabaseClient';
import type { PlayerRuntimeState, SampleResidentHouse } from '../../types/game';
import { SNOWBALL_GRAVITY, SNOWBALL_SPEED } from '../games/snowballTypes';
import type { SnowballAimState } from '../games/useSnowballFight';
import type {
  PresencePlayerMeta,
  RemotePlayerRuntime,
  SleighCoopInviteBroadcast,
  SleighCoopInviteResponseBroadcast,
} from '../multiplayer/multiplayerTypes';
import {
  claimStolenSleighSoloReward,
  finishStolenSleighAttempt,
  startStolenSleighAttempt,
} from './stolenSleighService';
import {
  SLEIGH_DEFENDER_SNOWBALLS,
  SLEIGH_MONSTER_MAX_HP,
  SLEIGH_MONSTER_STUN_SECONDS,
  SLEIGH_PASSENGER_BACK_OFFSET,
  SLEIGH_REBOARD_SECONDS,
  SLEIGH_START_RING,
  SLEIGH_WORKSHOP_HOME,
  STOLEN_SLEIGH_CAVE_REST,
  TROLL_CAVE_GUARD_HOME,
  type DefenderSnowballShot,
  type DefenderSnowSplash,
  type SleighPartyMember,
  type StolenSleighMode,
  type StolenSleighPhase,
  type StolenSleighRuntimeState,
} from './stolenSleighTypes';

interface UseStolenSleighOptions {
  worldChannel: RealtimeChannel | null;
  residentId: string;
  username: string;
  outfitId: string;
  houses: SampleResidentHouse[];
  onlinePlayers: PresencePlayerMeta[];
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  ridingSpeedRef: React.MutableRefObject<number | null>;
  isOtherMissionActive: boolean;
  isRidingBike: boolean;
  forceDismountBike: () => boolean;
  onBalanceChange: (nextBalance: number) => void;
  disabled?: boolean;
}

const FEELER_ANGLES = [
  0, 0.42, -0.42, 0.88, -0.88, 1.38, -1.38, 1.92, -1.92, 2.45, -2.45,
];

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, factor);
}

function probeClearance(
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  colliders: WorldColliders
): number {
  const px1 = x + dirX * 1.7;
  const pz1 = z + dirZ * 1.7;
  const res1 = resolveWorldCollision(px1, pz1, 0.78, colliders, PHASE1_BOUNDS);
  const pen1 = Math.hypot(res1.x - px1, res1.z - pz1);

  const px2 = x + dirX * 4.0;
  const pz2 = z + dirZ * 4.0;
  const res2 = resolveWorldCollision(px2, pz2, 0.78, colliders, PHASE1_BOUNDS);
  const pen2 = Math.hypot(res2.x - px2, res2.z - pz2);

  return pen1 * 1.6 + pen2;
}

function stepMonsterNav(
  currX: number,
  currZ: number,
  targetX: number,
  targetZ: number,
  speed: number,
  dt: number,
  colliders: WorldColliders,
  runtime: StolenSleighRuntimeState
): { x: number; z: number; yaw: number } {
  const insideCompound =
    currX >= -38.5 && currX <= -9.2 && currZ >= 23.8 && currZ <= 68.2;
  const targetOutside =
    targetX > -8.5 || targetX < -39 || targetZ < 23 || targetZ > 69;

  const navX = insideCompound && targetOutside ? -7.2 : targetX;
  const navZ = insideCompound && targetOutside ? 45.0 : targetZ;

  const toX = navX - currX;
  const toZ = navZ - currZ;
  const dist = Math.hypot(toX, toZ);
  if (dist < 0.05) {
    return { x: currX, z: currZ, yaw: runtime.monsterRotY };
  }

  const baseAngle = Math.atan2(toX, toZ);
  let bestAngle = baseAngle;
  let bestScore = Infinity;

  for (const offset of FEELER_ANGLES) {
    const cand = baseAngle + offset;
    const pen = probeClearance(currX, currZ, Math.sin(cand), Math.cos(cand), colliders);
    const anglePen = Math.abs(offset) * 0.55;
    const detour =
      runtime.stuckTimer > 0.2 && Math.sign(offset) === runtime.stuckSteerSign
        ? -1.35
        : 0;
    const score = pen * 4.8 + anglePen + detour;
    if (score < bestScore) {
      bestScore = score;
      bestAngle = cand;
    }
  }

  const stepDist = Math.min(dist, speed * dt);
  const nextX = currX + Math.sin(bestAngle) * stepDist;
  const nextZ = currZ + Math.cos(bestAngle) * stepDist;
  const resolved = resolveWorldCollision(nextX, nextZ, 0.65, colliders, PHASE1_BOUNDS);
  const moved = Math.hypot(resolved.x - currX, resolved.z - currZ);

  if (moved < stepDist * 0.32) {
    runtime.stuckTimer += dt;
    if (runtime.stuckTimer > 0.9) {
      runtime.stuckSteerSign = runtime.stuckSteerSign === 1 ? -1 : 1;
      runtime.stuckTimer = 0.3;
    }
  } else {
    runtime.stuckTimer = Math.max(0, runtime.stuckTimer - dt * 0.8);
  }

  return {
    x: resolved.x,
    z: resolved.z,
    yaw: moved > 0.01 ? Math.atan2(resolved.x - currX, resolved.z - currZ) : bestAngle,
  };
}

function createInitialRuntime(): StolenSleighRuntimeState {
  return {
    phase: 'IDLE',
    mode: 'solo',
    cinematicElapsed: 0,
    monsterX: -10.5,
    monsterZ: 51.0,
    monsterRotY: -0.9,
    monsterAnim: 'walk',
    monsterHp: SLEIGH_MONSTER_MAX_HP,
    monsterDefeated: false,
    monsterStunnedTimer: 0,
    sleighX: SLEIGH_WORKSHOP_HOME.x,
    sleighZ: SLEIGH_WORKSHOP_HOME.z,
    sleighRotY: SLEIGH_WORKSHOP_HOME.rotY,
    sleighSpeed: 0,
    sleighState: 'at_workshop',
    sleighDriverId: null,
    sleighPassengerId: null,
    reboardTimer: 0,
    santaReactionTimer: 0,
    roarTimer: 0,
    attackCooldown: 0,
    recoveryTimer: 0,
    knockbackVx: 0,
    knockbackVz: 0,
    monsterPauseTimer: 0,
    deliveryCelebTimer: 0,
    stuckTimer: 0,
    stuckSteerSign: 1,
  };
}

/**
 * Manages Mission 03: THE STOLEN SLEIGH (Solo + 2-Player Co-op):
 * - Monster rides the 4-reindeer sleigh to the Cave during opening cinematic.
 * - Monster hides inside Cave until players rescue the sleigh.
 * - Solo: 10s Re-board countdown on knockdown while monster waits.
 * - Co-op: Front Driver (front cam) + Rear Defender (rear aim cam + 4 snowballs + Troll HP bar).
 */
export function useStolenSleighMission({
  worldChannel,
  residentId,
  username,
  outfitId,
  houses,
  onlinePlayers,
  remoteMapRef,
  playerStateRef,
  ridingSpeedRef,
  isOtherMissionActive,
  isRidingBike,
  forceDismountBike,
  onBalanceChange,
  disabled = false,
}: UseStolenSleighOptions) {
  const [phase, setPhase] = useState<StolenSleighPhase>('IDLE');
  const [mode, setMode] = useState<StolenSleighMode>('solo');
  const [nearStartRing, setNearStartRing] = useState(false);
  const [nearCaveOrParkedSleigh, setNearCaveOrParkedSleigh] = useState(false);
  const [driverTaken, setDriverTaken] = useState(false);
  const [passengerTaken, setPassengerTaken] = useState(false);
  const [isDrivingSleigh, setIsDrivingSleigh] = useState(false);
  const [isSleighPassenger, setIsSleighPassenger] = useState(false);
  const [isKnockedDown, setIsKnockedDown] = useState(false);
  const [reboardSecondsLeft, setReboardSecondsLeft] = useState<number>(0);
  const [defenderAmmo, setDefenderAmmo] = useState<number>(0);
  const [monsterHp, setMonsterHp] = useState<number>(SLEIGH_MONSTER_MAX_HP);
  const [monsterLocked, setMonsterLocked] = useState<boolean>(false);
  const [objectiveText, setObjectiveText] = useState<string>('');
  const [alertBanner, setAlertBanner] = useState<string | null>(null);
  const [lastAwardedCoins, setLastAwardedCoins] = useState<number>(0);

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isHost, setIsHost] = useState<boolean>(true);
  const [partyMembers, setPartyMembers] = useState<SleighPartyMember[]>([]);
  const [incomingInvite, setIncomingInvite] = useState<SleighCoopInviteBroadcast | null>(null);
  const [coopChannel, setCoopChannel] = useState<RealtimeChannel | null>(null);
  const [partnerDisconnectedNotice, setPartnerDisconnectedNotice] = useState<string | null>(null);

  const runtimeRef = useRef<StolenSleighRuntimeState>(createInitialRuntime());
  const attemptIdRef = useRef<string | null>(null);
  const rewardClaimedRef = useRef<boolean>(false);
  const alertTimerRef = useRef<number | null>(null);
  const lastSyncSentRef = useRef<number>(0);
  const lastDriveSyncRef = useRef<number>(0);
  const lastDriveSyncReceivedAtRef = useRef<number>(0);
  const isDrivingSleighRef = useRef<boolean>(false);
  const isSleighPassengerRef = useRef<boolean>(false);
  const isHostRef = useRef<boolean>(true);
  const hasOnlinePartnerRef = useRef<boolean>(false);
  const bothSeatedArmedRef = useRef<boolean>(false);
  const waitingForMoveRef = useRef<boolean>(false);
  const waitMoveOriginRef = useRef<{ x: number; z: number; elapsed: number }>({
    x: 0,
    z: 0,
    elapsed: 0,
  });
  const defenderAmmoRef = useRef<number>(0);
  const defenderShotsRef = useRef<DefenderSnowballShot[]>([]);
  const defenderSplashesRef = useRef<DefenderSnowSplash[]>([]);
  const defenderAimRef = useRef<SnowballAimState>({
    active: false,
    yawOffset: 0,
    pitch: 0.34,
    arcPoints: [],
    landingX: 0,
    landingY: 0.05,
    landingZ: 0,
    lockedTargetLabel: null,
  });

  isDrivingSleighRef.current = isDrivingSleigh;
  isSleighPassengerRef.current = isSleighPassenger;
  isHostRef.current = isHost;
  defenderAmmoRef.current = defenderAmmo;

  const colliders = useMemo(() => buildWorldColliders(houses), [houses]);

  const showBanner = useCallback((msg: string, ms = 3200) => {
    setAlertBanner(msg);
    if (alertTimerRef.current !== null) {
      window.clearTimeout(alertTimerRef.current);
    }
    alertTimerRef.current = window.setTimeout(() => {
      setAlertBanner(null);
      alertTimerRef.current = null;
    }, ms);
  }, []);

  const commitPhase = useCallback((next: StolenSleighPhase) => {
    runtimeRef.current.phase = next;
    setPhase(next);
  }, []);

  const showBannerRef = useRef(showBanner);
  showBannerRef.current = showBanner;
  const commitPhaseRef = useRef(commitPhase);
  commitPhaseRef.current = commitPhase;

  const eligibleCoopFriends = useMemo(
    () =>
      onlinePlayers.filter(
        (p) =>
          p.residentId !== residentId &&
          !p.inMission &&
          !p.missionSessionId
      ),
    [onlinePlayers, residentId]
  );

  const startMissionPlayback = useCallback(
    (
      selectedMode: StolenSleighMode,
      activeSessionId: string,
      hostFlag: boolean,
      partnerId: string | null
    ) => {
      if (isRidingBike) {
        forceDismountBike();
      }
      const r = runtimeRef.current;
      Object.assign(r, createInitialRuntime());
      r.mode = selectedMode;
      r.monsterAnim = 'walk';
      r.sleighState = 'at_workshop';
      r.cinematicElapsed = 0;

      defenderShotsRef.current = [];
      defenderSplashesRef.current = [];
      defenderAimRef.current.active = false;
      waitingForMoveRef.current = false;
      bothSeatedArmedRef.current = false;

      setMode(selectedMode);
      setIsHost(hostFlag);
      setSessionId(activeSessionId);
      setNearStartRing(false);
      setIsDrivingSleigh(false);
      setIsSleighPassenger(false);
      setDriverTaken(false);
      setPassengerTaken(false);
      setNearCaveOrParkedSleigh(false);
      setIsKnockedDown(false);
      setReboardSecondsLeft(0);
      setDefenderAmmo(selectedMode === 'coop' ? SLEIGH_DEFENDER_SNOWBALLS : 0);
      setMonsterHp(SLEIGH_MONSTER_MAX_HP);
      setMonsterLocked(false);
      setLastAwardedCoins(0);
      setPartnerDisconnectedNotice(null);
      rewardClaimedRef.current = false;

      setObjectiveText('WATCH: MONSTER STEALING SANTA’S SLEIGH!');
      commitPhase('OPENING_CINEMATIC');
      showBanner('FROST TROLL IS STEALING THE 4-REINDEER SLEIGH!', 3200);

      if (hostFlag) {
        void startStolenSleighAttempt(residentId, selectedMode, partnerId).then((res) => {
          attemptIdRef.current = res.attemptId;
          onBalanceChange(res.balance);
        });
      }
    },
    [commitPhase, forceDismountBike, isRidingBike, onBalanceChange, residentId, showBanner]
  );

  const startMissionPlaybackRef = useRef(startMissionPlayback);
  startMissionPlaybackRef.current = startMissionPlayback;

  const openMissionPreview = useCallback(() => {
    if (disabled || isOtherMissionActive) return;
    if (runtimeRef.current.phase !== 'IDLE') return;
    commitPhase('MISSION_PREVIEW');
  }, [commitPhase, disabled, isOtherMissionActive]);

  const closeMissionPreview = useCallback(() => {
    if (runtimeRef.current.phase === 'MISSION_PREVIEW') {
      commitPhase('IDLE');
    }
  }, [commitPhase]);

  const startSoloMission = useCallback(() => {
    if (disabled || isOtherMissionActive) return;
    const soloSid = `sleigh-solo-${residentId}-${Date.now()}`;
    setPartyMembers([]);
    startMissionPlayback('solo', soloSid, true, null);
  }, [disabled, isOtherMissionActive, residentId, startMissionPlayback]);

  const enterCoopLobbyAsHost = useCallback(() => {
    if (disabled || isOtherMissionActive) return;
    const sid = `sleigh-coop-${residentId.slice(0, 8)}-${Date.now()}`;
    setSessionId(sid);
    setIsHost(true);
    setMode('coop');
    setPartyMembers([{ residentId, username, outfitId, ready: true }]);
    commitPhase('PARTY_LOBBY');
  }, [commitPhase, disabled, isOtherMissionActive, outfitId, residentId, username]);

  const sendCoopInvite = useCallback(
    (friend: PresencePlayerMeta) => {
      if (!worldChannel || !sessionId) return;
      const payload: SleighCoopInviteBroadcast = {
        inviteId: `inv-${Date.now()}`,
        sessionId,
        hostId: residentId,
        hostUsername: username,
        hostOutfitId: outfitId,
        targetId: friend.residentId,
        targetUsername: friend.username,
        ts: Date.now(),
      };
      worldChannel
        .send({ type: 'broadcast', event: 'sleigh_coop_invite', payload })
        .catch(() => {});
      showBanner(`Invite sent to @${friend.username}!`, 2400);
    },
    [outfitId, residentId, sessionId, showBanner, username, worldChannel]
  );

  const acceptIncomingInvite = useCallback(() => {
    const inv = incomingInvite;
    if (!inv || !worldChannel) return;
    setIncomingInvite(null);
    setSessionId(inv.sessionId);
    setIsHost(false);
    setMode('coop');
    setPartyMembers([
      {
        residentId: inv.hostId,
        username: inv.hostUsername,
        outfitId: inv.hostOutfitId,
        ready: true,
      },
      { residentId, username, outfitId, ready: true },
    ]);
    commitPhase('PARTY_LOBBY');

    const reply: SleighCoopInviteResponseBroadcast = {
      inviteId: inv.inviteId,
      sessionId: inv.sessionId,
      responderId: residentId,
      responderUsername: username,
      responderOutfitId: outfitId,
      accepted: true,
      ts: Date.now(),
    };
    worldChannel
      .send({ type: 'broadcast', event: 'sleigh_coop_response', payload: reply })
      .catch(() => {});
  }, [commitPhase, incomingInvite, outfitId, residentId, username, worldChannel]);

  const declineIncomingInvite = useCallback(() => {
    const inv = incomingInvite;
    setIncomingInvite(null);
    if (!inv || !worldChannel) return;
    const reply: SleighCoopInviteResponseBroadcast = {
      inviteId: inv.inviteId,
      sessionId: inv.sessionId,
      responderId: residentId,
      responderUsername: username,
      responderOutfitId: outfitId,
      accepted: false,
      ts: Date.now(),
    };
    worldChannel
      .send({ type: 'broadcast', event: 'sleigh_coop_response', payload: reply })
      .catch(() => {});
  }, [incomingInvite, outfitId, residentId, username, worldChannel]);

  const launchCoopMission = useCallback(() => {
    if (!isHost || !sessionId || partyMembers.length < 2) return;
    const partner = partyMembers.find((m) => m.residentId !== residentId);
    if (!partner) return;

    coopChannel
      ?.send({
        type: 'broadcast',
        event: 'sleigh_coop_start',
        payload: { sessionId, hostId: residentId, partnerId: partner.residentId },
      })
      .catch(() => {});

    startMissionPlayback('coop', sessionId, true, partner.residentId);
  }, [coopChannel, isHost, partyMembers, residentId, sessionId, startMissionPlayback]);

  const exitMissionToVillage = useCallback(() => {
    const r = runtimeRef.current;
    if (
      attemptIdRef.current &&
      !rewardClaimedRef.current &&
      r.phase !== 'MISSION_COMPLETED'
    ) {
      void finishStolenSleighAttempt(attemptIdRef.current, 'cancelled');
    }
    attemptIdRef.current = null;
    rewardClaimedRef.current = false;

    if (isDrivingSleighRef.current) {
      ridingSpeedRef.current = null;
    }

    Object.assign(runtimeRef.current, createInitialRuntime());
    defenderShotsRef.current = [];
    defenderSplashesRef.current = [];
    defenderAimRef.current.active = false;

    setIsDrivingSleigh(false);
    setIsSleighPassenger(false);
    setDriverTaken(false);
    setPassengerTaken(false);
    setNearStartRing(false);
    setNearCaveOrParkedSleigh(false);
    waitingForMoveRef.current = false;
    setIsKnockedDown(false);
    setReboardSecondsLeft(0);
    setDefenderAmmo(0);
    setMonsterHp(SLEIGH_MONSTER_MAX_HP);
    setMonsterLocked(false);
    setSessionId(null);
    setPartyMembers([]);
    setPartnerDisconnectedNotice(null);
    setObjectiveText('');
    setAlertBanner(null);
    setLastAwardedCoins(0);

    playerStateRef.current.anim = 'idle';
    commitPhase('IDLE');
  }, [commitPhase, playerStateRef, ridingSpeedRef]);

  const throwDefenderSnowball = useCallback(() => {
    const r = runtimeRef.current;
    if (
      !isSleighPassengerRef.current ||
      r.phase !== 'ESCAPING_TO_WORKSHOP' ||
      defenderAmmoRef.current <= 0
    ) {
      return false;
    }
    const p = playerStateRef.current;
    const aim = defenderAimRef.current;
    // Passenger always aims backward relative to sleigh forward (`r.sleighRotY + Math.PI`)
    const backYaw = r.sleighRotY + Math.PI + aim.yawOffset;
    const sinY = Math.sin(backYaw);
    const cosY = Math.cos(backYaw);
    const startX = p.x + sinY * 0.45;
    const startY = p.y + 1.45;
    const startZ = p.z + cosY * 0.45;
    const horiz = Math.cos(aim.pitch) * SNOWBALL_SPEED;
    const vx = sinY * horiz;
    const vy = Math.sin(aim.pitch) * SNOWBALL_SPEED;
    const vz = cosY * horiz;

    const shot: DefenderSnowballShot = {
      id: `def-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      shooterId: residentId,
      startX,
      startY,
      startZ,
      vx,
      vy,
      vz,
      elapsed: 0,
      isLocal: true,
      hitResolved: false,
    };
    defenderShotsRef.current.push(shot);
    const nextAmmo = Math.max(0, defenderAmmoRef.current - 1);
    setDefenderAmmo(nextAmmo);
    aim.yawOffset = 0;

    if (nextAmmo === 0 && !r.monsterDefeated) {
      showBanner('OUT OF SNOWBALLS! DRIVE FAST TO SANTA’S WORKSHOP!', 2800);
    }

    coopChannel
      ?.send({
        type: 'broadcast',
        event: 'sleigh_snowball',
        payload: {
          id: shot.id,
          shooterId: residentId,
          startX,
          startY,
          startZ,
          vx,
          vy,
          vz,
        },
      })
      .catch(() => {});

    return true;
  }, [coopChannel, playerStateRef, residentId, showBanner]);

  // Board / Drive / Sit-Back / Dismount Santa's Sleigh
  const boardSleighAs = useCallback(
    (seat: 'driver' | 'passenger') => {
      const r = runtimeRef.current;
      const p = playerStateRef.current;
      if (isOtherMissionActive) return;

      const eligiblePhase =
        r.phase === 'PLAYER_NAVIGATING_TO_CAVE' ||
        r.phase === 'MONSTER_CHASE_ACTIVE' ||
        r.phase === 'ESCAPING_TO_WORKSHOP' ||
        r.phase === 'WAITING_REBOARD' ||
        r.phase === 'SLEIGH_RESCUED';
      if (!eligiblePhase) return;
      if (Math.hypot(p.x - r.sleighX, p.z - r.sleighZ) > 5.5) return;

      if (isRidingBike) forceDismountBike();

      const wasAtCave = r.sleighState === 'at_cave';
      const wasWaitingReboard = r.phase === 'WAITING_REBOARD';

      if (seat === 'driver' && !r.sleighDriverId) {
        r.sleighDriverId = residentId;
        r.sleighState = 'driven';
        p.x = r.sleighX;
        p.z = r.sleighZ;
        p.y = getGroundSurfaceAt(p.x, p.z).groundY;
        p.rotY = r.sleighRotY;
        ridingSpeedRef.current = 19.5;
        setIsDrivingSleigh(true);
        setDriverTaken(true);
        setReboardSecondsLeft(0);
        r.reboardTimer = 0;

        if (r.mode === 'coop' && hasOnlinePartnerRef.current) {
          // Always hold monster chase & attack in Co-op until BOTH players sit AND move the sleigh!
          waitingForMoveRef.current = true;
          bothSeatedArmedRef.current = Boolean(r.sleighPassengerId);
          waitMoveOriginRef.current = { x: r.sleighX, z: r.sleighZ, elapsed: 0 };
          r.attackCooldown = Math.max(r.attackCooldown, 3.0);
          r.monsterAnim = r.sleighPassengerId ? 'roar' : 'idle';
          if (r.sleighPassengerId) {
            setObjectiveText('BOTH SEATED! DRIVE FORWARD TO START ESCAPE!');
            showBanner('BOTH READY! DRIVE FORWARD TO LURE THE MONSTER!', 2600);
          } else {
            setObjectiveText('WAIT FOR PARTNER TO BOARD REAR SEAT!');
            showBanner('WAIT FOR YOUR PARTNER TO SIT IN BACK BEFORE DRIVING!', 2800);
          }
        } else if (wasAtCave) {
          r.roarTimer = 0.7;
          r.monsterAnim = 'roar';
          setObjectiveText('ESCAPE TO SANTA WORKSHOP!');
          showBanner('THE MONSTER HEARD YOU! DRIVE TO SANTA’S WORKSHOP!', 3200);
        } else if (wasWaitingReboard) {
          // Hold monster attack & chase briefly until player starts pulling sleigh forward!
          waitingForMoveRef.current = true;
          waitMoveOriginRef.current = { x: r.sleighX, z: r.sleighZ, elapsed: 0 };
          r.attackCooldown = Math.max(r.attackCooldown, 4.0);
          r.roarTimer = 0.6;
          r.monsterAnim = 'roar';
          showBanner('IN THE SLEIGH! DRIVE OFF NOW!', 2200);
        } else {
          showBanner('BACK IN THE SLEIGH! KEEP DRIVING!', 2200);
        }
        commitPhase('ESCAPING_TO_WORKSHOP');

        coopChannel
          ?.send({
            type: 'broadcast',
            event: 'sleigh_action',
            payload: { kind: 'rescue_or_drive', actorId: residentId, wasAtCave },
          })
          .catch(() => {});
      } else if (seat === 'passenger' && r.mode === 'coop' && !r.sleighPassengerId) {
        r.sleighPassengerId = residentId;
        r.sleighState = 'driven';
        setIsSleighPassenger(true);
        setPassengerTaken(true);
        setReboardSecondsLeft(0);
        r.reboardTimer = 0;
        defenderAimRef.current.active = true;
        defenderAimRef.current.yawOffset = 0;
        defenderAimRef.current.pitch = 0.34;
        if (defenderAmmoRef.current <= 0 && !r.monsterDefeated) {
          setDefenderAmmo(SLEIGH_DEFENDER_SNOWBALLS);
        }
        if (hasOnlinePartnerRef.current) {
          waitingForMoveRef.current = true;
          bothSeatedArmedRef.current = Boolean(r.sleighDriverId);
          waitMoveOriginRef.current = { x: r.sleighX, z: r.sleighZ, elapsed: 0 };
          r.attackCooldown = Math.max(r.attackCooldown, 3.0);
          r.monsterAnim = r.sleighDriverId ? 'roar' : 'idle';
          if (r.sleighDriverId) {
            setObjectiveText('DEFEND THE SLEIGH! SHOOT 4 SNOWBALLS WHEN CHASE STARTS!');
            showBanner('BOTH SEATED! DRIVER: MOVE SLEIGH — BACK SEAT: READY TO SHOOT!', 3000);
          } else {
            setObjectiveText('WAIT FOR PARTNER TO DRIVE THE SLEIGH!');
            showBanner('SEATED IN BACK! WAITING FOR DRIVER TO BOARD!', 2600);
          }
        } else if (wasAtCave) {
          r.roarTimer = 0.7;
          r.monsterAnim = 'roar';
          setObjectiveText('DEFEND THE SLEIGH! HIT THE MONSTER WITH SNOWBALLS!');
          showBanner('SIT BACK & DEFEND! HIT THE MONSTER WITH 4 SNOWBALLS!', 3200);
        } else {
          showBanner('IN REAR SEAT! AIM BACKWARD TO DEFEND!', 2400);
        }
        commitPhase('ESCAPING_TO_WORKSHOP');

        coopChannel
          ?.send({
            type: 'broadcast',
            event: 'sleigh_action',
            payload: { kind: 'board_passenger', actorId: residentId, wasAtCave },
          })
          .catch(() => {});
      }
    },
    [
      commitPhase,
      coopChannel,
      forceDismountBike,
      isOtherMissionActive,
      isRidingBike,
      playerStateRef,
      residentId,
      ridingSpeedRef,
      showBanner,
    ]
  );

  const dismountSleigh = useCallback(() => {
    const r = runtimeRef.current;
    const p = playerStateRef.current;
    if (!isDrivingSleighRef.current && !isSleighPassengerRef.current) return;

    if (r.sleighDriverId === residentId) r.sleighDriverId = null;
    if (r.sleighPassengerId === residentId) r.sleighPassengerId = null;
    r.sleighSpeed = 0;
    ridingSpeedRef.current = null;
    defenderAimRef.current.active = false;
    setIsDrivingSleigh(false);
    setIsSleighPassenger(false);
    setDriverTaken(Boolean(r.sleighDriverId));
    setPassengerTaken(Boolean(r.sleighPassengerId));
    p.x += 1.6;
    p.anim = 'idle';

    coopChannel
      ?.send({
        type: 'broadcast',
        event: 'sleigh_action',
        payload: {
          kind: 'dismount',
          actorId: residentId,
          x: r.sleighX,
          z: r.sleighZ,
          rotY: r.sleighRotY,
        },
      })
      .catch(() => {});
  }, [coopChannel, playerStateRef, residentId, ridingSpeedRef]);

  const handlePrimarySleighKey = useCallback(() => {
    const r = runtimeRef.current;
    if (r.phase === 'IDLE' && nearStartRing && !isOtherMissionActive) {
      openMissionPreview();
      return;
    }
    if (isDrivingSleighRef.current || isSleighPassengerRef.current) {
      dismountSleigh();
      return;
    }
    if (!r.sleighDriverId) {
      boardSleighAs('driver');
    } else if (r.mode === 'coop' && !r.sleighPassengerId) {
      boardSleighAs('passenger');
    }
  }, [boardSleighAs, dismountSleigh, isOtherMissionActive, nearStartRing, openMissionPreview]);

  // Listen for world-channel Co-op invites / responses
  useEffect(() => {
    if (!worldChannel) return;

    worldChannel.on('broadcast', { event: 'sleigh_coop_invite' }, (msg) => {
      const inv = msg.payload as SleighCoopInviteBroadcast | undefined;
      if (!inv || inv.targetId !== residentId) return;
      if (runtimeRef.current.phase !== 'IDLE' || isOtherMissionActive) return;
      setIncomingInvite(inv);
    });

    worldChannel.on('broadcast', { event: 'sleigh_coop_response' }, (msg) => {
      const rep = msg.payload as SleighCoopInviteResponseBroadcast | undefined;
      if (!rep || !sessionId || rep.sessionId !== sessionId || !isHostRef.current) return;
      if (rep.accepted) {
        setPartyMembers((prev) => {
          const withoutDup = prev.filter((m) => m.residentId !== rep.responderId);
          return [
            ...withoutDup.slice(0, 1),
            {
              residentId: rep.responderId,
              username: rep.responderUsername,
              outfitId: rep.responderOutfitId,
              ready: true,
            },
          ];
        });
        showBanner(`@${rep.responderUsername} joined your Co-op Party!`, 2600);
      } else {
        showBanner(`@${rep.responderUsername} declined the Co-op invite.`, 2400);
      }
    });
  }, [isOtherMissionActive, residentId, sessionId, showBanner, worldChannel]);

  // Private Co-op session channel
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase || mode !== 'coop' || !sessionId) {
      setCoopChannel(null);
      return;
    }

    const ch = supabase.channel(`christ-street:sleigh-coop:${sessionId}`);

    ch.on('broadcast', { event: 'sleigh_coop_start' }, (msg) => {
      const payload = msg.payload as {
        sessionId: string;
        hostId: string;
        partnerId: string;
      };
      if (!payload || payload.sessionId !== sessionId) return;
      if (payload.partnerId === residentId && runtimeRef.current.phase === 'PARTY_LOBBY') {
        startMissionPlaybackRef.current('coop', sessionId, false, payload.hostId);
      }
    });

    ch.on('broadcast', { event: 'sleigh_action' }, (msg) => {
      const act = msg.payload as {
        kind:
          | 'rescue_or_drive'
          | 'board_passenger'
          | 'dismount'
          | 'monster_hit'
          | 'sleigh_knockoff'
          | 'chase_started'
          | 'sleigh_delivered';
        actorId: string;
        wasAtCave?: boolean;
        x?: number;
        z?: number;
        rotY?: number;
        newHp?: number;
      };
      if (!act || act.actorId === residentId) return;
      const r = runtimeRef.current;

      if (act.kind === 'rescue_or_drive') {
        r.sleighState = 'driven';
        r.sleighDriverId = act.actorId;
        r.reboardTimer = 0;
        setReboardSecondsLeft(0);
        setDriverTaken(true);
        if (hasOnlinePartnerRef.current) {
          waitingForMoveRef.current = true;
          bothSeatedArmedRef.current = Boolean(r.sleighPassengerId);
          waitMoveOriginRef.current = { x: r.sleighX, z: r.sleighZ, elapsed: 0 };
          r.attackCooldown = Math.max(r.attackCooldown, 3.0);
          r.monsterAnim = r.sleighPassengerId ? 'roar' : 'idle';
          showBannerRef.current(
            r.sleighPassengerId
              ? 'BOTH READY! DRIVER: MOVE SLEIGH FORWARD!'
              : 'PARTNER IS DRIVER! SIT BACK TO DEFEND WITH SNOWBALLS!',
            3000
          );
        } else if (act.wasAtCave) {
          r.roarTimer = 0.7;
          r.monsterAnim = 'roar';
          showBannerRef.current('TEAMMATE TAKING SLEIGH! GET ON & DEFEND!', 3000);
        }
        setObjectiveText(
          r.sleighPassengerId
            ? 'ESCAPE TO SANTA WORKSHOP!'
            : 'BOARD THE SLEIGH REAR SEAT!'
        );
        commitPhaseRef.current('ESCAPING_TO_WORKSHOP');
      } else if (act.kind === 'board_passenger') {
        r.sleighState = 'driven';
        r.sleighPassengerId = act.actorId;
        r.reboardTimer = 0;
        setReboardSecondsLeft(0);
        setPassengerTaken(true);
        if (hasOnlinePartnerRef.current) {
          waitingForMoveRef.current = true;
          bothSeatedArmedRef.current = Boolean(r.sleighDriverId);
          waitMoveOriginRef.current = { x: r.sleighX, z: r.sleighZ, elapsed: 0 };
          r.attackCooldown = Math.max(r.attackCooldown, 3.0);
          r.monsterAnim = r.sleighDriverId ? 'roar' : 'idle';
          showBannerRef.current(
            r.sleighDriverId
              ? 'BOTH SEATED! DRIVE FORWARD TO START THE CHASE!'
              : 'PARTNER IN BACK SEAT! BOARD FRONT SEAT TO DRIVE!',
            3000
          );
        } else if (act.wasAtCave) {
          r.roarTimer = 0.7;
          r.monsterAnim = 'roar';
        }
        commitPhaseRef.current('ESCAPING_TO_WORKSHOP');
      } else if (act.kind === 'chase_started') {
        waitingForMoveRef.current = false;
        bothSeatedArmedRef.current = false;
        r.roarTimer = 0.45;
        r.attackCooldown = 1.4;
        setObjectiveText('MONSTER CHASING! BACK SEAT: SHOOT SNOWBALLS AT THE TROLL!');
        showBannerRef.current('MONSTER IS CHASING! BACK SEAT: ATTACK WITH SNOWBALLS!', 2800);
      } else if (act.kind === 'sleigh_delivered') {
        r.sleighState = 'delivered';
        r.sleighX = SLEIGH_WORKSHOP_HOME.x;
        r.sleighZ = SLEIGH_WORKSHOP_HOME.z;
        r.sleighRotY = SLEIGH_WORKSHOP_HOME.rotY;
        r.sleighSpeed = 0;
        r.sleighDriverId = null;
        r.sleighPassengerId = null;
        ridingSpeedRef.current = null;
        defenderAimRef.current.active = false;
        setIsDrivingSleigh(false);
        setIsSleighPassenger(false);
        setDriverTaken(false);
        setPassengerTaken(false);
        setNearCaveOrParkedSleigh(false);
        playerStateRef.current.x = SLEIGH_WORKSHOP_HOME.x + 2.6;
        playerStateRef.current.z = SLEIGH_WORKSHOP_HOME.z + 2.6;
        playerStateRef.current.y = getGroundSurfaceAt(
          playerStateRef.current.x,
          playerStateRef.current.z
        ).groundY;
        playerStateRef.current.anim = 'idle';
        r.deliveryCelebTimer = 2.2;
        if (!r.monsterDefeated) r.monsterAnim = 'walk';
        setObjectiveText('SLEIGH RETURNED TO SANTA!');
        commitPhaseRef.current('SLEIGH_DELIVERED');
        showBannerRef.current('SANTA GOT HIS 4-REINDEER SLEIGH BACK!', 2600);
      } else if (act.kind === 'sleigh_knockoff') {
        if (isDrivingSleighRef.current || isSleighPassengerRef.current) {
          dismountSleigh();
        }
        r.sleighDriverId = null;
        r.sleighPassengerId = null;
        setDriverTaken(false);
        setPassengerTaken(false);
        waitingForMoveRef.current = true;
        bothSeatedArmedRef.current = false;
        r.attackCooldown = 4.5;
        r.monsterPauseTimer = 1.1;
        r.reboardTimer = SLEIGH_REBOARD_SECONDS;
        setReboardSecondsLeft(SLEIGH_REBOARD_SECONDS);
        r.monsterAnim = 'idle';
        commitPhaseRef.current('WAITING_REBOARD');
        showBannerRef.current('MONSTER SWIPE! BOTH RE-BOARD THE SLEIGH!', 2800);
      } else if (act.kind === 'dismount') {
        if (r.sleighDriverId === act.actorId) {
          r.sleighDriverId = null;
          setDriverTaken(false);
        }
        if (r.sleighPassengerId === act.actorId) {
          r.sleighPassengerId = null;
          setPassengerTaken(false);
        }
        if (typeof act.x === 'number' && typeof act.z === 'number') {
          r.sleighX = act.x;
          r.sleighZ = act.z;
          r.sleighRotY = act.rotY ?? r.sleighRotY;
        }
      } else if (act.kind === 'monster_hit') {
        const nextHp = typeof act.newHp === 'number' ? act.newHp : Math.max(0, r.monsterHp - 1);
        r.monsterHp = nextHp;
        setMonsterHp(nextHp);
        defenderSplashesRef.current.push({
          id: `spl-${Date.now()}`,
          x: r.monsterX,
          y: 1.8,
          z: r.monsterZ,
          age: 0,
        });
        if (nextHp <= 0) {
          r.monsterDefeated = true;
          r.monsterStunnedTimer = 0;
          r.monsterAnim = 'defeated';
          showBannerRef.current('TEAMMATE KNOCKED OUT THE MONSTER! DRIVE HOME!', 3200);
        } else {
          r.monsterStunnedTimer = SLEIGH_MONSTER_STUN_SECONDS;
          r.monsterAnim = 'stunned';
          r.attackCooldown = Math.max(r.attackCooldown, SLEIGH_MONSTER_STUN_SECONDS + 1.0);
          showBannerRef.current(
            `DIRECT HIT! MONSTER KNOCKED DOWN! HP: ${nextHp}/${SLEIGH_MONSTER_MAX_HP}`,
            1800
          );
        }
      }
    });

    ch.on('broadcast', { event: 'sleigh_drive_pos' }, (msg) => {
      const d = msg.payload as {
        actorId: string;
        sleighX: number;
        sleighZ: number;
        sleighRotY: number;
        sleighSpeed: number;
      };
      if (!d || d.actorId === residentId || isDrivingSleighRef.current) return;
      const r = runtimeRef.current;
      lastDriveSyncReceivedAtRef.current = performance.now();
      r.sleighX = d.sleighX;
      r.sleighZ = d.sleighZ;
      r.sleighRotY = d.sleighRotY;
      r.sleighSpeed = d.sleighSpeed;
    });

    ch.on('broadcast', { event: 'sleigh_snowball' }, (msg) => {
      const b = msg.payload as {
        id: string;
        shooterId: string;
        startX: number;
        startY: number;
        startZ: number;
        vx: number;
        vy: number;
        vz: number;
      };
      if (!b || b.shooterId === residentId) return;
      defenderShotsRef.current.push({
        ...b,
        elapsed: 0,
        isLocal: false,
        hitResolved: false,
      });
    });

    ch.on('broadcast', { event: 'sleigh_sync' }, (msg) => {
      if (isHostRef.current) return;
      const sync = msg.payload as Partial<StolenSleighRuntimeState>;
      if (!sync) return;
      const r = runtimeRef.current;
      if (typeof sync.monsterX === 'number') r.monsterX = sync.monsterX;
      if (typeof sync.monsterZ === 'number') r.monsterZ = sync.monsterZ;
      if (typeof sync.monsterRotY === 'number') r.monsterRotY = sync.monsterRotY;
      if (sync.monsterAnim) r.monsterAnim = sync.monsterAnim;
      if (typeof sync.monsterHp === 'number' && sync.monsterHp < r.monsterHp) {
        r.monsterHp = sync.monsterHp;
        setMonsterHp(sync.monsterHp);
      }
      if (typeof sync.monsterDefeated === 'boolean') r.monsterDefeated = sync.monsterDefeated;
      if (typeof sync.monsterStunnedTimer === 'number') {
        r.monsterStunnedTimer = sync.monsterStunnedTimer;
      }
      if (sync.sleighState) r.sleighState = sync.sleighState;
      if (sync.sleighDriverId !== undefined) {
        r.sleighDriverId = sync.sleighDriverId;
        setDriverTaken(Boolean(sync.sleighDriverId));
      }
      if (sync.sleighPassengerId !== undefined) {
        r.sleighPassengerId = sync.sleighPassengerId;
        setPassengerTaken(Boolean(sync.sleighPassengerId));
      }
      if (
        sync.sleighDriverId !== residentId &&
        !isDrivingSleighRef.current &&
        performance.now() - lastDriveSyncReceivedAtRef.current > 180
      ) {
        if (typeof sync.sleighSpeed === 'number') r.sleighSpeed = sync.sleighSpeed;
        if (typeof sync.sleighX === 'number') r.sleighX = sync.sleighX;
        if (typeof sync.sleighZ === 'number') r.sleighZ = sync.sleighZ;
        if (typeof sync.sleighRotY === 'number') r.sleighRotY = sync.sleighRotY;
      }
      if (sync.phase && sync.phase !== r.phase && r.phase !== 'PLAYER_RECOVERY') {
        commitPhaseRef.current(sync.phase);
      }
    });

    ch.subscribe();
    setCoopChannel(ch);

    return () => {
      supabase.removeChannel(ch);
      setCoopChannel(null);
    };
  }, [mode, residentId, sessionId]);

  // Monitor Co-op friend online state & disconnect safely
  useEffect(() => {
    const r = runtimeRef.current;
    if (mode !== 'coop' || !sessionId) {
      hasOnlinePartnerRef.current = false;
      return;
    }

    const partner = partyMembers.find((m) => m.residentId !== residentId);
    const partnerOnline = partner
      ? onlinePlayers.some((p) => p.residentId === partner.residentId)
      : false;
    hasOnlinePartnerRef.current = partnerOnline;

    if (
      r.phase === 'IDLE' ||
      r.phase === 'MISSION_PREVIEW' ||
      r.phase === 'PARTY_LOBBY' ||
      r.phase === 'MISSION_COMPLETED'
    ) {
      return;
    }

    if (partner && !partnerOnline) {
      setPartnerDisconnectedNotice(
        `@${partner.username} disconnected. Drive Santa's Sleigh back safely!`
      );
      setIsHost(true);
      if (r.sleighDriverId === partner.residentId) {
        r.sleighDriverId = null;
        setDriverTaken(false);
      }
      if (r.sleighPassengerId === partner.residentId) {
        r.sleighPassengerId = null;
        setPassengerTaken(false);
      }
    }
  }, [mode, onlinePlayers, partyMembers, residentId, sessionId]);

  // Auto-finish completion/fail overlays back into open world cleanly
  useEffect(() => {
    if (phase !== 'MISSION_COMPLETED' && phase !== 'MISSION_FAILED') return;
    const t = window.setTimeout(() => {
      exitMissionToVillage();
    }, 3600);
    return () => window.clearTimeout(t);
  }, [exitMissionToVillage, phase]);

  // Keybindings: E (Start / Rescue / Drive / Exit), R (Sit Back Defender in Co-op), F (Throw Snowball)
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
      if (e.code === 'KeyE') {
        handlePrimarySleighKey();
      } else if (e.code === 'KeyR' && runtimeRef.current.mode === 'coop') {
        if (!isSleighPassengerRef.current && !runtimeRef.current.sleighPassengerId) {
          boardSleighAs('passenger');
        } else if (isSleighPassengerRef.current) {
          dismountSleigh();
        }
      } else if (e.code === 'KeyF' && isSleighPassengerRef.current) {
        throwDefenderSnowball();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [boardSleighAs, disabled, dismountSleigh, handlePrimarySleighKey, throwDefenderSnowball]);

  useEffect(() => {
    return () => {
      if (alertTimerRef.current !== null) {
        window.clearTimeout(alertTimerRef.current);
      }
    };
  }, []);

  /**
   * Frame-synced simulation for Opening Cinematic (Troll riding Sleigh + 4 Reindeer),
   * Cave wait, Rescue & Re-board 10s Timer, Troll AI, Defender Snowballs & Sleigh Delivery.
   */
  const stepStolenSleighFrame = useCallback(
    (dt: number) => {
      const clampedDt = Math.min(dt, 0.05);
      const r = runtimeRef.current;
      const p = playerStateRef.current;

      // 1. Pink Start Ring proximity
      if (r.phase === 'IDLE') {
        const near =
          !isOtherMissionActive &&
          Math.hypot(p.x - SLEIGH_START_RING.x, p.z - SLEIGH_START_RING.z) <=
            SLEIGH_START_RING.triggerRadius;
        if (near !== nearStartRing) setNearStartRing(near);
        return;
      }

      if (r.phase === 'MISSION_PREVIEW' || r.phase === 'PARTY_LOBBY') {
        return;
      }

      // 2. Opening Cinematic -> Troll hops INTO sleigh & rides off with 4 Reindeer!
      if (
        r.phase === 'OPENING_CINEMATIC' ||
        r.phase === 'MONSTER_STEALS_SLEIGH' ||
        r.phase === 'MONSTER_AT_CAVE'
      ) {
        r.cinematicElapsed += clampedDt;
        const t = r.cinematicElapsed;

        if (t < 1.6) {
          const dx = SLEIGH_WORKSHOP_HOME.x + 1.4 - r.monsterX;
          const dz = SLEIGH_WORKSHOP_HOME.z - r.monsterZ;
          const d = Math.hypot(dx, dz);
          if (d > 0.35) {
            r.monsterX += (dx / d) * 7.2 * clampedDt;
            r.monsterZ += (dz / d) * 7.2 * clampedDt;
            r.monsterRotY = lerpAngle(r.monsterRotY, Math.atan2(dx, dz), clampedDt * 8);
          }
          r.monsterAnim = 'walk';
          r.sleighSpeed = 0;
        } else if (t < 2.6) {
          if (r.phase === 'OPENING_CINEMATIC') {
            commitPhase('MONSTER_STEALS_SLEIGH');
            showBanner('THE MONSTER JUMPED INTO SANTA’S SLEIGH!', 2800);
          }
          r.monsterAnim = 'roar';
          r.santaReactionTimer = t - 1.6;
          r.sleighSpeed = 0;
        } else if (t < 6.4) {
          // Troll sits inside the sleigh holding reins while all 4 harnessed reindeer gallop East!
          r.sleighState = 'being_stolen';
          r.sleighSpeed = 18.0;
          r.monsterAnim = 'riding';

          const exitX = 56.0;
          const exitZ = 61.5;
          const dx = exitX - r.sleighX;
          const dz = exitZ - r.sleighZ;
          const d = Math.hypot(dx, dz);
          if (d > 0.4) {
            r.sleighX += (dx / d) * 18.5 * clampedDt;
            r.sleighZ += (dz / d) * 18.5 * clampedDt;
            r.sleighRotY = lerpAngle(r.sleighRotY, Math.atan2(dx, dz), clampedDt * 8);
          }
          r.monsterX = r.sleighX + Math.sin(r.sleighRotY) * 0.15;
          r.monsterZ = r.sleighZ + Math.cos(r.sleighRotY) * 0.15;
          r.monsterRotY = r.sleighRotY;
        } else if (t < 7.6) {
          if (r.phase !== 'MONSTER_AT_CAVE') {
            commitPhase('MONSTER_AT_CAVE');
            r.sleighX = STOLEN_SLEIGH_CAVE_REST.x;
            r.sleighZ = STOLEN_SLEIGH_CAVE_REST.z;
            r.sleighRotY = STOLEN_SLEIGH_CAVE_REST.rotY;
            r.sleighSpeed = 0;
            r.sleighState = 'at_cave';
            // Monster hides deep inside Cave until players actually rescue the sleigh!
            r.monsterX = TROLL_CAVE_GUARD_HOME.x;
            r.monsterZ = TROLL_CAVE_GUARD_HOME.z;
            r.monsterRotY = TROLL_CAVE_GUARD_HOME.rotY;
            r.monsterAnim = 'idle';
            showBanner('SLEIGH PARKED AT EAST CAVE! MONSTER HIDING INSIDE!', 2800);
          }
        } else {
          setObjectiveText('FIND & RESCUE THE STOLEN SLEIGH AT THE CAVE');
          commitPhase('PLAYER_NAVIGATING_TO_CAVE');
          showBanner('TRAVEL TO THE ICE CAVE & BOARD SANTA’S SLEIGH!', 3200);
        }
        return;
      }

      // 3. Knockback Recovery -> 10-second Re-Board Timer (Monster PAUSES until boarded!)
      if (r.phase === 'PLAYER_RECOVERY') {
        r.recoveryTimer = Math.max(0, r.recoveryTimer - clampedDt);
        const knocked = r.recoveryTimer > 0.25;
        setIsKnockedDown(knocked);
        if (knocked) {
          const nextX = p.x + r.knockbackVx * clampedDt;
          const nextZ = p.z + r.knockbackVz * clampedDt;
          const safe = resolveWorldCollision(nextX, nextZ, 0.48, colliders, PHASE1_BOUNDS);
          p.x = safe.x;
          p.z = safe.z;
          p.y = getGroundSurfaceAt(p.x, p.z).groundY;
          p.vx = 0;
          p.vz = 0;
          p.anim = 'idle';
          r.knockbackVx *= Math.pow(0.18, clampedDt);
          r.knockbackVz *= Math.pow(0.18, clampedDt);
        } else if (r.recoveryTimer <= 0) {
          setIsKnockedDown(false);
          r.reboardTimer = SLEIGH_REBOARD_SECONDS;
          setReboardSecondsLeft(SLEIGH_REBOARD_SECONDS);
          r.monsterAnim = 'idle';
          commitPhase('WAITING_REBOARD');
          showBanner('GET INTO THE SLEIGH WITHIN 10 SECONDS!', 3000);
        }
      }

      // 4. WAITING_REBOARD (10s countdown; Monster pauses & waits!)
      if (r.phase === 'WAITING_REBOARD') {
        r.monsterAnim = 'idle';
        r.reboardTimer = Math.max(0, r.reboardTimer - clampedDt);
        const ceilSec = Math.ceil(r.reboardTimer);
        setReboardSecondsLeft((prev) => (prev === ceilSec ? prev : ceilSec));

        // If a driver sits back into the sleigh in time -> handled inside boardSleighAs
        if (r.reboardTimer <= 0) {
          setReboardSecondsLeft(0);
          commitPhase('MISSION_FAILED');
          showBanner('TOO SLOW! FAILED TO RE-BOARD THE SLEIGH!', 3200);
          void finishStolenSleighAttempt(attemptIdRef.current, 'failed');
          return;
        }
      }

      // 5. Driven Sleigh + Rear Defender Seating & Redundant Driver-Sync Tracking
      if (r.sleighState === 'driven') {
        if (isDrivingSleighRef.current && r.sleighDriverId === residentId) {
          r.sleighX = p.x;
          r.sleighZ = p.z;
          r.sleighRotY = p.rotY;
          r.sleighSpeed = Math.hypot(p.vx, p.vz);
          p.anim = 'sit';
        } else {
          // Non-driving Co-op client (or Passenger): track sleigh from coopChannel OR worldChannel remoteMapRef fallback!
          if (r.sleighDriverId && r.sleighDriverId !== residentId) {
            const staleDriveSync =
              performance.now() - lastDriveSyncReceivedAtRef.current > 200;
            if (staleDriveSync) {
              const driverRemote = remoteMapRef.current.get(r.sleighDriverId);
              if (driverRemote) {
                const prevX = r.sleighX;
                const prevZ = r.sleighZ;
                r.sleighX = driverRemote.currentX;
                r.sleighZ = driverRemote.currentZ;
                r.sleighRotY = driverRemote.currentRotY;
                r.sleighSpeed =
                  clampedDt > 0
                    ? Math.hypot(r.sleighX - prevX, r.sleighZ - prevZ) / clampedDt
                    : 0;
              }
            }
          } else {
            r.sleighSpeed = 0;
          }

          if (isSleighPassengerRef.current) {
            // Perched cleanly on the rear sleigh platform step facing 180° BACKWARD toward Troll
            p.x = r.sleighX - Math.sin(r.sleighRotY) * SLEIGH_PASSENGER_BACK_OFFSET;
            p.z = r.sleighZ - Math.cos(r.sleighRotY) * SLEIGH_PASSENGER_BACK_OFFSET;
            p.y = getGroundSurfaceAt(p.x, p.z).groundY;
            p.rotY = r.sleighRotY + Math.PI;
            p.vx = 0;
            p.vz = 0;
            p.anim = 'sit';
          }
        }
      }

      // 6. Proximity prompts around Sleigh
      const activeBoardingPhase =
        r.phase === 'PLAYER_NAVIGATING_TO_CAVE' ||
        r.phase === 'ESCAPING_TO_WORKSHOP' ||
        r.phase === 'WAITING_REBOARD' ||
        r.phase === 'MONSTER_CHASE_ACTIVE';

      const nearSleigh =
        activeBoardingPhase &&
        !isDrivingSleighRef.current &&
        !isSleighPassengerRef.current &&
        Math.hypot(p.x - r.sleighX, p.z - r.sleighZ) <= 5.5;
      if (nearSleigh !== nearCaveOrParkedSleigh) {
        setNearCaveOrParkedSleigh(nearSleigh);
      }

      // 7. Rear Seat Defender Ballistic Aim Arc & Projectiles vs Troll Hitbox!
      const aim = defenderAimRef.current;
      if (
        isSleighPassengerRef.current &&
        r.phase === 'ESCAPING_TO_WORKSHOP' &&
        defenderAmmoRef.current > 0
      ) {
        aim.active = true;
        const backYaw = r.sleighRotY + Math.PI + aim.yawOffset;
        const sinY = Math.sin(backYaw);
        const cosY = Math.cos(backYaw);
        const startX = p.x + sinY * 0.45;
        const startY = p.y + 1.45;
        const startZ = p.z + cosY * 0.45;
        const horiz = Math.cos(aim.pitch) * SNOWBALL_SPEED;
        const vx = sinY * horiz;
        const vy = Math.sin(aim.pitch) * SNOWBALL_SPEED;
        const vz = cosY * horiz;

        const pts: Array<[number, number, number]> = [];
        let endX = startX;
        let endY = startY;
        let endZ = startZ;
        let hitTroll = false;

        for (let i = 0; i <= 32; i++) {
          const t = i * 0.055;
          const x = startX + vx * t;
          const y = startY + vy * t - 0.5 * SNOWBALL_GRAVITY * t * t;
          const z = startZ + vz * t;
          pts.push([x, Math.max(0.05, y), z]);

          if (!r.monsterDefeated && i > 1) {
            const distM = Math.hypot(x - r.monsterX, z - r.monsterZ);
            if (distM <= 1.85 && y >= 0 && y <= 3.35) {
              endX = r.monsterX;
              endY = y;
              endZ = r.monsterZ;
              hitTroll = true;
              break;
            }
          }
          const gy = getGroundSurfaceAt(x, z).groundY;
          if (y <= gy + 0.06) {
            endX = x;
            endY = gy + 0.06;
            endZ = z;
            break;
          }
          endX = x;
          endY = y;
          endZ = z;
        }
        aim.arcPoints = pts;
        aim.landingX = endX;
        aim.landingY = endY;
        aim.landingZ = endZ;
        aim.lockedTargetLabel = hitTroll ? 'Frost Troll' : null;
        setMonsterLocked((prev) => (prev === hitTroll ? prev : hitTroll));
      } else {
        aim.active = false;
        setMonsterLocked(false);
      }

      // Advance flying Defender snowballs
      const shots = defenderShotsRef.current;
      const splashes = defenderSplashesRef.current;
      for (let i = shots.length - 1; i >= 0; i--) {
        const sb = shots[i];
        sb.elapsed += clampedDt;
        const t = sb.elapsed;
        const x = sb.startX + sb.vx * t;
        const y = sb.startY + sb.vy * t - 0.5 * SNOWBALL_GRAVITY * t * t;
        const z = sb.startZ + sb.vz * t;
        let done = false;

        if (sb.isLocal && !sb.hitResolved && !r.monsterDefeated) {
          const dTroll = Math.hypot(x - r.monsterX, z - r.monsterZ);
          if (dTroll <= 1.9 && y >= 0 && y <= 3.4) {
            sb.hitResolved = true;
            done = true;
            splashes.push({ id: `sp-${sb.id}`, x, y: Math.max(1.1, y), z, age: 0 });
            const nextHp = Math.max(0, r.monsterHp - 1);
            r.monsterHp = nextHp;
            setMonsterHp(nextHp);

            if (nextHp <= 0) {
              r.monsterDefeated = true;
              r.monsterStunnedTimer = 0;
              r.monsterAnim = 'defeated';
              showBanner('MONSTER DEFEATED! DRIVE HOME TO SANTA!', 3400);
            } else {
              // Stagger / knock Monster flat onto snow for 2.2s, then it gets back up and chases!
              r.monsterStunnedTimer = SLEIGH_MONSTER_STUN_SECONDS;
              r.monsterAnim = 'stunned';
              r.attackCooldown = Math.max(
                r.attackCooldown,
                SLEIGH_MONSTER_STUN_SECONDS + 1.0
              );
              showBanner(
                `DIRECT HIT! MONSTER DOWN! HP: ${nextHp}/${SLEIGH_MONSTER_MAX_HP}`,
                1800
              );
            }

            coopChannel
              ?.send({
                type: 'broadcast',
                event: 'sleigh_action',
                payload: { kind: 'monster_hit', actorId: residentId, newHp: nextHp },
              })
              .catch(() => {});
          }
        }

        const gy = getGroundSurfaceAt(x, z).groundY;
        if (!done && (y <= gy + 0.05 || t > 3.5)) {
          done = true;
          splashes.push({ id: `spg-${sb.id}`, x, y: gy + 0.15, z, age: 0 });
        }
        if (done) shots.splice(i, 1);
      }

      for (let i = splashes.length - 1; i >= 0; i--) {
        splashes[i].age += clampedDt;
        if (splashes[i].age > 0.55) splashes.splice(i, 1);
      }

      // 8. Monster AI (Stays inside Cave during PLAYER_NAVIGATING_TO_CAVE, pauses during WAITING_REBOARD, stops if defeated!)
      if (r.attackCooldown > 0) r.attackCooldown = Math.max(0, r.attackCooldown - clampedDt);

      const chasingAllowed =
        (r.phase === 'MONSTER_CHASE_ACTIVE' || r.phase === 'ESCAPING_TO_WORKSHOP') &&
        !r.monsterDefeated;

      const needTwoCoopSeats = mode === 'coop' && hasOnlinePartnerRef.current;
      const allCoopSeatsReady = needTwoCoopSeats
        ? Boolean(r.sleighDriverId && r.sleighPassengerId)
        : Boolean(r.sleighDriverId);

      if (r.phase === 'PLAYER_NAVIGATING_TO_CAVE') {
        // Stay hidden inside the Ice Cave until the player actually rescues the sleigh!
        r.monsterX = TROLL_CAVE_GUARD_HOME.x;
        r.monsterZ = TROLL_CAVE_GUARD_HOME.z;
        r.monsterRotY = TROLL_CAVE_GUARD_HOME.rotY;
        r.monsterAnim = 'idle';
      } else if (waitingForMoveRef.current) {
        // In Co-op: wait until BOTH driver & passenger sit AND driver drives the sleigh away (>= 6 units)!
        // In Solo: wait until player moves sleigh away or brief recovery window elapses.
        r.attackCooldown = Math.max(r.attackCooldown, 2.2);

        if (needTwoCoopSeats && !allCoopSeatsReady) {
          bothSeatedArmedRef.current = false;
          waitMoveOriginRef.current = { x: r.sleighX, z: r.sleighZ, elapsed: 0 };
          r.monsterAnim = r.sleighX > 282 ? 'idle' : 'roar';
          r.monsterRotY = lerpAngle(
            r.monsterRotY,
            Math.atan2(r.sleighX - r.monsterX, r.sleighZ - r.monsterZ),
            clampedDt * 5
          );
        } else {
          if (!bothSeatedArmedRef.current) {
            bothSeatedArmedRef.current = true;
            waitMoveOriginRef.current = { x: r.sleighX, z: r.sleighZ, elapsed: 0 };
          }
          waitMoveOriginRef.current.elapsed += clampedDt;
          const movedSinceBoard = Math.hypot(
            r.sleighX - waitMoveOriginRef.current.x,
            r.sleighZ - waitMoveOriginRef.current.z
          );
          r.monsterAnim = 'roar';
          r.monsterRotY = lerpAngle(
            r.monsterRotY,
            Math.atan2(r.sleighX - r.monsterX, r.sleighZ - r.monsterZ),
            clampedDt * 8
          );
          const readyToChase = needTwoCoopSeats
            ? movedSinceBoard >= 6.0
            : movedSinceBoard >= 6.5 || waitMoveOriginRef.current.elapsed >= 3.2;

          if (readyToChase) {
            waitingForMoveRef.current = false;
            bothSeatedArmedRef.current = false;
            r.roarTimer = 0.65;
            r.attackCooldown = 1.6;
            if (needTwoCoopSeats) {
              setObjectiveText('MONSTER CHASING! BACK SEAT: SHOOT SNOWBALLS AT THE TROLL!');
              showBanner('MONSTER IS CHASING! BACK SEAT: ATTACK WITH SNOWBALLS!', 2800);
              coopChannel
                ?.send({
                  type: 'broadcast',
                  event: 'sleigh_action',
                  payload: { kind: 'chase_started', actorId: residentId },
                })
                .catch(() => {});
            }
          }
        }
      } else if (chasingAllowed && (mode === 'solo' || isHostRef.current)) {
        if (r.roarTimer > 0) {
          r.roarTimer = Math.max(0, r.roarTimer - clampedDt);
          r.monsterAnim = 'roar';
          // Step out of cave doorway smoothly as roar ends
          if (r.monsterX > 296) {
            r.monsterX -= 6.5 * clampedDt;
            r.monsterRotY = -Math.PI / 2;
          }
        } else if (r.monsterStunnedTimer > 0) {
          // Monster falls flat when struck by a snowball, then pushes upright & resumes chasing!
          r.monsterStunnedTimer = Math.max(0, r.monsterStunnedTimer - clampedDt);
          r.monsterAnim = 'stunned';
        } else if (r.monsterPauseTimer > 0) {
          r.monsterPauseTimer = Math.max(0, r.monsterPauseTimer - clampedDt);
          r.monsterAnim = 'attack';
        } else {
          // Chase the rescued sleigh / driver!
          const chaseTargetX = r.sleighState === 'driven' ? r.sleighX : p.x;
          const chaseTargetZ = r.sleighState === 'driven' ? r.sleighZ : p.z;
          const dist = Math.hypot(chaseTargetX - r.monsterX, chaseTargetZ - r.monsterZ);
          // In Co-op with active driver & passenger moving, trail cleanly right behind sleigh for fair snowball aim
          const coopTrailActive =
            mode === 'coop' &&
            r.sleighState === 'driven' &&
            Boolean(r.sleighDriverId) &&
            Boolean(r.sleighPassengerId) &&
            r.sleighSpeed > 3.0;
          const chaseSpeed = coopTrailActive
            ? dist > 18
              ? 17.5
              : dist < 4.2
                ? 11.5
                : 15.2
            : dist > 26
              ? 18.2
              : 16.0;
          const nav = stepMonsterNav(
            r.monsterX,
            r.monsterZ,
            chaseTargetX,
            chaseTargetZ,
            chaseSpeed,
            clampedDt,
            colliders,
            r
          );
          r.monsterX = nav.x;
          r.monsterZ = nav.z;
          r.monsterRotY = lerpAngle(r.monsterRotY, nav.yaw, clampedDt * 8);
          r.monsterAnim = 'run';
        }
      }

      // Check Monster Hit ONLY when chasing actively (never while stunned/down, hiding, waiting for partner, or during 10s Re-board!)
      // In Co-op, never eject the driver while driving smoothly so the rear defender can battle the Troll cleanly.
      const allowCoopSwipe =
        mode === 'solo' ||
        (!isSleighPassengerRef.current &&
          (r.sleighState !== 'driven' || r.sleighSpeed < 2.2));
      if (
        chasingAllowed &&
        allowCoopSwipe &&
        !waitingForMoveRef.current &&
        r.attackCooldown <= 0 &&
        r.roarTimer <= 0 &&
        r.monsterStunnedTimer <= 0 &&
        !r.monsterDefeated
      ) {
        const distMe = Math.hypot(p.x - r.monsterX, p.z - r.monsterZ);
        if (distMe <= 2.35) {
          const awayX = distMe > 0.01 ? (p.x - r.monsterX) / distMe : Math.sin(r.monsterRotY);
          const awayZ = distMe > 0.01 ? (p.z - r.monsterZ) / distMe : Math.cos(r.monsterRotY);

          if (isDrivingSleighRef.current || isSleighPassengerRef.current) {
            dismountSleigh();
          } else if (isRidingBike) {
            forceDismountBike();
          }

          if (r.mode === 'coop') {
            r.sleighDriverId = null;
            r.sleighPassengerId = null;
            setDriverTaken(false);
            setPassengerTaken(false);
            waitingForMoveRef.current = true;
            bothSeatedArmedRef.current = false;
            coopChannel
              ?.send({
                type: 'broadcast',
                event: 'sleigh_action',
                payload: { kind: 'sleigh_knockoff', actorId: residentId },
              })
              .catch(() => {});
          }

          r.attackCooldown = 4.5;
          r.recoveryTimer = 1.0;
          r.monsterPauseTimer = 1.1;
          r.knockbackVx = awayX * 16.5;
          r.knockbackVz = awayZ * 16.5;
          setIsKnockedDown(true);
          commitPhase('PLAYER_RECOVERY');
          showBanner('MONSTER SWIPE! GET BACK INTO THE SLEIGH!', 2600);
        }
      }

      // 9. Sleigh Delivery at Santa's Workshop!
      if (
        (r.phase === 'ESCAPING_TO_WORKSHOP' || r.phase === 'SLEIGH_RESCUED') &&
        r.sleighState === 'driven' &&
        Math.hypot(r.sleighX - SLEIGH_WORKSHOP_HOME.x, r.sleighZ - SLEIGH_WORKSHOP_HOME.z) <=
          8.0
      ) {
        r.sleighState = 'delivered';
        r.sleighX = SLEIGH_WORKSHOP_HOME.x;
        r.sleighZ = SLEIGH_WORKSHOP_HOME.z;
        r.sleighRotY = SLEIGH_WORKSHOP_HOME.rotY;
        r.sleighSpeed = 0;
        r.sleighDriverId = null;
        r.sleighPassengerId = null;
        ridingSpeedRef.current = null;
        defenderAimRef.current.active = false;
        setIsDrivingSleigh(false);
        setIsSleighPassenger(false);
        setDriverTaken(false);
        setPassengerTaken(false);
        setNearCaveOrParkedSleigh(false);

        // Place player cleanly beside Santa (outside the returned sleigh collider)
        p.x = SLEIGH_WORKSHOP_HOME.x + 2.6;
        p.z = SLEIGH_WORKSHOP_HOME.z + 2.6;
        p.y = getGroundSurfaceAt(p.x, p.z).groundY;
        p.rotY = -0.8;
        p.vx = 0;
        p.vz = 0;
        p.anim = 'idle';

        if (mode === 'coop') {
          coopChannel
            ?.send({
              type: 'broadcast',
              event: 'sleigh_action',
              payload: { kind: 'sleigh_delivered', actorId: residentId },
            })
            .catch(() => {});
        }

        r.deliveryCelebTimer = 2.2;
        if (!r.monsterDefeated) r.monsterAnim = 'walk';
        setObjectiveText('SLEIGH RETURNED TO SANTA!');
        commitPhase('SLEIGH_DELIVERED');
        showBanner('SANTA GOT HIS 4-REINDEER SLEIGH BACK!', 2600);
      }

      // 10. Celebration -> Solo 200-Coin Reward / Co-op Completion
      if (r.phase === 'SLEIGH_DELIVERED') {
        r.deliveryCelebTimer = Math.max(0, r.deliveryCelebTimer - clampedDt);
        if (!r.monsterDefeated) {
          const nav = stepMonsterNav(
            r.monsterX,
            r.monsterZ,
            r.monsterX + 18,
            r.monsterZ + 12,
            4.0,
            clampedDt,
            colliders,
            r
          );
          r.monsterX = nav.x;
          r.monsterZ = nav.z;
          r.monsterRotY = lerpAngle(r.monsterRotY, nav.yaw, clampedDt * 5);
          r.monsterAnim = 'walk';
        }

        if (r.deliveryCelebTimer <= 0 && !rewardClaimedRef.current) {
          rewardClaimedRef.current = true;
          commitPhase('MISSION_COMPLETED');
          if (mode === 'solo') {
            const aid = attemptIdRef.current ?? `local-sleigh-${Date.now()}`;
            void claimStolenSleighSoloReward(residentId, aid).then((res) => {
              onBalanceChange(res.balance);
              if (res.ok) setLastAwardedCoins(res.awarded);
            });
          } else {
            void finishStolenSleighAttempt(attemptIdRef.current, 'completed');
          }
        }
      }

      // 11a. Smooth 15 Hz Co-op Driver Sleigh Broadcast (works for either Host or Guest driver!)
      if (mode === 'coop' && isDrivingSleighRef.current && coopChannel) {
        const now = performance.now();
        if (now - lastDriveSyncRef.current >= 65) {
          lastDriveSyncRef.current = now;
          coopChannel
            .send({
              type: 'broadcast',
              event: 'sleigh_drive_pos',
              payload: {
                actorId: residentId,
                sleighX: Number(r.sleighX.toFixed(2)),
                sleighZ: Number(r.sleighZ.toFixed(2)),
                sleighRotY: Number(r.sleighRotY.toFixed(3)),
                sleighSpeed: Number(r.sleighSpeed.toFixed(2)),
              },
            })
            .catch(() => {});
        }
      }

      // 11b. Host Co-op Broadcast Sync (~10 Hz to stay well under Supabase Realtime rate limits)
      if (mode === 'coop' && isHostRef.current && coopChannel) {
        const now = performance.now();
        if (now - lastSyncSentRef.current >= 95) {
          lastSyncSentRef.current = now;
          coopChannel
            .send({
              type: 'broadcast',
              event: 'sleigh_sync',
              payload: {
                phase: r.phase,
                monsterX: Number(r.monsterX.toFixed(2)),
                monsterZ: Number(r.monsterZ.toFixed(2)),
                monsterRotY: Number(r.monsterRotY.toFixed(2)),
                monsterAnim: r.monsterAnim,
                monsterHp: r.monsterHp,
                monsterDefeated: r.monsterDefeated,
                monsterStunnedTimer: Number(r.monsterStunnedTimer.toFixed(2)),
                sleighX: Number(r.sleighX.toFixed(2)),
                sleighZ: Number(r.sleighZ.toFixed(2)),
                sleighRotY: Number(r.sleighRotY.toFixed(3)),
                sleighSpeed: Number(r.sleighSpeed.toFixed(2)),
                sleighState: r.sleighState,
                sleighDriverId: r.sleighDriverId,
                sleighPassengerId: r.sleighPassengerId,
              },
            })
            .catch(() => {});
        }
      }
    },
    [
      colliders,
      commitPhase,
      coopChannel,
      dismountSleigh,
      forceDismountBike,
      isOtherMissionActive,
      isRidingBike,
      mode,
      nearCaveOrParkedSleigh,
      nearStartRing,
      onBalanceChange,
      playerStateRef,
      remoteMapRef,
      residentId,
      ridingSpeedRef,
      showBanner,
    ]
  );

  const isPrivateMissionActive =
    phase !== 'IDLE' && phase !== 'MISSION_PREVIEW' && phase !== 'PARTY_LOBBY';

  const isCinematicActive =
    phase === 'OPENING_CINEMATIC' ||
    phase === 'MONSTER_STEALS_SLEIGH' ||
    phase === 'MONSTER_AT_CAVE' ||
    phase === 'SLEIGH_DELIVERED';

  const isChaseCameraActive =
    phase === 'PLAYER_NAVIGATING_TO_CAVE' ||
    phase === 'MONSTER_CHASE_ACTIVE' ||
    phase === 'SLEIGH_RESCUED' ||
    phase === 'ESCAPING_TO_WORKSHOP' ||
    phase === 'WAITING_REBOARD' ||
    phase === 'PLAYER_RECOVERY';

  const shouldFreezeControls = isCinematicActive;

  const isPlayerStunned =
    phase === 'PLAYER_RECOVERY' && runtimeRef.current.recoveryTimer > 0.25;

  const missionSessionId =
    mode === 'coop' && sessionId && isPrivateMissionActive
      ? sessionId
      : isPrivateMissionActive
        ? `solo-sleigh-${residentId}`
        : null;

  return {
    phase,
    mode,
    runtimeRef,
    nearStartRing,
    nearCaveOrParkedSleigh,
    driverTaken,
    passengerTaken,
    isDrivingSleigh,
    isSleighPassenger,
    isKnockedDown,
    reboardSecondsLeft,
    defenderAmmo,
    monsterHp,
    monsterLocked,
    objectiveText,
    alertBanner,
    lastAwardedCoins,
    partyMembers,
    eligibleCoopFriends,
    incomingInvite,
    partnerDisconnectedNotice,
    isHost,
    isPrivateMissionActive,
    isCinematicActive,
    isChaseCameraActive,
    shouldFreezeControls,
    isPlayerStunned,
    missionSessionId,
    defenderAimRef,
    defenderShotsRef,
    defenderSplashesRef,
    openMissionPreview,
    closeMissionPreview,
    startSoloMission,
    enterCoopLobbyAsHost,
    sendCoopInvite,
    acceptIncomingInvite,
    declineIncomingInvite,
    launchCoopMission,
    boardSleighAs,
    dismountSleigh,
    handlePrimarySleighKey,
    throwDefenderSnowball,
    exitMissionToVillage,
    stepStolenSleighFrame,
  };
}
