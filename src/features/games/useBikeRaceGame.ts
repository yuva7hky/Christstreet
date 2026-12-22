import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { VEHICLE_CATALOG } from '../../data/bikes';
import { getGroundSurfaceAt } from '../../game/physics/ground';
import { getSupabaseClient } from '../../lib/supabaseClient';
import type { PlayerRuntimeState } from '../../types/game';
import type {
  PresencePlayerMeta,
  RemotePlayerRuntime,
} from '../multiplayer/multiplayerTypes';
import {
  claimBikeRaceReward,
  finishBikeRaceAttempt,
  startBikeRaceAttempt,
} from './bikeRaceService';
import {
  BIKE_RACE_BUMP_DISTANCE,
  BIKE_RACE_BUMP_SLOW_DURATION,
  BIKE_RACE_BUMP_SPEED_FACTOR,
  BIKE_RACE_CHECKPOINT_TRIGGER_RADIUS,
  BIKE_RACE_CHECKPOINTS,
  BIKE_RACE_GRID_COUNTDOWN_SEC,
  BIKE_RACE_GRID_SLOTS,
  BIKE_RACE_MAX_PLAYERS,
  BIKE_RACE_NPC_WAYPOINTS,
  BIKE_RACE_PORTAL,
  BIKE_RACE_REWARD_COINS,
  BIKE_RACE_SOLO_DURATION_SEC,
  type BikeRaceMode,
  type BikeRacePhase,
  type BikeRaceRuntimeState,
  type RaceGridBikeVisual,
  type RaceInviteBanner,
  type RaceNpcRacerState,
  type RaceParticipantInfo,
} from './bikeRaceTypes';

interface UseBikeRaceGameOptions {
  worldChannel: RealtimeChannel | null;
  residentId: string;
  username: string;
  outfitId: string;
  onlinePlayers: PresencePlayerMeta[];
  remoteMapRef: React.MutableRefObject<Map<string, RemotePlayerRuntime>>;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  ridingSpeedRef: React.MutableRefObject<number | null>;
  speedMultiplierRef: React.MutableRefObject<number>;
  isOtherMissionActive: boolean;
  isRidingVillageBike: boolean;
  forceDismountVillageBike: () => boolean;
  onBalanceChange: (nextBalance: number) => void;
  disabled: boolean;
}

const NPC_RACER_ROSTER: Array<{
  id: string;
  username: string;
  outfitId: string;
  basePace: number;
  laneOffset: number;
}> = [
  { id: 'race-npc-1', username: 'Blaze Elf', outfitId: 'cozy-knight', basePace: 16.4, laneOffset: -1.1 },
  { id: 'race-npc-2', username: 'Turbo Holly', outfitId: 'cozy-wizard', basePace: 15.8, laneOffset: 1.1 },
  { id: 'race-npc-3', username: 'Frost Rider', outfitId: 'cozy-explorer', basePace: 15.1, laneOffset: -0.55 },
  { id: 'race-npc-4', username: 'Candy Dash', outfitId: 'cozy-hatter', basePace: 14.5, laneOffset: 0.6 },
];

function lerpAngle(current: number, target: number, factor: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.min(1, factor);
}

function createInitialNpcs(): RaceNpcRacerState[] {
  return NPC_RACER_ROSTER.map((spec, idx) => {
    const slot = BIKE_RACE_GRID_SLOTS[idx];
    return {
      id: spec.id,
      username: spec.username,
      outfitId: spec.outfitId,
      x: slot.x,
      y: getGroundSurfaceAt(slot.x, slot.z).groundY,
      z: slot.z,
      rotY: slot.rotY,
      speed: 0,
      basePace: spec.basePace,
      laneOffset: spec.laneOffset,
      waypointIndex: 0,
      checkpointsPassed: 0,
      slowTimer: 0,
      finished: false,
      finishTime: null,
    };
  });
}

function createGridBikesForCount(count: number): RaceGridBikeVisual[] {
  return BIKE_RACE_GRID_SLOTS.slice(0, count).map((slot) => ({
    slotIndex: slot.slotIndex,
    x: slot.x,
    z: slot.z,
    rotY: slot.rotY,
    occupiedByResidentId: null,
    occupiedByName: null,
  }));
}

function formatOrdinal(rank: number): string {
  if (rank === 1) return '1st';
  if (rank === 2) return '2nd';
  if (rank === 3) return '3rd';
  return `${rank}th`;
}

export function useBikeRaceGame({
  worldChannel,
  residentId,
  username,
  outfitId,
  onlinePlayers,
  remoteMapRef,
  playerStateRef,
  ridingSpeedRef,
  speedMultiplierRef,
  isOtherMissionActive,
  isRidingVillageBike,
  forceDismountVillageBike,
  onBalanceChange,
  disabled,
}: UseBikeRaceGameOptions) {
  const [phase, setPhase] = useState<BikeRacePhase>('IDLE');
  const [mode, setMode] = useState<BikeRaceMode>('solo');
  const [nearPortal, setNearPortal] = useState(false);
  const [nearGridBikeSlot, setNearGridBikeSlot] = useState<number | null>(null);
  const [isSeatedOnRaceBike, setIsSeatedOnRaceBike] = useState(false);
  const [raceSessionId, setRaceSessionId] = useState<string | null>(null);
  const [hostResidentId, setHostResidentId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<RaceParticipantInfo[]>([]);
  const [invitedIds, setInvitedIds] = useState<string[]>([]);
  const [pendingInvite, setPendingInvite] = useState<RaceInviteBanner | null>(null);
  const [countdownDigit, setCountdownDigit] = useState<number>(BIKE_RACE_GRID_COUNTDOWN_SEC);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number>(BIKE_RACE_SOLO_DURATION_SEC);
  const [checkpointIndex, setCheckpointIndex] = useState<number>(0);
  const [rank, setRank] = useState<number>(1);
  const [totalRacers, setTotalRacers] = useState<number>(5);
  const [bumpNotice, setBumpNotice] = useState(false);
  const [resultSubtitle, setResultSubtitle] = useState<string>('');
  const [alertBanner, setAlertBanner] = useState<string | null>(null);

  const phaseRef = useRef<BikeRacePhase>(phase);
  phaseRef.current = phase;
  const modeRef = useRef<BikeRaceMode>(mode);
  modeRef.current = mode;
  const seatedRef = useRef<boolean>(isSeatedOnRaceBike);
  seatedRef.current = isSeatedOnRaceBike;
  const nearPortalRef = useRef<boolean>(nearPortal);
  nearPortalRef.current = nearPortal;
  const nearGridSlotRef = useRef<number | null>(nearGridBikeSlot);
  nearGridSlotRef.current = nearGridBikeSlot;

  const attemptIdRef = useRef<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  sessionIdRef.current = raceSessionId;
  const hostIdRef = useRef<string | null>(hostResidentId);
  hostIdRef.current = hostResidentId;
  const participantsRef = useRef<RaceParticipantInfo[]>(participants);
  participantsRef.current = participants;

  const winnerClaimedRef = useRef<boolean>(false);
  const localSlotRef = useRef<number | null>(null);
  const raceElapsedRef = useRef<number>(0);
  const syncAccumulatorRef = useRef<number>(0);
  const alertTimerRef = useRef<number | null>(null);
  const autoExitTimerRef = useRef<number | null>(null);
  const raceChannelRef = useRef<RealtimeChannel | null>(null);
  const bumpNoticeRef = useRef<boolean>(false);
  const remoteProgressRef = useRef<
    Map<string, { checkpointsPassed: number; distToNext: number; finished: boolean }>
  >(new Map());

  const runtimeRef = useRef<BikeRaceRuntimeState>({
    phase: 'IDLE',
    mode: 'solo',
    npcs: [],
    gridBikes: [],
    nextCheckpointIndex: 0,
    bumpSlowTimer: 0,
    bumpBannerTimer: 0,
    countdownRemaining: BIKE_RACE_GRID_COUNTDOWN_SEC,
    raceTimeRemaining: BIKE_RACE_SOLO_DURATION_SEC,
    rank: 1,
    totalRacers: 5,
  });

  const showBanner = useCallback((msg: string, durationMs = 2600) => {
    setAlertBanner(msg);
    if (alertTimerRef.current !== null) window.clearTimeout(alertTimerRef.current);
    alertTimerRef.current = window.setTimeout(() => {
      setAlertBanner(null);
      alertTimerRef.current = null;
    }, durationMs);
  }, []);

  const cleanupRaceChannel = useCallback(() => {
    const ch = raceChannelRef.current;
    if (ch) {
      const supabase = getSupabaseClient();
      supabase?.removeChannel(ch);
      raceChannelRef.current = null;
    }
  }, []);

  const resetToVillage = useCallback(() => {
    if (autoExitTimerRef.current !== null) {
      window.clearTimeout(autoExitTimerRef.current);
      autoExitTimerRef.current = null;
    }
    cleanupRaceChannel();
    if (ridingSpeedRef.current === VEHICLE_CATALOG.motorcycle.rideSpeed && seatedRef.current) {
      ridingSpeedRef.current = null;
    }
    speedMultiplierRef.current = 1;
    winnerClaimedRef.current = false;
    localSlotRef.current = null;
    raceElapsedRef.current = 0;
    remoteProgressRef.current.clear();

    runtimeRef.current = {
      phase: 'IDLE',
      mode: 'solo',
      npcs: [],
      gridBikes: [],
      nextCheckpointIndex: 0,
      bumpSlowTimer: 0,
      bumpBannerTimer: 0,
      countdownRemaining: BIKE_RACE_GRID_COUNTDOWN_SEC,
      raceTimeRemaining: BIKE_RACE_SOLO_DURATION_SEC,
      rank: 1,
      totalRacers: 5,
    };

    setIsSeatedOnRaceBike(false);
    seatedRef.current = false;
    setNearGridBikeSlot(null);
    nearGridSlotRef.current = null;
    setRaceSessionId(null);
    setHostResidentId(null);
    setParticipants([]);
    setInvitedIds([]);
    setCheckpointIndex(0);
    setRank(1);
    setBumpNotice(false);
    bumpNoticeRef.current = false;
    setResultSubtitle('');
    setPhase('IDLE');
    phaseRef.current = 'IDLE';
  }, [cleanupRaceChannel, ridingSpeedRef, speedMultiplierRef]);

  const scheduleAutoExit = useCallback(() => {
    if (autoExitTimerRef.current !== null) window.clearTimeout(autoExitTimerRef.current);
    autoExitTimerRef.current = window.setTimeout(() => {
      autoExitTimerRef.current = null;
      resetToVillage();
    }, 4200);
  }, [resetToVillage]);

  const quitBikeRace = useCallback(() => {
    if (attemptIdRef.current && phaseRef.current !== 'MISSION_SUCCESS') {
      void finishBikeRaceAttempt(attemptIdRef.current, 'cancelled');
    }
    attemptIdRef.current = null;
    resetToVillage();
  }, [resetToVillage]);

  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  const isOtherMissionActiveRef = useRef(isOtherMissionActive);
  isOtherMissionActiveRef.current = isOtherMissionActive;
  const isRidingVillageBikeRef = useRef(isRidingVillageBike);
  isRidingVillageBikeRef.current = isRidingVillageBike;
  const forceDismountVillageBikeRef = useRef(forceDismountVillageBike);
  forceDismountVillageBikeRef.current = forceDismountVillageBike;
  const onBalanceChangeRef = useRef(onBalanceChange);
  onBalanceChangeRef.current = onBalanceChange;
  const setupMultiplayerChannelRef = useRef<(sId: string, hostId: string) => void>(() => {});
  const showBannerRef = useRef(showBanner);
  showBannerRef.current = showBanner;

  const finishRaceAsWinner = useCallback(async () => {
    if (winnerClaimedRef.current) return;
    winnerClaimedRef.current = true;

    runtimeRef.current.phase = 'MISSION_SUCCESS';
    setPhase('MISSION_SUCCESS');
    phaseRef.current = 'MISSION_SUCCESS';
    setRank(1);
    setResultSubtitle(`1st Place • +${BIKE_RACE_REWARD_COINS} ChristCoins Earned`);
    speedMultiplierRef.current = 1;

    if (modeRef.current === 'multiplayer' && raceChannelRef.current) {
      void raceChannelRef.current.send({
        type: 'broadcast',
        event: 'race_winner',
        payload: {
          winnerId: residentId,
          winnerName: username,
        },
      });
    }

    const attemptId = attemptIdRef.current;
    if (attemptId) {
      const res = await claimBikeRaceReward(residentId, attemptId);
      if (res.ok) {
        onBalanceChange(res.balance);
      }
      attemptIdRef.current = null;
    }

    scheduleAutoExit();
  }, [onBalanceChange, residentId, scheduleAutoExit, speedMultiplierRef, username]);

  const finishRaceAsFailed = useCallback(
    (reason: string) => {
      if (winnerClaimedRef.current) return;
      winnerClaimedRef.current = true;

      runtimeRef.current.phase = 'MISSION_FAILED';
      setPhase('MISSION_FAILED');
      phaseRef.current = 'MISSION_FAILED';
      setResultSubtitle(reason);
      speedMultiplierRef.current = 1;

      if (attemptIdRef.current) {
        void finishBikeRaceAttempt(attemptIdRef.current, 'failed');
        attemptIdRef.current = null;
      }

      scheduleAutoExit();
    },
    [scheduleAutoExit, speedMultiplierRef]
  );

  // Open Mission Preview modal when near the Start Portal
  const openMissionModal = useCallback(() => {
    if (disabled || isOtherMissionActive || phaseRef.current !== 'IDLE') return;
    setPhase('MISSION_PREVIEW');
    phaseRef.current = 'MISSION_PREVIEW';
  }, [disabled, isOtherMissionActive]);

  const closeMissionModal = useCallback(() => {
    if (phaseRef.current === 'MISSION_PREVIEW') {
      setPhase('IDLE');
      phaseRef.current = 'IDLE';
    }
  }, []);

  // =========================================================================
  // SOLO START: 1 Player (Bullet Bike) + 4 AI NPC Bullet Bikers on Start Grid
  // =========================================================================
  const startSoloRace = useCallback(async () => {
    if (isOtherMissionActive || disabled) return;
    if (isRidingVillageBike) {
      forceDismountVillageBike();
    }

    const sessionKey = `solo-${residentId}-${Date.now()}`;
    const npcs = createInitialNpcs();
    const playerSlot = BIKE_RACE_GRID_SLOTS[4];

    const p = playerStateRef.current;
    p.x = playerSlot.x;
    p.z = playerSlot.z;
    p.y = getGroundSurfaceAt(playerSlot.x, playerSlot.z).groundY;
    p.vx = 0;
    p.vz = 0;
    p.vy = 0;
    p.rotY = playerSlot.rotY;
    p.grounded = true;
    p.anim = 'sit';

    ridingSpeedRef.current = VEHICLE_CATALOG.motorcycle.rideSpeed;
    speedMultiplierRef.current = 1;
    winnerClaimedRef.current = false;
    localSlotRef.current = 4;
    raceElapsedRef.current = 0;

    runtimeRef.current = {
      phase: 'COUNTDOWN',
      mode: 'solo',
      npcs,
      gridBikes: [],
      nextCheckpointIndex: 0,
      bumpSlowTimer: 0,
      bumpBannerTimer: 0,
      countdownRemaining: BIKE_RACE_GRID_COUNTDOWN_SEC,
      raceTimeRemaining: BIKE_RACE_SOLO_DURATION_SEC,
      rank: 5,
      totalRacers: 5,
    };

    setMode('solo');
    modeRef.current = 'solo';
    setIsSeatedOnRaceBike(true);
    seatedRef.current = true;
    setCheckpointIndex(0);
    setCountdownDigit(BIKE_RACE_GRID_COUNTDOWN_SEC);
    setTimeLeftSeconds(BIKE_RACE_SOLO_DURATION_SEC);
    setRank(5);
    setTotalRacers(5);
    setResultSubtitle('');
    setPhase('COUNTDOWN');
    phaseRef.current = 'COUNTDOWN';
    showBanner('GET READY! FIRST THROUGH ALL 10 PINK ARCS WINS 150 COINS!', 2800);

    const started = await startBikeRaceAttempt(residentId, 'solo', sessionKey, 5);
    attemptIdRef.current = started.attemptId;
    onBalanceChange(started.balance);
  }, [
    disabled,
    forceDismountVillageBike,
    isOtherMissionActive,
    isRidingVillageBike,
    onBalanceChange,
    playerStateRef,
    residentId,
    ridingSpeedRef,
    showBanner,
    speedMultiplierRef,
  ]);

  // =========================================================================
  // MULTIPLAYER LOBBY & SHARED SESSION SYNC (2 TO 5 PLAYERS MAX)
  // =========================================================================
  const setupMultiplayerChannel = useCallback(
    (sId: string, hostId: string) => {
      cleanupRaceChannel();
      const supabase = getSupabaseClient();
      if (!supabase) return;

      const ch = supabase.channel(`christ-street:bike-race:${sId}`, {
        config: { broadcast: { self: false } },
      });

      ch.on('broadcast', { event: 'race_grid_sit' }, ({ payload }) => {
        const data = payload as {
          residentId: string;
          username: string;
          slotIndex: number;
        };
        if (!data?.residentId) return;

        setParticipants((prev) => {
          const next = prev.map((pt) =>
            pt.residentId === data.residentId
              ? { ...pt, seatedOnBike: true, slotIndex: data.slotIndex }
              : pt
          );
          participantsRef.current = next;
          // Update grid bike visual occupancy
          runtimeRef.current.gridBikes = runtimeRef.current.gridBikes.map((gb) =>
            gb.slotIndex === data.slotIndex
              ? {
                  ...gb,
                  occupiedByResidentId: data.residentId,
                  occupiedByName: data.username,
                }
              : gb.occupiedByResidentId === data.residentId
                ? { ...gb, occupiedByResidentId: null, occupiedByName: null }
                : gb
          );

          // Host triggers 5-second countdown the moment all 2..5 racers are seated
          if (
            hostId === residentId &&
            phaseRef.current === 'GRID_BOARDING' &&
            next.length >= 2 &&
            next.every((pt) => pt.seatedOnBike)
          ) {
            void ch.send({
              type: 'broadcast',
              event: 'race_begin_countdown',
              payload: { countdownSec: BIKE_RACE_GRID_COUNTDOWN_SEC },
            });
            runtimeRef.current.phase = 'COUNTDOWN';
            runtimeRef.current.countdownRemaining = BIKE_RACE_GRID_COUNTDOWN_SEC;
            setCountdownDigit(BIKE_RACE_GRID_COUNTDOWN_SEC);
            setPhase('COUNTDOWN');
            phaseRef.current = 'COUNTDOWN';
            showBanner('ALL RACERS READY! 5-SECOND LAUNCH!', 2400);
          }

          return next;
        });
      });

      ch.on('broadcast', { event: 'race_begin_countdown' }, ({ payload }) => {
        const sec =
          typeof (payload as { countdownSec?: number })?.countdownSec === 'number'
            ? (payload as { countdownSec: number }).countdownSec
            : BIKE_RACE_GRID_COUNTDOWN_SEC;
        if (phaseRef.current === 'GRID_BOARDING') {
          runtimeRef.current.phase = 'COUNTDOWN';
          runtimeRef.current.countdownRemaining = sec;
          setCountdownDigit(sec);
          setPhase('COUNTDOWN');
          phaseRef.current = 'COUNTDOWN';
          showBanner('ALL RACERS READY! 5-SECOND LAUNCH!', 2400);
        }
      });

      ch.on('broadcast', { event: 'race_progress' }, ({ payload }) => {
        const data = payload as {
          residentId: string;
          checkpointsPassed: number;
          distToNext: number;
          finished: boolean;
        };
        if (!data?.residentId || data.residentId === residentId) return;
        remoteProgressRef.current.set(data.residentId, {
          checkpointsPassed: data.checkpointsPassed,
          distToNext: data.distToNext,
          finished: data.finished,
        });
      });

      ch.on('broadcast', { event: 'race_winner' }, ({ payload }) => {
        const data = payload as { winnerId: string; winnerName: string };
        if (!data?.winnerId || data.winnerId === residentId) return;
        if (phaseRef.current === 'RACING' || phaseRef.current === 'COUNTDOWN') {
          finishRaceAsFailed(`${data.winnerName} reached the Finish Arch first!`);
        }
      });

      ch.subscribe();
      raceChannelRef.current = ch;
    },
    [cleanupRaceChannel, finishRaceAsFailed, residentId, showBanner]
  );

  setupMultiplayerChannelRef.current = setupMultiplayerChannel;

  const openMultiplayerLobby = useCallback(() => {
    if (isOtherMissionActive || disabled) return;
    const newSessionId = `race-mp-${residentId.slice(0, 6)}-${Date.now().toString(36)}`;
    const initialList: RaceParticipantInfo[] = [
      {
        residentId,
        username,
        outfitId,
        slotIndex: 0,
        seatedOnBike: false,
        checkpointsPassed: 0,
        finished: false,
      },
    ];
    setMode('multiplayer');
    modeRef.current = 'multiplayer';
    setRaceSessionId(newSessionId);
    sessionIdRef.current = newSessionId;
    setHostResidentId(residentId);
    hostIdRef.current = residentId;
    setParticipants(initialList);
    participantsRef.current = initialList;
    setInvitedIds([]);
    setPhase('PARTY_LOBBY');
    phaseRef.current = 'PARTY_LOBBY';
  }, [disabled, isOtherMissionActive, outfitId, residentId, username]);

  const inviteFriendToRace = useCallback(
    (target: PresencePlayerMeta) => {
      if (!worldChannel || !sessionIdRef.current) return;
      if (participantsRef.current.length + invitedIds.length >= BIKE_RACE_MAX_PLAYERS) {
        showBanner('Maximum 5 racers allowed (Host + 4 Friends).');
        return;
      }
      if (
        invitedIds.includes(target.residentId) ||
        participantsRef.current.some((pt) => pt.residentId === target.residentId)
      ) {
        return;
      }
      setInvitedIds((prev) => [...prev, target.residentId]);
      void worldChannel.send({
        type: 'broadcast',
        event: 'bike_race_invite',
        payload: {
          sessionId: sessionIdRef.current,
          targetResidentId: target.residentId,
          hostResidentId: residentId,
          hostUsername: username,
        },
      });
      showBanner(`Race invite sent to ${target.username}!`);
    },
    [invitedIds, residentId, showBanner, username, worldChannel]
  );

  const launchMultiplayerGrid = useCallback(async () => {
    const list = participantsRef.current;
    if (list.length < 2 || list.length > BIKE_RACE_MAX_PLAYERS || !sessionIdRef.current) {
      showBanner('Need 2 to 5 racers in party before spawning the Start Grid!');
      return;
    }

    const sId = sessionIdRef.current;
    if (worldChannel) {
      void worldChannel.send({
        type: 'broadcast',
        event: 'bike_race_enter_grid',
        payload: {
          sessionId: sId,
          hostResidentId: residentId,
          participants: list,
        },
      });
    }

    if (isRidingVillageBike) {
      forceDismountVillageBike();
    }

    setupMultiplayerChannel(sId, residentId);

    // Move local host player just beside the Start Grid portal to mount any spawned bike
    const p = playerStateRef.current;
    p.x = BIKE_RACE_PORTAL.x;
    p.z = BIKE_RACE_PORTAL.z;
    p.y = getGroundSurfaceAt(p.x, p.z).groundY;
    p.vx = 0;
    p.vz = 0;
    p.rotY = Math.PI;

    runtimeRef.current = {
      phase: 'GRID_BOARDING',
      mode: 'multiplayer',
      npcs: [],
      gridBikes: createGridBikesForCount(list.length),
      nextCheckpointIndex: 0,
      bumpSlowTimer: 0,
      bumpBannerTimer: 0,
      countdownRemaining: BIKE_RACE_GRID_COUNTDOWN_SEC,
      raceTimeRemaining: BIKE_RACE_SOLO_DURATION_SEC,
      rank: 1,
      totalRacers: list.length,
    };

    localSlotRef.current = null;
    winnerClaimedRef.current = false;
    setIsSeatedOnRaceBike(false);
    seatedRef.current = false;
    setTotalRacers(list.length);
    setCheckpointIndex(0);
    setPhase('GRID_BOARDING');
    phaseRef.current = 'GRID_BOARDING';
    showBanner(`${list.length} Bullet Bikes spawned! Board a bike on the grid!`);

    const started = await startBikeRaceAttempt(residentId, 'multiplayer', sId, list.length);
    attemptIdRef.current = started.attemptId;
    onBalanceChange(started.balance);
  }, [
    forceDismountVillageBike,
    isRidingVillageBike,
    onBalanceChange,
    playerStateRef,
    residentId,
    setupMultiplayerChannel,
    showBanner,
    worldChannel,
  ]);

  const acceptInvite = useCallback(() => {
    if (!pendingInvite || !worldChannel || isOtherMissionActive) return;
    const inv = pendingInvite;
    setPendingInvite(null);
    setMode('multiplayer');
    modeRef.current = 'multiplayer';
    setRaceSessionId(inv.sessionId);
    sessionIdRef.current = inv.sessionId;
    setHostResidentId(inv.hostResidentId);
    hostIdRef.current = inv.hostResidentId;
    setPhase('PARTY_LOBBY');
    phaseRef.current = 'PARTY_LOBBY';

    void worldChannel.send({
      type: 'broadcast',
      event: 'bike_race_invite_reply',
      payload: {
        sessionId: inv.sessionId,
        hostResidentId: inv.hostResidentId,
        accepted: true,
        participant: {
          residentId,
          username,
          outfitId,
        },
      },
    });
    showBanner(`Joined ${inv.hostUsername}'s Bike Race party! Waiting for Start Grid...`);
  }, [isOtherMissionActive, outfitId, pendingInvite, residentId, showBanner, username, worldChannel]);

  const declineInvite = useCallback(() => {
    setPendingInvite(null);
  }, []);

  // Board an empty Bullet Bike during GRID_BOARDING
  const boardNearestGridBike = useCallback(() => {
    if (phaseRef.current !== 'GRID_BOARDING' || seatedRef.current) return;
    const p = playerStateRef.current;
    const grid = runtimeRef.current.gridBikes;

    let bestSlot: RaceGridBikeVisual | null = null;
    let bestDist = 3.2;
    for (const gb of grid) {
      if (gb.occupiedByResidentId) continue;
      const d = Math.hypot(p.x - gb.x, p.z - gb.z);
      if (d < bestDist) {
        bestDist = d;
        bestSlot = gb;
      }
    }
    if (!bestSlot) return;

    p.x = bestSlot.x;
    p.z = bestSlot.z;
    p.y = getGroundSurfaceAt(bestSlot.x, bestSlot.z).groundY;
    p.vx = 0;
    p.vz = 0;
    p.rotY = bestSlot.rotY;
    p.anim = 'sit';

    localSlotRef.current = bestSlot.slotIndex;
    ridingSpeedRef.current = VEHICLE_CATALOG.motorcycle.rideSpeed;
    speedMultiplierRef.current = 1;
    setIsSeatedOnRaceBike(true);
    seatedRef.current = true;
    setNearGridBikeSlot(null);
    nearGridSlotRef.current = null;

    runtimeRef.current.gridBikes = grid.map((gb) =>
      gb.slotIndex === bestSlot!.slotIndex
        ? { ...gb, occupiedByResidentId: residentId, occupiedByName: username }
        : gb
    );

    const updated = participantsRef.current.map((pt) =>
      pt.residentId === residentId
        ? { ...pt, seatedOnBike: true, slotIndex: bestSlot!.slotIndex }
        : pt
    );
    participantsRef.current = updated;
    setParticipants(updated);

    if (raceChannelRef.current) {
      void raceChannelRef.current.send({
        type: 'broadcast',
        event: 'race_grid_sit',
        payload: {
          residentId,
          username,
          slotIndex: bestSlot.slotIndex,
        },
      });
    }

    // If Host seated last and all 2..5 racers are now seated, start the 5s countdown
    if (
      hostIdRef.current === residentId &&
      updated.length >= 2 &&
      updated.every((pt) => pt.seatedOnBike)
    ) {
      if (raceChannelRef.current) {
        void raceChannelRef.current.send({
          type: 'broadcast',
          event: 'race_begin_countdown',
          payload: { countdownSec: BIKE_RACE_GRID_COUNTDOWN_SEC },
        });
      }
      runtimeRef.current.phase = 'COUNTDOWN';
      runtimeRef.current.countdownRemaining = BIKE_RACE_GRID_COUNTDOWN_SEC;
      setCountdownDigit(BIKE_RACE_GRID_COUNTDOWN_SEC);
      setPhase('COUNTDOWN');
      phaseRef.current = 'COUNTDOWN';
      showBanner('ALL RACERS READY! 5-SECOND LAUNCH!', 2400);
    }
  }, [playerStateRef, residentId, ridingSpeedRef, showBanner, speedMultiplierRef, username]);

  // Listen to worldChannel invites & party roster updates (registered cleanly once per channel)
  useEffect(() => {
    if (!worldChannel) return;

    const onInvite = ({ payload }: { payload: unknown }) => {
      const d = payload as {
        sessionId: string;
        targetResidentId: string;
        hostResidentId: string;
        hostUsername: string;
      };
      if (!d || d.targetResidentId !== residentId) return;
      if (
        phaseRef.current !== 'IDLE' ||
        isOtherMissionActiveRef.current ||
        disabledRef.current
      ) {
        return;
      }
      setPendingInvite({
        sessionId: d.sessionId,
        hostResidentId: d.hostResidentId,
        hostUsername: d.hostUsername,
        sentAt: Date.now(),
      });
    };

    const onReply = ({ payload }: { payload: unknown }) => {
      const d = payload as {
        sessionId: string;
        hostResidentId: string;
        accepted: boolean;
        participant: { residentId: string; username: string; outfitId: string };
      };
      if (!d || d.hostResidentId !== residentId || d.sessionId !== sessionIdRef.current) return;
      setInvitedIds((prev) => prev.filter((id) => id !== d.participant.residentId));
      if (!d.accepted) return;

      setParticipants((prev) => {
        if (
          prev.length >= BIKE_RACE_MAX_PLAYERS ||
          prev.some((pt) => pt.residentId === d.participant.residentId)
        ) {
          return prev;
        }
        const next: RaceParticipantInfo[] = [
          ...prev,
          {
            residentId: d.participant.residentId,
            username: d.participant.username,
            outfitId: d.participant.outfitId,
            slotIndex: prev.length,
            seatedOnBike: false,
            checkpointsPassed: 0,
            finished: false,
          },
        ];
        participantsRef.current = next;
        void worldChannel.send({
          type: 'broadcast',
          event: 'bike_race_party_sync',
          payload: { sessionId: d.sessionId, participants: next },
        });
        return next;
      });
    };

    const onPartySync = ({ payload }: { payload: unknown }) => {
      const d = payload as {
        sessionId: string;
        participants: RaceParticipantInfo[];
      };
      if (!d || d.sessionId !== sessionIdRef.current) return;
      setParticipants(d.participants);
      participantsRef.current = d.participants;
    };

    const onEnterGrid = ({ payload }: { payload: unknown }) => {
      const d = payload as {
        sessionId: string;
        hostResidentId: string;
        participants: RaceParticipantInfo[];
      };
      if (!d || d.sessionId !== sessionIdRef.current) return;
      if (!d.participants.some((pt) => pt.residentId === residentId)) return;

      if (isRidingVillageBikeRef.current) {
        forceDismountVillageBikeRef.current();
      }
      setupMultiplayerChannelRef.current(d.sessionId, d.hostResidentId);

      // Stagger arriving players neatly near the pink portal beside the grid bikes
      const myIdx = Math.max(
        0,
        d.participants.findIndex((pt) => pt.residentId === residentId)
      );
      const p = playerStateRef.current;
      p.x = BIKE_RACE_PORTAL.x - 0.5 + (myIdx % 2) * 1.1;
      p.z = BIKE_RACE_PORTAL.z - 0.8 + myIdx * 0.65;
      p.y = getGroundSurfaceAt(p.x, p.z).groundY;
      p.vx = 0;
      p.vz = 0;
      p.rotY = Math.PI;

      runtimeRef.current = {
        phase: 'GRID_BOARDING',
        mode: 'multiplayer',
        npcs: [],
        gridBikes: createGridBikesForCount(d.participants.length),
        nextCheckpointIndex: 0,
        bumpSlowTimer: 0,
        bumpBannerTimer: 0,
        countdownRemaining: BIKE_RACE_GRID_COUNTDOWN_SEC,
        raceTimeRemaining: BIKE_RACE_SOLO_DURATION_SEC,
        rank: 1,
        totalRacers: d.participants.length,
      };
      localSlotRef.current = null;
      winnerClaimedRef.current = false;
      setParticipants(d.participants);
      participantsRef.current = d.participants;
      setTotalRacers(d.participants.length);
      setCheckpointIndex(0);
      setIsSeatedOnRaceBike(false);
      seatedRef.current = false;
      setPhase('GRID_BOARDING');
      phaseRef.current = 'GRID_BOARDING';
      showBannerRef.current(`${d.participants.length} Bullet Bikes ready! Walk up & Enter a bike!`);

      void startBikeRaceAttempt(residentId, 'multiplayer', d.sessionId, d.participants.length).then(
        (res) => {
          attemptIdRef.current = res.attemptId;
          onBalanceChangeRef.current(res.balance);
        }
      );
    };

    worldChannel.on('broadcast', { event: 'bike_race_invite' }, onInvite);
    worldChannel.on('broadcast', { event: 'bike_race_invite_reply' }, onReply);
    worldChannel.on('broadcast', { event: 'bike_race_party_sync' }, onPartySync);
    worldChannel.on('broadcast', { event: 'bike_race_enter_grid' }, onEnterGrid);
  }, [playerStateRef, residentId, worldChannel]);

  // Keyboard `E` handler for Pink Portal + Grid Bike Boarding
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || disabled) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code !== 'KeyE') return;

      if (phaseRef.current === 'IDLE' && nearPortalRef.current && !isOtherMissionActive) {
        openMissionModal();
      } else if (phaseRef.current === 'GRID_BOARDING' && nearGridSlotRef.current !== null) {
        boardNearestGridBike();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [boardNearestGridBike, disabled, isOtherMissionActive, openMissionModal]);

  useEffect(() => {
    return () => {
      cleanupRaceChannel();
      if (alertTimerRef.current !== null) window.clearTimeout(alertTimerRef.current);
      if (autoExitTimerRef.current !== null) window.clearTimeout(autoExitTimerRef.current);
    };
  }, [cleanupRaceChannel]);

  // =========================================================================
  // PER-FRAME TICK: Portal proximity, Countdown, NPC Bikers, Bump Physics, Rank
  // =========================================================================
  const stepBikeRaceFrame = useCallback(
    (dt: number) => {
      const clampedDt = Math.min(dt, 0.05);
      const p = playerStateRef.current;
      const rt = runtimeRef.current;
      const curPhase = phaseRef.current;

      // 1) Normal village idle -> detect Start Portal proximity
      if (curPhase === 'IDLE') {
        if (!isOtherMissionActive && !disabled) {
          const dPortal = Math.hypot(p.x - BIKE_RACE_PORTAL.x, p.z - BIKE_RACE_PORTAL.z);
          const isNear = dPortal <= BIKE_RACE_PORTAL.interactRadius;
          if (isNear !== nearPortalRef.current) {
            nearPortalRef.current = isNear;
            setNearPortal(isNear);
          }
        } else if (nearPortalRef.current) {
          nearPortalRef.current = false;
          setNearPortal(false);
        }
        return;
      }

      if (nearPortalRef.current) {
        nearPortalRef.current = false;
        setNearPortal(false);
      }

      // 2) GRID_BOARDING: check proximity to unoccupied grid Bullet Bikes
      if (curPhase === 'GRID_BOARDING') {
        if (seatedRef.current && localSlotRef.current !== null) {
          const slot = BIKE_RACE_GRID_SLOTS[localSlotRef.current];
          p.x = slot.x;
          p.z = slot.z;
          p.y = getGroundSurfaceAt(slot.x, slot.z).groundY;
          p.rotY = slot.rotY;
          p.vx = 0;
          p.vz = 0;
          p.anim = 'sit';
          ridingSpeedRef.current = VEHICLE_CATALOG.motorcycle.rideSpeed;
          return;
        }

        let foundSlot: number | null = null;
        let minDist = 3.0;
        for (const gb of rt.gridBikes) {
          if (gb.occupiedByResidentId) continue;
          const d = Math.hypot(p.x - gb.x, p.z - gb.z);
          if (d < minDist) {
            minDist = d;
            foundSlot = gb.slotIndex;
          }
        }
        if (foundSlot !== nearGridSlotRef.current) {
          nearGridSlotRef.current = foundSlot;
          setNearGridBikeSlot(foundSlot);
        }
        return;
      }

      // 3) COUNTDOWN (5 -> 4 -> 3 -> 2 -> 1 -> START!)
      if (curPhase === 'COUNTDOWN') {
        ridingSpeedRef.current = VEHICLE_CATALOG.motorcycle.rideSpeed;
        p.anim = 'sit';
        rt.countdownRemaining = Math.max(0, rt.countdownRemaining - clampedDt);
        const digit = Math.max(1, Math.ceil(rt.countdownRemaining));
        setCountdownDigit((prev) => (prev !== digit ? digit : prev));

        if (rt.countdownRemaining <= 0) {
          rt.phase = 'RACING';
          setPhase('RACING');
          phaseRef.current = 'RACING';
          setCountdownDigit(0);
          showBanner('START! HIT ALL 10 GLOWING PINK CHECKPOINTS!', 2200);
        }
        return;
      }

      // 4) RACING: Timer, Checkpoint trigger, NPC steering, Bike-to-Bike Bumps, Rank
      if (curPhase !== 'RACING') return;

      ridingSpeedRef.current = VEHICLE_CATALOG.motorcycle.rideSpeed;
      p.anim = 'sit';
      raceElapsedRef.current += clampedDt;

      // Update bump slow penalty
      if (rt.bumpSlowTimer > 0) {
        rt.bumpSlowTimer = Math.max(0, rt.bumpSlowTimer - clampedDt);
        speedMultiplierRef.current = BIKE_RACE_BUMP_SPEED_FACTOR;
        if (!bumpNoticeRef.current) {
          bumpNoticeRef.current = true;
          setBumpNotice(true);
        }
      } else {
        speedMultiplierRef.current = 1;
        if (bumpNoticeRef.current) {
          bumpNoticeRef.current = false;
          setBumpNotice(false);
        }
      }

      // Solo 2-minute countdown check
      if (modeRef.current === 'solo') {
        rt.raceTimeRemaining = Math.max(0, rt.raceTimeRemaining - clampedDt);
        const secLeft = Math.ceil(rt.raceTimeRemaining);
        setTimeLeftSeconds((prev) => (prev !== secLeft ? secLeft : prev));
        if (rt.raceTimeRemaining <= 0) {
          finishRaceAsFailed('2:00 Time Expired! Ride faster to beat the clock.');
          return;
        }
      }

      // Local checkpoint progression
      const targetCp = BIKE_RACE_CHECKPOINTS[rt.nextCheckpointIndex];
      if (targetCp) {
        const dCp = Math.hypot(p.x - targetCp.x, p.z - targetCp.z);
        if (dCp <= BIKE_RACE_CHECKPOINT_TRIGGER_RADIUS) {
          const nextIdx = rt.nextCheckpointIndex + 1;
          rt.nextCheckpointIndex = nextIdx;
          setCheckpointIndex(nextIdx);

          if (nextIdx >= BIKE_RACE_CHECKPOINTS.length) {
            void finishRaceAsWinner();
            return;
          } else {
            showBanner(`CHECKPOINT ${nextIdx} / ${BIKE_RACE_CHECKPOINTS.length}`, 1200);
          }
        }
      }

      // Step AI NPC Bullet Bikers in Solo Mode
      if (modeRef.current === 'solo') {
        for (let i = 0; i < rt.npcs.length; i++) {
          const npc = rt.npcs[i];
          if (npc.finished) continue;

          if (npc.slowTimer > 0) {
            npc.slowTimer = Math.max(0, npc.slowTimer - clampedDt);
          }

          const wp = BIKE_RACE_NPC_WAYPOINTS[npc.waypointIndex];
          if (!wp) continue;

          // Offset lateral lane gently on straight spans so NPCs fan cleanly across road
          const nextWp = BIKE_RACE_NPC_WAYPOINTS[npc.waypointIndex + 1];
          let aimX = wp.x;
          let aimZ = wp.z;
          if (nextWp) {
            const dxSeg = nextWp.x - wp.x;
            const dzSeg = nextWp.z - wp.z;
            const segLen = Math.hypot(dxSeg, dzSeg) || 1;
            const perpX = -dzSeg / segLen;
            const perpZ = dxSeg / segLen;
            aimX += perpX * npc.laneOffset;
            aimZ += perpZ * npc.laneOffset;
          }

          const dx = aimX - npc.x;
          const dz = aimZ - npc.z;
          const dist = Math.hypot(dx, dz);

          if (dist < 3.4) {
            if (wp.completesCheckpointIndex !== undefined) {
              npc.checkpointsPassed = Math.max(
                npc.checkpointsPassed,
                wp.completesCheckpointIndex + 1
              );
            }
            if (npc.waypointIndex < BIKE_RACE_NPC_WAYPOINTS.length - 1) {
              npc.waypointIndex += 1;
            } else {
              npc.finished = true;
              npc.finishTime = raceElapsedRef.current;
              finishRaceAsFailed(`${npc.username} reached the Finish Arch first!`);
              return;
            }
          } else {
            const dirX = dx / dist;
            const dirZ = dz / dist;
            const desiredYaw = Math.atan2(dirX, dirZ);
            npc.rotY = lerpAngle(npc.rotY, desiredYaw, clampedDt * 6.5);

            // Slight sharp-turn braking + bump slowdown
            const yawDiff = Math.abs(
              ((desiredYaw - npc.rotY + Math.PI) % (Math.PI * 2)) - Math.PI
            );
            const cornerFactor = yawDiff > 0.5 ? 0.72 : 1.0;
            const bumpFactor = npc.slowTimer > 0 ? BIKE_RACE_BUMP_SPEED_FACTOR : 1.0;
            const targetSpd = npc.basePace * cornerFactor * bumpFactor;
            npc.speed += (targetSpd - npc.speed) * Math.min(1, clampedDt * 5.2);

            npc.x += Math.sin(npc.rotY) * npc.speed * clampedDt;
            npc.z += Math.cos(npc.rotY) * npc.speed * clampedDt;
            npc.y = getGroundSurfaceAt(npc.x, npc.z).groundY;
          }

          // Local Player <-> NPC Bike Solid Bumper Collision & Mutual Slowdown
          const pdx = p.x - npc.x;
          const pdz = p.z - npc.z;
          const pDist = Math.hypot(pdx, pdz);
          if (pDist < BIKE_RACE_BUMP_DISTANCE && pDist > 0.001) {
            const overlap = BIKE_RACE_BUMP_DISTANCE - pDist;
            const nx = pdx / pDist;
            const nz = pdz / pDist;
            p.x += nx * overlap * 0.55;
            p.z += nz * overlap * 0.55;
            npc.x -= nx * overlap * 0.55;
            npc.z -= nz * overlap * 0.55;
            rt.bumpSlowTimer = BIKE_RACE_BUMP_SLOW_DURATION;
            npc.slowTimer = BIKE_RACE_BUMP_SLOW_DURATION;
          }
        }

        // NPC <-> NPC clean lateral bump separation
        for (let i = 0; i < rt.npcs.length; i++) {
          for (let j = i + 1; j < rt.npcs.length; j++) {
            const a = rt.npcs[i];
            const b = rt.npcs[j];
            const dx = a.x - b.x;
            const dz = a.z - b.z;
            const d = Math.hypot(dx, dz);
            if (d < BIKE_RACE_BUMP_DISTANCE * 0.9 && d > 0.001) {
              const overlap = BIKE_RACE_BUMP_DISTANCE * 0.9 - d;
              const nx = dx / d;
              const nz = dz / d;
              a.x += nx * overlap * 0.5;
              a.z += nz * overlap * 0.5;
              b.x -= nx * overlap * 0.5;
              b.z -= nz * overlap * 0.5;
              a.slowTimer = Math.max(a.slowTimer, 0.45);
              b.slowTimer = Math.max(b.slowTimer, 0.45);
            }
          }
        }
      } else {
        // Multiplayer: Player <-> Remote Racer Bike Bumper Pushout & Slowdown
        for (const pt of participantsRef.current) {
          if (pt.residentId === residentId) continue;
          const remote = remoteMapRef.current.get(pt.residentId);
          if (!remote) continue;
          const pdx = p.x - remote.currentX;
          const pdz = p.z - remote.currentZ;
          const pDist = Math.hypot(pdx, pdz);
          if (pDist < BIKE_RACE_BUMP_DISTANCE && pDist > 0.001) {
            const overlap = BIKE_RACE_BUMP_DISTANCE - pDist;
            p.x += (pdx / pDist) * overlap * 0.65;
            p.z += (pdz / pDist) * overlap * 0.65;
            rt.bumpSlowTimer = BIKE_RACE_BUMP_SLOW_DURATION;
          }
        }

        // Throttled broadcast of local checkpoint score (~180ms)
        syncAccumulatorRef.current += clampedDt;
        if (syncAccumulatorRef.current >= 0.18 && raceChannelRef.current) {
          syncAccumulatorRef.current = 0;
          const cp = BIKE_RACE_CHECKPOINTS[rt.nextCheckpointIndex];
          const dNext = cp ? Math.hypot(p.x - cp.x, p.z - cp.z) : 0;
          void raceChannelRef.current.send({
            type: 'broadcast',
            event: 'race_progress',
            payload: {
              residentId,
              checkpointsPassed: rt.nextCheckpointIndex,
              distToNext: dNext,
              finished: false,
            },
          });
        }
      }

      // Compute Live Race Rank (1st..N)
      const localCp = rt.nextCheckpointIndex;
      const localTarget = BIKE_RACE_CHECKPOINTS[localCp];
      const localDist = localTarget
        ? Math.hypot(p.x - localTarget.x, p.z - localTarget.z)
        : 0;
      const localScore = localCp * 2000 - localDist;

      let aheadCount = 0;
      if (modeRef.current === 'solo') {
        for (const npc of rt.npcs) {
          const nCp = npc.checkpointsPassed;
          const nTarget = BIKE_RACE_CHECKPOINTS[Math.min(nCp, BIKE_RACE_CHECKPOINTS.length - 1)];
          const nDist = nTarget ? Math.hypot(npc.x - nTarget.x, npc.z - nTarget.z) : 0;
          const nScore = nCp * 2000 - nDist;
          if (nScore > localScore) aheadCount += 1;
        }
      } else {
        for (const pt of participantsRef.current) {
          if (pt.residentId === residentId) continue;
          const prog = remoteProgressRef.current.get(pt.residentId);
          if (!prog) continue;
          const rScore = prog.checkpointsPassed * 2000 - prog.distToNext;
          if (rScore > localScore) aheadCount += 1;
        }
      }
      const nextRank = aheadCount + 1;
      if (nextRank !== rt.rank) {
        rt.rank = nextRank;
        setRank(nextRank);
      }
    },
    [
      disabled,
      finishRaceAsFailed,
      finishRaceAsWinner,
      isOtherMissionActive,
      playerStateRef,
      remoteMapRef,
      residentId,
      ridingSpeedRef,
      showBanner,
      speedMultiplierRef,
    ]
  );

  const isPrivateSoloActive =
    mode === 'solo' &&
    phase !== 'IDLE' &&
    phase !== 'MISSION_PREVIEW';
  const isMissionActive =
    phase !== 'IDLE' && phase !== 'MISSION_PREVIEW';
  const isMultiplayerRaceActive =
    mode === 'multiplayer' && isMissionActive;

  return {
    phase,
    mode,
    nearPortal,
    nearGridBikeSlot,
    isSeatedOnRaceBike,
    isMissionActive,
    isPrivateSoloActive,
    isMultiplayerRaceActive,
    shouldFreezeControls: phase === 'COUNTDOWN',
    activeCheckpoint: BIKE_RACE_CHECKPOINTS[checkpointIndex] ?? null,
    checkpointIndex,
    totalCheckpoints: BIKE_RACE_CHECKPOINTS.length,
    countdownDigit,
    timeLeftSeconds,
    rank,
    rankLabel: formatOrdinal(rank),
    totalRacers,
    bumpNotice,
    resultSubtitle,
    alertBanner,
    raceSessionId,
    participants,
    invitedIds,
    onlinePlayers,
    pendingInvite,
    hostResidentId,
    runtimeRef,
    openMissionModal,
    closeMissionModal,
    startSoloRace,
    openMultiplayerLobby,
    inviteFriendToRace,
    launchMultiplayerGrid,
    boardNearestGridBike,
    acceptInvite,
    declineInvite,
    quitBikeRace,
    stepBikeRaceFrame,
  };
}
