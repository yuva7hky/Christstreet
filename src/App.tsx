import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHUD } from './components/hud/GameHUD';
import { BikeRaceHUD } from './components/games/BikeRaceHUD';
import { SnowballHUD } from './components/games/SnowballHUD';
import { HeistHUD } from './components/missions/HeistHUD';
import { StolenSleighHUD } from './components/missions/StolenSleighHUD';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { WelcomeModal } from './components/ui/WelcomeModal';
import { getAppEnvironment } from './config/environment';
import { CAMERA_CONFIG, DEFAULT_AVATAR_APPEARANCE } from './config/gameConfig';
import { VEHICLE_CATALOG } from './data/bikes';
import {
  getCharacterOutfitById,
  getRandomCharacterOutfit,
} from './data/characterOutfits';
import { HOUSE_CATALOG } from './data/houseCatalog';
import { INITIAL_INTERACTABLES } from './data/interactables';
import { SAMPLE_RESIDENTS } from './data/sampleResidents';
import { UsernameEntry } from './features/authentication/UsernameEntry';
import { AvatarCustomizer } from './features/avatar/AvatarCustomizer';
import { useBikeRaceGame } from './features/games/useBikeRaceGame';
import { useSnowballFight } from './features/games/useSnowballFight';
import { InteractionRegistry } from './features/interactions/interactionRegistry';
import { useInteractionDetector } from './features/interactions/useInteractionDetector';
import {
  SLEIGH_DRIVER_OFFSET_Y,
  SLEIGH_PASSENGER_OFFSET_Y,
  SLEIGH_WORKSHOP_HOME,
  type StolenSleighMode,
} from './features/missions/stolenSleighTypes';
import { useSantaHeistMission } from './features/missions/useSantaHeistMission';
import { useStolenSleighMission } from './features/missions/useStolenSleighMission';
import { MobileBikeControls } from './features/movement/MobileBikeControls';
import { MobileJoystick } from './features/movement/MobileJoystick';
import { usePlayerMovement } from './features/movement/usePlayerMovement';
import { useMultiplayerPresence } from './features/multiplayer/useMultiplayerPresence';
import { usePlayerBroadcast } from './features/multiplayer/usePlayerBroadcast';
import { useRemotePlayers } from './features/multiplayer/useRemotePlayers';
import { useBikeSystem } from './features/vehicles/useBikeSystem';
import { ChristmasWorld } from './game/canvas/ChristmasWorld';
import { useGameSettings } from './hooks/useGameSettings';
import {
  fetchAllVillageHouses,
  loginExistingFollower,
  registerNewFollowerWithCode,
  saveResidentOutfit,
} from './lib/residentService';
import type { SampleResidentHouse } from './types/game';

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

type ScreenOrientationWithLock = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'any' | 'natural') => Promise<void>;
};

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

async function requestMobileLandscapeFullscreen(): Promise<void> {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (!isTouchDevice()) return;

  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
  };
  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  try {
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (el.requestFullscreen) {
        try {
          await el.requestFullscreen({ navigationUI: 'hide' });
        } catch {
          await el.requestFullscreen();
        }
      } else if (el.webkitRequestFullscreen) {
        await el.webkitRequestFullscreen();
      }
    }
  } catch {
    // Ignore if browser restricts fullscreen
  }

  // Switch mobile device into true Landscape gaming orientation once fullscreen is active
  try {
    const orientation = window.screen?.orientation as ScreenOrientationWithLock | undefined;
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // Fallback overlay handles iOS Safari / browsers without screen.orientation.lock
  }
}

export function App() {
  const [houses, setHouses] = useState<SampleResidentHouse[]>(SAMPLE_RESIDENTS);
  const [activeResident, setActiveResident] = useState<SampleResidentHouse>(
    SAMPLE_RESIDENTS[0]
  );
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loginOpen, setLoginOpen] = useState(true);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [selectedOutfitId, setSelectedOutfitId] = useState<string>(
    () => getRandomCharacterOutfit().id
  );
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const {
    quality,
    setQuality,
    snowEnabled,
    toggleSnow,
    showMobileControls,
    toggleMobileControls,
  } = useGameSettings();

  const [zoom, setZoom] = useState<number>(CAMERA_CONFIG.defaultZoom);
  const [focusTarget, setFocusTarget] = useState<{ x: number; z: number } | null>(null);
  const [focusLabel, setFocusLabel] = useState<string | null>(null);
  const [webglSupported] = useState(() => detectWebGLSupport());
  const [isMobilePortrait, setIsMobilePortrait] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return isTouchDevice() && window.innerHeight > window.innerWidth;
  });
  const [portraitBypassed, setPortraitBypassed] = useState(false);
  const env = useMemo(() => getAppEnvironment(), []);

  useEffect(() => {
    const syncOrientation = () => {
      if (typeof window === 'undefined') return;
      const portrait = isTouchDevice() && window.innerHeight > window.innerWidth;
      setIsMobilePortrait(portrait);
      if (!portrait) {
        setPortraitBypassed(false);
      }
    };
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    document.addEventListener('fullscreenchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
      document.removeEventListener('fullscreenchange', syncOrientation);
    };
  }, []);

  const avatarAppearance = useMemo(
    () => ({
      ...DEFAULT_AVATAR_APPEARANCE,
      outfitId: selectedOutfitId,
    }),
    [selectedOutfitId]
  );

  const selectedOutfit = getCharacterOutfitById(selectedOutfitId);

  useEffect(() => {
    let mounted = true;
    fetchAllVillageHouses().then((loaded) => {
      if (mounted && loaded.length > 0) {
        setHouses(loaded);
        if (!isLoggedIn) {
          setActiveResident(loaded[0]);
        }
      }
    });
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ridingSpeedRef = useRef<number | null>(null);
  const speedMultiplierRef = useRef<number>(1);

  const {
    playerStateRef,
    cameraBasisRef,
    joystickRef,
    bikeSteerRef,
    autoRun,
    stepFrame,
    triggerJump,
    toggleAutoRun,
    stopAutoRun,
    triggerEmote,
    teleportToSpawn,
  } = usePlayerMovement({
    initialSpawn: {
      x: activeResident.plot.spawnX,
      z: activeResident.plot.spawnZ,
    },
    houses,
    ridingSpeedRef,
    speedMultiplierRef,
  });

  const isRidingVehicleRef = useRef<boolean>(false);
  const forceDismountRef = useRef<() => boolean>(() => false);

  const [sleighSessionState, setSleighSessionState] = useState<{
    active: boolean;
    mode: StolenSleighMode;
    sessionId: string | null;
    suppressKeyE: boolean;
    freezeControls: boolean;
  }>({
    active: false,
    mode: 'solo',
    sessionId: null,
    suppressKeyE: false,
    freezeControls: false,
  });

  const [bikeRaceSessionState, setBikeRaceSessionState] = useState<{
    active: boolean;
    mode: 'solo' | 'multiplayer';
    sessionId: string | null;
    suppressKeyE: boolean;
    freezeControls: boolean;
    seatedOnBike: boolean;
  }>({
    active: false,
    mode: 'solo',
    sessionId: null,
    suppressKeyE: false,
    freezeControls: false,
    seatedOnBike: false,
  });

  const heist = useSantaHeistMission({
    residentId: activeResident.residentId,
    houses,
    playerStateRef,
    isRidingVehicleRef,
    forceDismountVehicleRef: forceDismountRef,
    teleportPlayer: teleportToSpawn,
    disabled:
      loginOpen ||
      welcomeOpen ||
      customizerOpen ||
      sleighSessionState.active ||
      bikeRaceSessionState.active,
  });

  const anyPrivateMission =
    heist.isPrivateMissionActive ||
    sleighSessionState.active ||
    bikeRaceSessionState.active;
  const activeMissionSessionId = heist.isPrivateMissionActive
    ? `heist-solo-${activeResident.residentId}`
    : sleighSessionState.active
      ? sleighSessionState.sessionId
      : bikeRaceSessionState.sessionId;
  const hideAllRemotes =
    heist.isPrivateMissionActive ||
    (sleighSessionState.active && sleighSessionState.mode === 'solo') ||
    (bikeRaceSessionState.active && bikeRaceSessionState.mode === 'solo');

  // Real-time Multiplayer (Supabase Presence + Remote Interpolation)
  const presenceMeta = useMemo(
    () =>
      isLoggedIn
        ? {
            residentId: activeResident.residentId,
            username: activeResident.username,
            outfitId: selectedOutfitId,
            plotId: activeResident.plot.plotId,
            x: activeResident.plot.spawnX,
            z: activeResident.plot.spawnZ,
            joinedAt: Date.now(),
            inMission: anyPrivateMission,
            missionSessionId: activeMissionSessionId,
          }
        : null,
    [
      isLoggedIn,
      activeResident.residentId,
      activeResident.username,
      activeResident.plot.plotId,
      activeResident.plot.spawnX,
      activeResident.plot.spawnZ,
      selectedOutfitId,
      anyPrivateMission,
      activeMissionSessionId,
    ]
  );

  const { channel, onlinePlayers, onlineCount } = useMultiplayerPresence({
    enabled: isLoggedIn,
    localMeta: presenceMeta,
  });

  const { remoteMapRef, remoteIds } = useRemotePlayers({
    channel,
    localResidentId: activeResident.residentId,
    onlinePlayers,
    hideAllRemotePlayers: hideAllRemotes,
    localMissionSessionId: activeMissionSessionId,
  });

  const {
    parkedBikes,
    ridingBike,
    nearbyBike,
    nearbyDriver,
    passengerDriver,
    riderOffsetYRef,
    stepBikeSystem,
    toggleMountOrDismount,
    togglePassengerRide,
    forceDismountVehicle,
  } = useBikeSystem({
    playerStateRef,
    ridingSpeedRef,
    remoteMapRef,
    disabled:
      loginOpen ||
      welcomeOpen ||
      customizerOpen ||
      heist.shouldFreezePlayerControls ||
      sleighSessionState.freezeControls ||
      bikeRaceSessionState.freezeControls,
    suppressKeyE:
      heist.nearWorkshopGift ||
      heist.nearHidingTree ||
      heist.introOpen ||
      sleighSessionState.suppressKeyE ||
      bikeRaceSessionState.suppressKeyE,
  });

  isRidingVehicleRef.current = Boolean(ridingBike);
  forceDismountRef.current = forceDismountVehicle;

  const snowball = useSnowballFight({
    channel,
    residentId: activeResident.residentId,
    username: activeResident.username,
    houses,
    playerStateRef,
    remoteMapRef,
    isRidingVehicle: Boolean(ridingBike) || Boolean(passengerDriver),
    isInHeistMission: anyPrivateMission,
    coinsBalance: heist.coinsBalance,
    onBalanceChange: heist.setCoinsBalance,
    disabled: loginOpen || welcomeOpen || customizerOpen,
  });

  const stolenSleigh = useStolenSleighMission({
    worldChannel: channel,
    residentId: activeResident.residentId,
    username: activeResident.username,
    outfitId: selectedOutfitId,
    houses,
    onlinePlayers,
    remoteMapRef,
    playerStateRef,
    ridingSpeedRef,
    isOtherMissionActive:
      heist.isPrivateMissionActive ||
      snowball.snowballEquipped ||
      bikeRaceSessionState.active,
    isRidingBike: Boolean(ridingBike) || Boolean(passengerDriver),
    forceDismountBike: forceDismountVehicle,
    onBalanceChange: heist.setCoinsBalance,
    disabled: loginOpen || welcomeOpen || customizerOpen,
  });

  const bikeRace = useBikeRaceGame({
    worldChannel: channel,
    residentId: activeResident.residentId,
    username: activeResident.username,
    outfitId: selectedOutfitId,
    onlinePlayers,
    remoteMapRef,
    playerStateRef,
    ridingSpeedRef,
    speedMultiplierRef,
    isOtherMissionActive:
      heist.isPrivateMissionActive ||
      snowball.snowballEquipped ||
      sleighSessionState.active,
    isRidingVillageBike: Boolean(ridingBike) || Boolean(passengerDriver),
    forceDismountVillageBike: forceDismountVehicle,
    onBalanceChange: heist.setCoinsBalance,
    disabled: loginOpen || welcomeOpen || customizerOpen,
  });

  useEffect(() => {
    const nextSuppressE =
      bikeRace.isMissionActive ||
      (bikeRace.phase === 'IDLE' && bikeRace.nearPortal) ||
      bikeRace.phase === 'MISSION_PREVIEW' ||
      bikeRace.phase === 'PARTY_LOBBY';

    setBikeRaceSessionState((prev) => {
      const nextSession =
        bikeRace.mode === 'multiplayer' && bikeRace.isMissionActive
          ? bikeRace.raceSessionId ?? `race-mp-${bikeRace.hostResidentId ?? 'party'}`
          : bikeRace.isPrivateSoloActive
            ? `race-solo-${activeResident.residentId}`
            : null;
      if (
        prev.active === bikeRace.isMissionActive &&
        prev.mode === bikeRace.mode &&
        prev.sessionId === nextSession &&
        prev.suppressKeyE === nextSuppressE &&
        prev.freezeControls === bikeRace.shouldFreezeControls &&
        prev.seatedOnBike === bikeRace.isSeatedOnRaceBike
      ) {
        return prev;
      }
      return {
        active: bikeRace.isMissionActive,
        mode: bikeRace.mode,
        sessionId: nextSession,
        suppressKeyE: nextSuppressE,
        freezeControls: bikeRace.shouldFreezeControls,
        seatedOnBike: bikeRace.isSeatedOnRaceBike,
      };
    });
  }, [
    activeResident.residentId,
    bikeRace.hostResidentId,
    bikeRace.raceSessionId,
    bikeRace.isMissionActive,
    bikeRace.isPrivateSoloActive,
    bikeRace.isSeatedOnRaceBike,
    bikeRace.mode,
    bikeRace.nearPortal,
    bikeRace.phase,
    bikeRace.shouldFreezeControls,
  ]);

  useEffect(() => {
    const nextSuppressE =
      (stolenSleigh.phase === 'IDLE' && stolenSleigh.nearStartRing) ||
      stolenSleigh.nearCaveOrParkedSleigh ||
      stolenSleigh.isDrivingSleigh ||
      stolenSleigh.isSleighPassenger ||
      stolenSleigh.phase === 'MISSION_PREVIEW' ||
      stolenSleigh.phase === 'PARTY_LOBBY';

    setSleighSessionState((prev) => {
      if (
        prev.active === stolenSleigh.isPrivateMissionActive &&
        prev.mode === stolenSleigh.mode &&
        prev.sessionId === stolenSleigh.missionSessionId &&
        prev.suppressKeyE === nextSuppressE &&
        prev.freezeControls === stolenSleigh.shouldFreezeControls
      ) {
        return prev;
      }
      return {
        active: stolenSleigh.isPrivateMissionActive,
        mode: stolenSleigh.mode,
        sessionId: stolenSleigh.missionSessionId,
        suppressKeyE: nextSuppressE,
        freezeControls: stolenSleigh.shouldFreezeControls,
      };
    });
  }, [
    stolenSleigh.isPrivateMissionActive,
    stolenSleigh.mode,
    stolenSleigh.missionSessionId,
    stolenSleigh.nearStartRing,
    stolenSleigh.nearCaveOrParkedSleigh,
    stolenSleigh.isDrivingSleigh,
    stolenSleigh.isSleighPassenger,
    stolenSleigh.phase,
    stolenSleigh.shouldFreezeControls,
  ]);

  const effectiveRidingBike = useMemo(
    () =>
      ridingBike ??
      (bikeRace.isSeatedOnRaceBike
        ? {
            instanceId: 'bike-race-bullet-local',
            kind: 'motorcycle' as const,
            x: playerStateRef.current.x,
            y: playerStateRef.current.y,
            z: playerStateRef.current.z,
            rotY: playerStateRef.current.rotY,
            originSpotId: null,
            abandoned: false,
          }
        : null),
    [bikeRace.isSeatedOnRaceBike, playerStateRef, ridingBike]
  );

  const { sendChatBroadcast } = usePlayerBroadcast({
    channel,
    residentId: activeResident.residentId,
    username: activeResident.username,
    outfitId: selectedOutfitId,
    vehicleKind: effectiveRidingBike?.kind ?? null,
    passengerOf: passengerDriver?.residentId ?? null,
    playerStateRef,
    enabled: isLoggedIn && !hideAllRemotes,
  });

  const [localChatMessage, setLocalChatMessage] = useState<string | null>(null);
  const chatTimerRef = useRef<number | null>(null);

  const handleSendChat = useCallback(
    (rawMessage: string) => {
      const cleaned = rawMessage.trim().slice(0, 70);
      if (!cleaned) return;
      setLocalChatMessage(cleaned);
      sendChatBroadcast(cleaned);
      if (chatTimerRef.current !== null) {
        window.clearTimeout(chatTimerRef.current);
      }
      chatTimerRef.current = window.setTimeout(() => {
        setLocalChatMessage(null);
        chatTimerRef.current = null;
      }, 7000);
    },
    [sendChatBroadcast]
  );

  useEffect(() => {
    return () => {
      if (chatTimerRef.current !== null) {
        window.clearTimeout(chatTimerRef.current);
      }
    };
  }, []);

  const handleStepPlayer = useCallback(
    (dt: number) => {
      heist.stepMissionFrame(dt);
      snowball.stepSnowballFrame(dt);
      stolenSleigh.stepStolenSleighFrame(dt);
      bikeRace.stepBikeRaceFrame(dt);
      const frozen =
        heist.shouldFreezePlayerControls ||
        heist.isPlayerStunned ||
        stolenSleigh.shouldFreezeControls ||
        stolenSleigh.isPlayerStunned ||
        bikeRace.shouldFreezeControls;
      if (frozen) {
        stopAutoRun();
      }
      if (stolenSleigh.isDrivingSleigh) {
        riderOffsetYRef.current = SLEIGH_DRIVER_OFFSET_Y;
      } else if (stolenSleigh.isSleighPassenger) {
        riderOffsetYRef.current = SLEIGH_PASSENGER_OFFSET_Y;
      } else if (bikeRace.isSeatedOnRaceBike) {
        riderOffsetYRef.current = VEHICLE_CATALOG.motorcycle.riderOffsetY;
      } else if (!ridingBike && !passengerDriver) {
        riderOffsetYRef.current = 0;
      }
      if (!passengerDriver && !stolenSleigh.isSleighPassenger && !frozen) {
        stepFrame(dt);
      }
    },
    [
      heist,
      snowball,
      stolenSleigh,
      bikeRace,
      passengerDriver,
      ridingBike,
      riderOffsetYRef,
      stepFrame,
      stopAutoRun,
    ]
  );

  useEffect(() => {
    teleportToSpawn(activeResident.plot.spawnX, activeResident.plot.spawnZ);
  }, [
    activeResident.residentId,
    activeResident.plot.spawnX,
    activeResident.plot.spawnZ,
    teleportToSpawn,
  ]);

  // Register static landmarks + dynamically register the logged-in resident's own house
  const interactionRegistry = useMemo(
    () => new InteractionRegistry(INITIAL_INTERACTABLES),
    []
  );

  useEffect(() => {
    const houseLabel =
      HOUSE_CATALOG[activeResident.plot.houseType]?.label ?? 'Christmas Cottage';
    interactionRegistry.register({
      id: 'own-resident-house',
      kind: 'generic',
      label: `Your Home (@${activeResident.username})`,
      promptText: `Welcome Home! Press E for House Info (${activeResident.plot.plotId})`,
      description: `This is your permanent Christ Street home (${houseLabel}, Plot ${activeResident.plot.plotId}).`,
      x: activeResident.plot.plotX,
      y: 2.2,
      z: activeResident.plot.plotZ,
      triggerX: activeResident.plot.spawnX,
      triggerZ: activeResident.plot.spawnZ,
      interactionRadius: 6.2,
      cameraDistance: 7.4,
      cameraHeight: 3.3,
      transitionDuration: 0.55,
      priority: 2,
      autoThirdPerson: true,
      available: true,
    });
  }, [activeResident, interactionRegistry]);

  const {
    promptTarget,
    activeInteraction,
    cameraMode,
    cameraTargetRef,
    stepInteractionDetection,
    triggerInteraction,
    closeInteraction,
  } = useInteractionDetector({
    registry: interactionRegistry,
    playerStateRef,
    disabled:
      loginOpen ||
      welcomeOpen ||
      customizerOpen ||
      anyPrivateMission ||
      heist.introOpen ||
      stolenSleigh.phase === 'MISSION_PREVIEW' ||
      stolenSleigh.phase === 'PARTY_LOBBY',
    suppressKeyE: Boolean(
      ridingBike ||
        nearbyBike ||
        passengerDriver ||
        nearbyDriver ||
        heist.nearWorkshopGift ||
        heist.nearHidingTree ||
        heist.introOpen ||
        snowball.nearToymakerStall ||
        sleighSessionState.suppressKeyE
    ),
  });

  // Auto-dismiss status toast cleanly
  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(null), 6500);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  const handleLoginExisting = useCallback(
    async (rawUsername: string): Promise<string | null> => {
      // Trigger fullscreen + landscape lock synchronously within user gesture before async fetch
      void requestMobileLandscapeFullscreen();
      const res = await loginExistingFollower(rawUsername, houses);
      if (!res.ok || !res.resident) {
        return res.error ?? 'Could not sign in.';
      }
      setActiveResident(res.resident);
      if (res.initialOutfitId) {
        setSelectedOutfitId(res.initialOutfitId);
      }
      setIsLoggedIn(true);
      setLoginOpen(false);
      setStatusToast(
        `Welcome back, @${res.resident.username}! Spawned outside Plot ${res.resident.plot.plotId}.`
      );
      return null;
    },
    [houses]
  );

  const handleRegisterNewFollower = useCallback(
    async (rawUsername: string, inviteCode: string): Promise<string | null> => {
      void requestMobileLandscapeFullscreen();
      const res = await registerNewFollowerWithCode(rawUsername, inviteCode, houses);
      if (!res.ok || !res.resident) {
        return res.error ?? 'Could not register new follower.';
      }

      const created = res.resident;
      setHouses((prev) =>
        prev.some((h) => h.residentId === created.residentId) ? prev : [...prev, created]
      );
      setActiveResident(created);
      if (res.initialOutfitId) {
        setSelectedOutfitId(res.initialOutfitId);
      }
      setIsLoggedIn(true);
      setLoginOpen(false);
      setStatusToast(
        res.isNewHouse
          ? `Home created for @${created.username} at Plot ${created.plot.plotId}! Next time, sign in with just your Instagram ID.`
          : `Welcome back, @${created.username}! Loaded your Plot ${created.plot.plotId}.`
      );
      return null;
    },
    [houses]
  );

  const handleGuestPreview = useCallback(() => {
    void requestMobileLandscapeFullscreen();
    setIsLoggedIn(true);
    setLoginOpen(false);
    setStatusToast(`Exploring locally as @${activeResident.username}.`);
  }, [activeResident.username]);

  const handleSelectOutfit = useCallback(
    (outfitId: string) => {
      setSelectedOutfitId(outfitId);
      saveResidentOutfit(activeResident.residentId, activeResident.username, outfitId);
    },
    [activeResident.residentId, activeResident.username]
  );

  const handleFocusLocation = useCallback((x: number, z: number, label: string) => {
    setFocusTarget({ x, z });
    setFocusLabel(label);
  }, []);

  const handleResetCamera = useCallback(() => {
    setFocusTarget(null);
    setFocusLabel(null);
  }, []);

  const handleReturnHome = useCallback(() => {
    teleportToSpawn(activeResident.plot.spawnX, activeResident.plot.spawnZ);
    setFocusTarget(null);
    setFocusLabel(null);
  }, [activeResident.plot.spawnX, activeResident.plot.spawnZ, teleportToSpawn]);

  const handleVisitHouse = useCallback(
    (house: SampleResidentHouse) => {
      teleportToSpawn(house.plot.spawnX, house.plot.spawnZ);
      setFocusTarget(null);
      setFocusLabel(null);
    },
    [teleportToSpawn]
  );

  if (!webglSupported) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-[#0b162c] p-6 text-center text-white">
        <h1 className="text-2xl font-bold text-amber-300">CHRIST STREET</h1>
        <p className="mt-2 max-w-md text-sm text-slate-300">
          Your browser does not appear to have WebGL enabled. Please enable hardware acceleration
          or open CHRIST STREET in a modern desktop or mobile browser.
        </p>
      </div>
    );
  }

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#0b162c]">
      <Suspense fallback={<LoadingScreen />}>
        <ChristmasWorld
          quality={quality}
          snowEnabled={snowEnabled}
          houses={houses}
          localResident={activeResident}
          avatarAppearance={avatarAppearance}
          playerStateRef={playerStateRef}
          riderOffsetYRef={riderOffsetYRef}
          parkedBikes={parkedBikes}
          ridingBike={effectiveRidingBike}
          isPassenger={Boolean(passengerDriver)}
          localChatMessage={localChatMessage}
          onStepBikes={stepBikeSystem}
          remoteIds={remoteIds}
          remoteMapRef={remoteMapRef}
          cameraTargetRef={cameraTargetRef}
          cameraBasisRef={cameraBasisRef}
          onStepPlayer={handleStepPlayer}
          onStepInteraction={stepInteractionDetection}
          focusTarget={focusTarget}
          zoom={zoom}
          onZoomChange={setZoom}
          heistPhase={heist.phase}
          heistRuntimeRef={heist.runtimeRef}
          hidingTree={heist.hidingTree}
          isPrivateMissionActive={heist.isPrivateMissionActive}
          isCarryingGift={heist.isCarryingGift}
          isKnockedDown={heist.isKnockedDown || stolenSleigh.isKnockedDown}
          isChaseCamera={heist.isChaseCameraActive || stolenSleigh.isChaseCameraActive}
          isCinematic={heist.isCinematicActive}
          holdingSnowball={snowball.snowballEquipped}
          snowballAimRef={snowball.aimRef}
          snowballFlightsRef={snowball.flightsRef}
          snowballBurstsRef={snowball.burstsRef}
          snowballTargetsRef={snowball.targetsRef}
          onSnowballThrow={snowball.throwEquippedSnowball}
          sleighPhase={stolenSleigh.phase}
          sleighRuntimeRef={stolenSleigh.runtimeRef}
          showPinkSleighRing={
            !heist.isPrivateMissionActive &&
            !snowball.snowballEquipped &&
            stolenSleigh.phase === 'IDLE'
          }
          hideStolenSleigh={stolenSleigh.isPrivateMissionActive}
          isSleighCinematic={stolenSleigh.isCinematicActive}
          isDrivingSleigh={stolenSleigh.isDrivingSleigh}
          isSleighPassenger={stolenSleigh.isSleighPassenger}
          isSleighRearDefenderAim={
            stolenSleigh.isSleighPassenger &&
            stolenSleigh.defenderAmmo > 0 &&
            stolenSleigh.phase === 'ESCAPING_TO_WORKSHOP'
          }
          sleighDefenderAimRef={stolenSleigh.defenderAimRef}
          sleighDefenderShotsRef={stolenSleigh.defenderShotsRef}
          sleighDefenderSplashesRef={stolenSleigh.defenderSplashesRef}
          onSleighDefenderThrow={stolenSleigh.throwDefenderSnowball}
          bikeRacePhase={bikeRace.phase}
          bikeRaceCheckpointIndex={bikeRace.checkpointIndex}
          bikeRaceParticipants={bikeRace.participants}
          bikeRaceRuntimeRef={bikeRace.runtimeRef}
          hideRemotePlayers={hideAllRemotes}
        />
      </Suspense>

      <GameHUD
        username={activeResident.username}
        plotId={activeResident.plot.plotId}
        outfitName={selectedOutfit.name}
        onlineCount={onlineCount}
        totalResidents={houses.length}
        statusToast={statusToast}
        onDismissToast={() => setStatusToast(null)}
        houses={houses}
        onVisitHouse={handleVisitHouse}
        onOpenCustomizer={() => setCustomizerOpen(true)}
        cameraMode={cameraMode}
        promptTarget={promptTarget}
        activeInteraction={activeInteraction}
        nearbyBike={nearbyBike}
        ridingBike={ridingBike}
        nearbyDriver={nearbyDriver}
        passengerDriver={passengerDriver}
        onToggleBike={toggleMountOrDismount}
        onTogglePassenger={togglePassengerRide}
        onInteract={triggerInteraction}
        onCloseInteraction={closeInteraction}
        quality={quality}
        onQualityChange={setQuality}
        snowEnabled={snowEnabled}
        onToggleSnow={toggleSnow}
        showMobileControls={showMobileControls}
        onToggleMobileControls={toggleMobileControls}
        zoom={zoom}
        onZoomChange={setZoom}
        focusLabel={focusLabel}
        onFocusLocation={handleFocusLocation}
        onResetCamera={handleResetCamera}
        onReturnHome={handleReturnHome}
        onEmote={triggerEmote}
        onSendChat={handleSendChat}
        onOpenHelp={() => setWelcomeOpen(true)}
        onOpenLogin={() => setLoginOpen(true)}
        playerStateRef={playerStateRef}
        remoteMapRef={remoteMapRef}
        localResident={activeResident}
        isMissionActive={anyPrivateMission}
        suppressVillagePrompts={
          heist.nearWorkshopGift ||
          snowball.nearToymakerStall ||
          (stolenSleigh.phase === 'IDLE' && stolenSleigh.nearStartRing) ||
          (bikeRace.phase === 'IDLE' && bikeRace.nearPortal) ||
          anyPrivateMission
        }
        missionTarget={
          heist.isPrivateMissionActive && heist.hidingTree
            ? { x: heist.hidingTree.x, z: heist.hidingTree.z }
            : stolenSleigh.isPrivateMissionActive
              ? stolenSleigh.phase === 'ESCAPING_TO_WORKSHOP' ||
                stolenSleigh.phase === 'SLEIGH_RESCUED'
                ? { x: SLEIGH_WORKSHOP_HOME.x, z: SLEIGH_WORKSHOP_HOME.z }
                : {
                    x: stolenSleigh.runtimeRef.current.sleighX,
                    z: stolenSleigh.runtimeRef.current.sleighZ,
                  }
              : bikeRace.isMissionActive && bikeRace.activeCheckpoint
                ? { x: bikeRace.activeCheckpoint.x, z: bikeRace.activeCheckpoint.z }
                : null
        }
        coinsBalance={heist.coinsBalance}
      />

      <HeistHUD
        phase={heist.phase}
        introOpen={heist.introOpen}
        timeLeftSeconds={heist.timeLeftSeconds}
        headStartDigit={heist.headStartDigit}
        chancesLeft={heist.chancesLeft}
        graceSecondsLeft={heist.graceSecondsLeft}
        failReason={heist.failReason}
        nearWorkshopGift={heist.nearWorkshopGift}
        nearHidingTree={heist.nearHidingTree}
        hidingTree={heist.hidingTree}
        alertBanner={heist.alertBanner}
        coinsBalance={heist.coinsBalance}
        lastAwardedCoins={heist.lastAwardedCoins}
        rewardStatusNote={heist.rewardStatusNote}
        showMobileControls={showMobileControls}
        onOpenIntro={heist.openMissionIntro}
        onCloseIntro={heist.closeMissionIntro}
        onStartHeist={heist.beginHeistFromGiftSpot}
        onHideAtTree={heist.triggerHideAtTree}
        onRetry={heist.retryMission}
        onExitToVillage={heist.exitMissionToVillage}
      />

      <SnowballHUD
        snowballAmmo={snowball.snowballAmmo}
        snowballEquipped={snowball.snowballEquipped}
        nearToymakerStall={snowball.nearToymakerStall}
        buyingBusy={snowball.buyingBusy}
        snowBanner={snowball.snowBanner}
        lockedTargetName={snowball.lockedTargetName}
        frozenDamageActive={snowball.frozenDamageActive}
        coinsBalance={heist.coinsBalance}
        showMobileControls={showMobileControls}
        isInHeistMission={anyPrivateMission}
        aimRef={snowball.aimRef}
        onBuySnowball={(c) => void snowball.handleBuySnowball(c)}
        onToggleEquip={snowball.toggleEquipSnowball}
        onCancelAim={snowball.unequipSnowball}
        onThrow={() => void snowball.throwEquippedSnowball()}
      />

      <StolenSleighHUD
        phase={stolenSleigh.phase}
        mode={stolenSleigh.mode}
        nearStartRing={stolenSleigh.nearStartRing}
        nearCaveOrParkedSleigh={stolenSleigh.nearCaveOrParkedSleigh}
        driverTaken={stolenSleigh.driverTaken}
        passengerTaken={stolenSleigh.passengerTaken}
        isDrivingSleigh={stolenSleigh.isDrivingSleigh}
        isSleighPassenger={stolenSleigh.isSleighPassenger}
        reboardSecondsLeft={stolenSleigh.reboardSecondsLeft}
        defenderAmmo={stolenSleigh.defenderAmmo}
        monsterHp={stolenSleigh.monsterHp}
        monsterLocked={stolenSleigh.monsterLocked}
        objectiveText={stolenSleigh.objectiveText}
        alertBanner={stolenSleigh.alertBanner}
        coinsBalance={heist.coinsBalance}
        lastAwardedCoins={stolenSleigh.lastAwardedCoins}
        partyMembers={stolenSleigh.partyMembers}
        eligibleCoopFriends={stolenSleigh.eligibleCoopFriends}
        incomingInvite={stolenSleigh.incomingInvite}
        partnerDisconnectedNotice={stolenSleigh.partnerDisconnectedNotice}
        isHost={stolenSleigh.isHost}
        showMobileControls={showMobileControls}
        defenderAimRef={stolenSleigh.defenderAimRef}
        onOpenPreview={stolenSleigh.openMissionPreview}
        onClosePreview={stolenSleigh.closeMissionPreview}
        onStartSolo={stolenSleigh.startSoloMission}
        onOpenCoopLobby={stolenSleigh.enterCoopLobbyAsHost}
        onInviteFriend={stolenSleigh.sendCoopInvite}
        onAcceptInvite={stolenSleigh.acceptIncomingInvite}
        onDeclineInvite={stolenSleigh.declineIncomingInvite}
        onLaunchCoop={stolenSleigh.launchCoopMission}
        onBoardSeat={stolenSleigh.boardSleighAs}
        onDismountSleigh={stolenSleigh.dismountSleigh}
        onDefenderThrow={stolenSleigh.throwDefenderSnowball}
        onExitToVillage={stolenSleigh.exitMissionToVillage}
      />

      <BikeRaceHUD
        phase={bikeRace.phase}
        mode={bikeRace.mode}
        nearPortal={bikeRace.nearPortal}
        nearGridBikeSlot={bikeRace.nearGridBikeSlot}
        isSeatedOnRaceBike={bikeRace.isSeatedOnRaceBike}
        countdownDigit={bikeRace.countdownDigit}
        timeLeftSeconds={bikeRace.timeLeftSeconds}
        checkpointIndex={bikeRace.checkpointIndex}
        totalCheckpoints={bikeRace.totalCheckpoints}
        rankLabel={bikeRace.rankLabel}
        totalRacers={bikeRace.totalRacers}
        bumpNotice={bikeRace.bumpNotice}
        resultSubtitle={bikeRace.resultSubtitle}
        alertBanner={bikeRace.alertBanner}
        coinsBalance={heist.coinsBalance}
        participants={bikeRace.participants}
        invitedIds={bikeRace.invitedIds}
        onlinePlayers={bikeRace.onlinePlayers}
        localResidentId={activeResident.residentId}
        hostResidentId={bikeRace.hostResidentId}
        pendingInvite={bikeRace.pendingInvite}
        showMobileControls={showMobileControls}
        onOpenModal={bikeRace.openMissionModal}
        onCloseModal={bikeRace.closeMissionModal}
        onStartSolo={() => void bikeRace.startSoloRace()}
        onOpenMultiplayerLobby={bikeRace.openMultiplayerLobby}
        onInviteFriend={bikeRace.inviteFriendToRace}
        onLaunchMultiplayerGrid={() => void bikeRace.launchMultiplayerGrid()}
        onBoardGridBike={bikeRace.boardNearestGridBike}
        onAcceptInvite={bikeRace.acceptInvite}
        onDeclineInvite={bikeRace.declineInvite}
        onQuit={bikeRace.quitBikeRace}
      />

      {showMobileControls &&
        !loginOpen &&
        !welcomeOpen &&
        !passengerDriver &&
        !stolenSleigh.isSleighPassenger &&
        !heist.shouldFreezePlayerControls &&
        !stolenSleigh.shouldFreezeControls &&
        !bikeRace.shouldFreezeControls &&
        (effectiveRidingBike || stolenSleigh.isDrivingSleigh ? (
          <MobileBikeControls bikeSteerRef={bikeSteerRef} />
        ) : (
          <MobileJoystick
            joystickRef={joystickRef}
            autoRun={autoRun}
            onToggleAutoRun={toggleAutoRun}
            onStopAutoRun={stopAutoRun}
            onJump={triggerJump}
            onWave={() => triggerEmote('wave')}
            onDance={() => triggerEmote('dance')}
          />
        ))}

      <UsernameEntry
        open={loginOpen}
        totalResidents={houses.length}
        isSupabaseConnected={env.isSupabaseConfigured}
        onLoginExisting={handleLoginExisting}
        onRegisterNewFollower={handleRegisterNewFollower}
        onGuestPreview={handleGuestPreview}
        onClose={isLoggedIn ? () => setLoginOpen(false) : undefined}
      />

      <WelcomeModal
        open={welcomeOpen}
        sampleUsername={activeResident.username}
        samplePlotId={activeResident.plot.plotId}
        onStart={() => setWelcomeOpen(false)}
      />

      <AvatarCustomizer
        open={customizerOpen}
        selectedOutfitId={selectedOutfitId}
        onSelectOutfit={handleSelectOutfit}
        onClose={() => setCustomizerOpen(false)}
      />

      {isLoggedIn && isMobilePortrait && !portraitBypassed && !loginOpen && !welcomeOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060d1f]/85 p-6 text-center">
          <div className="cs-wood-board relative w-full max-w-sm rounded-3xl p-6 text-[#fff7e6]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1.5 left-4 right-4 h-3 rounded-full bg-gradient-to-b from-white via-[#eaf3ff] to-[#bed6f7]"
            />
            <div className="mx-auto mb-3 mt-1 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#fde047]/60 bg-gradient-to-br from-[#dc2626] to-[#f59e0b] text-3xl shadow-lg">
              📱
            </div>
            <h2 className="text-lg font-extrabold tracking-wide text-[#ffe082]">
              Landscape Gaming Mode
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#ffebc2]">
              Rotate your phone sideways or tap below to play CHRIST STREET in full-screen landscape mode!
            </p>
            <button
              type="button"
              onClick={() => void requestMobileLandscapeFullscreen()}
              className="cs-candy-btn mt-5 w-full rounded-full px-4 py-3 text-sm font-extrabold text-white transition"
            >
              Switch to Landscape Fullscreen
            </button>
            <button
              type="button"
              onClick={() => setPortraitBypassed(true)}
              className="mt-3 text-xs font-semibold text-[#ffebc2]/80 underline underline-offset-2 hover:text-white"
            >
              Continue in Portrait anyway
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export default App;
