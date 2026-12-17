import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameHUD } from './components/hud/GameHUD';
import { LoadingScreen } from './components/ui/LoadingScreen';
import { WelcomeModal } from './components/ui/WelcomeModal';
import { getAppEnvironment } from './config/environment';
import { CAMERA_CONFIG, DEFAULT_AVATAR_APPEARANCE } from './config/gameConfig';
import {
  getCharacterOutfitById,
  getRandomCharacterOutfit,
} from './data/characterOutfits';
import { HOUSE_CATALOG } from './data/houseCatalog';
import { INITIAL_INTERACTABLES } from './data/interactables';
import { SAMPLE_RESIDENTS } from './data/sampleResidents';
import { UsernameEntry } from './features/authentication/UsernameEntry';
import { AvatarCustomizer } from './features/avatar/AvatarCustomizer';
import { InteractionRegistry } from './features/interactions/interactionRegistry';
import { useInteractionDetector } from './features/interactions/useInteractionDetector';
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
  });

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
  } = useBikeSystem({
    playerStateRef,
    ridingSpeedRef,
    remoteMapRef,
    disabled: loginOpen || welcomeOpen || customizerOpen,
  });

  const { sendChatBroadcast } = usePlayerBroadcast({
    channel,
    residentId: activeResident.residentId,
    username: activeResident.username,
    outfitId: selectedOutfitId,
    vehicleKind: ridingBike?.kind ?? null,
    passengerOf: passengerDriver?.residentId ?? null,
    playerStateRef,
    enabled: isLoggedIn,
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
      if (!passengerDriver) {
        stepFrame(dt);
      }
    },
    [passengerDriver, stepFrame]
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
    disabled: loginOpen || welcomeOpen || customizerOpen,
    suppressKeyE: Boolean(ridingBike || nearbyBike || passengerDriver || nearbyDriver),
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
          ridingBike={ridingBike}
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
      />

      {showMobileControls &&
        !loginOpen &&
        !welcomeOpen &&
        !passengerDriver &&
        (ridingBike ? (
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
