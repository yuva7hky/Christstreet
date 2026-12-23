import { useState, type MutableRefObject } from 'react';
import { CAMERA_CONFIG } from '../../config/gameConfig';
import { VEHICLE_CATALOG } from '../../data/bikes';
import { Minimap } from '../../features/discovery/Minimap';
import type { RemotePlayerRuntime } from '../../features/multiplayer/multiplayerTypes';
import type { ActiveWorldBike, NearbyDriver } from '../../features/vehicles/useBikeSystem';
import type {
  CameraMode,
  GraphicsQuality,
  InteractableTarget,
  PlayerRuntimeState,
  SampleResidentHouse,
} from '../../types/game';
import { Button } from '../ui/Button';
import { AnimatedCoinCounter } from '../ui/AnimatedCoinCounter';
import { GameMenu } from './GameMenu';
import { HallOfFame } from './HallOfFame';
import { InteractionModal, InteractionPrompt } from './InteractionPrompt';
import { PlayerProfileCard } from './PlayerProfileCard';

interface GameHUDProps {
  username: string;
  plotId: string;
  outfitName: string;
  onlineCount: number;
  totalResidents: number;
  statusToast: string | null;
  onDismissToast: () => void;
  houses: SampleResidentHouse[];
  onVisitHouse: (house: SampleResidentHouse) => void;
  onOpenCustomizer: () => void;
  cameraMode: CameraMode;
  promptTarget: InteractableTarget | null;
  activeInteraction: InteractableTarget | null;
  nearbyBike: ActiveWorldBike | null;
  ridingBike: ActiveWorldBike | null;
  nearbyDriver: NearbyDriver | null;
  passengerDriver: NearbyDriver | null;
  onToggleBike: () => void;
  onTogglePassenger: () => void;
  onInteract: () => void;
  onCloseInteraction: () => void;
  quality: GraphicsQuality;
  onQualityChange: (q: GraphicsQuality) => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  showMobileControls: boolean;
  onToggleMobileControls: () => void;
  zoom: number;
  onZoomChange: (next: number) => void;
  focusLabel: string | null;
  onFocusLocation: (x: number, z: number, label: string) => void;
  onResetCamera: () => void;
  onReturnHome: () => void;
  onEmote: (emote: 'wave' | 'dance' | 'sit') => void;
  onSendChat: (message: string) => void;
  onOpenHelp: () => void;
  onOpenLogin: () => void;
  playerStateRef: MutableRefObject<PlayerRuntimeState>;
  remoteMapRef: MutableRefObject<Map<string, RemotePlayerRuntime>>;
  localResident: SampleResidentHouse;
  isMissionActive?: boolean;
  suppressVillagePrompts?: boolean;
  missionTarget?: { x: number; z: number } | null;
  coinsBalance?: number;
}

export function GameHUD({
  username,
  plotId,
  outfitName,
  onlineCount,
  totalResidents,
  statusToast,
  onDismissToast,
  houses,
  onVisitHouse,
  onOpenCustomizer,
  cameraMode: _cameraMode,
  promptTarget,
  activeInteraction,
  nearbyBike,
  ridingBike,
  nearbyDriver,
  passengerDriver,
  onToggleBike,
  onTogglePassenger,
  onInteract,
  onCloseInteraction,
  quality,
  onQualityChange,
  snowEnabled,
  onToggleSnow,
  showMobileControls,
  onToggleMobileControls,
  zoom,
  onZoomChange,
  focusLabel,
  onFocusLocation,
  onResetCamera,
  onReturnHome,
  onEmote,
  onSendChat,
  onOpenHelp,
  onOpenLogin,
  playerStateRef,
  remoteMapRef,
  localResident,
  isMissionActive = false,
  suppressVillagePrompts = false,
  missionTarget = null,
  coinsBalance = 0,
}: GameHUDProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState('');

  const handleSubmitChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatDraft.trim();
    if (!trimmed) return;
    onSendChat(trimmed);
    setChatDraft('');
    setChatOpen(false);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2 sm:p-3.5">
      {/* Top Bar: Corner Minimap + Compact Profile Pill on Left, Online & Controls on Right */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-1.5 sm:gap-2">
          <Minimap
            playerStateRef={playerStateRef}
            remoteMapRef={remoteMapRef}
            houses={houses}
            localResident={localResident}
            isMissionActive={isMissionActive}
            missionTarget={missionTarget}
          />
          {!isMissionActive && (
            <PlayerProfileCard
              username={username}
              plotId={plotId}
              outfitName={outfitName}
              onOpenCustomizer={onOpenCustomizer}
              onReturnHome={onReturnHome}
              onFocusPlaza={() => onFocusLocation(0, 0, 'Central Christmas Plaza')}
              isFocusingLandmark={Boolean(focusLabel)}
              onReturnCameraToPlayer={onResetCamera}
            />
          )}
        </div>

        {/* Top-Center Slot: Hall of Fame button & compact 3-row leaderboard */}
        {!isMissionActive && (
          <div className="flex min-w-0 flex-1 justify-center px-1 max-[619px]:fixed max-[619px]:left-1/2 max-[619px]:top-[86px] max-[619px]:z-30 max-[619px]:-translate-x-1/2">
            <HallOfFame
              houses={houses}
              currentResidentId={localResident.residentId}
              coinsBalance={coinsBalance}
              enabled={!isMissionActive}
            />
          </div>
        )}

        {!isMissionActive && (
          <div className="pointer-events-auto flex flex-col items-end gap-1.5">
            {/* ChristCoins Balance + Online Counter + Small Top-Right Door Exit Icon */}
            <div className="flex items-center gap-1.5">
              <div
                title="ChristCoins Balance"
                className="flex items-center gap-1.5 rounded-xl border border-amber-300/65 bg-[#060f22]/95 px-2.5 py-1.5 text-xs font-extrabold text-amber-200 shadow-lg md:backdrop-blur-md"
              >
                <AnimatedCoinCounter value={coinsBalance} />
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-emerald-400/50 bg-[#060f22]/95 px-3 py-1.5 text-xs font-bold text-white shadow-lg md:backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                <span>
                  Online: <span className="text-emerald-300">{onlineCount}</span> / {totalResidents}
                </span>
              </div>
            <button
              type="button"
              onClick={onOpenLogin}
              title="Exit to Login"
              aria-label="Exit to Login"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-red-400/55 bg-[#060f22]/95 text-red-300 shadow-lg transition hover:bg-red-600/85 hover:text-white active:scale-95 md:backdrop-blur-md"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="secondary" onClick={onOpenLogin}>
              Account
            </Button>
            <Button size="sm" variant="secondary" onClick={onOpenHelp}>
              Controls
            </Button>
            <Button size="sm" variant="primary" onClick={() => setMenuOpen(true)}>
              Menu
            </Button>
          </div>

          {/* Camera Mode Badge & Zoom Controls */}
          <div className="rounded-xl border border-white/20 bg-[#060f22]/95 px-2.5 py-1 text-[11px] font-semibold text-slate-100 md:backdrop-blur-md">
            Camera:{' '}
            <span className="text-amber-300">
              {(Boolean(ridingBike) || Boolean(passengerDriver)) && !focusLabel
                ? '3rd-Person'
                : "Bird's-Eye"}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/20 bg-[#060f22]/95 p-1 md:backdrop-blur-md">
            <button
              type="button"
              onClick={() => onZoomChange(Math.max(CAMERA_CONFIG.minZoom, zoom - 0.15))}
              className="h-7 w-7 rounded-lg text-sm font-bold text-white hover:bg-white/10"
              aria-label="Zoom out"
            >
              −
            </button>
            <span className="px-1 text-[11px] font-medium text-slate-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => onZoomChange(Math.min(CAMERA_CONFIG.maxZoom, zoom + 0.15))}
              className="h-7 w-7 rounded-lg text-sm font-bold text-white hover:bg-white/10"
              aria-label="Zoom in"
            >
              +
            </button>
          </div>
        </div>
        )}
      </div>

      {/* Left-Corner Message Button + Quick Overhead Chat Input */}
      {!isMissionActive && (
        <div className="pointer-events-auto fixed left-2.5 top-[92px] z-30 flex items-center gap-2 sm:left-3.5 sm:top-[116px]">
        <button
          type="button"
          onClick={() => setChatOpen((prev) => !prev)}
          aria-label="Send overhead chat message"
          title="Message"
          className={`flex h-10 w-10 items-center justify-center rounded-full border-2 text-base shadow-lg transition active:scale-95 ${
            chatOpen
              ? 'border-amber-300 bg-amber-400 text-slate-950'
              : 'border-white/30 bg-[#081227]/85 text-white hover:border-amber-300/70'
          }`}
        >
          💬
        </button>

        {chatOpen && (
          <form
            onSubmit={handleSubmitChat}
            className="flex items-center gap-1.5 rounded-2xl border border-amber-300/65 bg-[#060f22]/95 p-1.5 shadow-2xl"
          >
            <input
              type="text"
              value={chatDraft}
              onChange={(e) => setChatDraft(e.target.value)}
              maxLength={70}
              autoFocus
              placeholder="Type message (7s)..."
              className="w-36 rounded-xl border border-white/15 bg-[#0e1b36] px-2.5 py-1.5 text-xs text-white placeholder-slate-400 focus:border-amber-300 focus:outline-none sm:w-48"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-500 active:scale-95"
            >
              Send
            </button>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="rounded-lg px-1.5 py-1 text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white"
              aria-label="Close message input"
            >
              ✕
            </button>
          </form>
        )}
        </div>
      )}

      {/* Clear High-Contrast Toast / Status Message */}
      {statusToast && (
        <div className="pointer-events-auto mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-amber-300/65 bg-[#060f22]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-2xl md:backdrop-blur-md">
          <span className="text-amber-300">✨</span>
          <span className="leading-snug">{statusToast}</span>
          <button
            type="button"
            onClick={onDismissToast}
            className="ml-1 rounded-md px-1.5 py-0.5 text-slate-300 hover:bg-white/15 hover:text-white"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      {/* Camera Focus Banner */}
      {focusLabel && (
        <div className="pointer-events-auto mx-auto flex items-center gap-3 rounded-full border border-amber-300/60 bg-[#060f22]/95 px-4 py-1.5 text-xs font-semibold text-white shadow-xl md:backdrop-blur-md">
          <span>
            Viewing: <strong className="text-amber-300">{focusLabel}</strong>
          </span>
          <button
            type="button"
            onClick={onResetCamera}
            className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-slate-900"
          >
            Back to Me
          </button>
        </div>
      )}

      {/* Desktop Bottom Prompts & Emote Bar vs Mobile Bottom-Center Context Action Button */}
      {showMobileControls ? (
        <div className="pointer-events-none fixed bottom-5 left-1/2 z-30 -translate-x-1/2">
          {passengerDriver ? (
            <button
              type="button"
              onClick={onTogglePassenger}
              className="pointer-events-auto rounded-2xl border-2 border-red-300/80 bg-red-600/95 px-4 py-2.5 text-xs font-extrabold text-white shadow-2xl md:backdrop-blur-md active:scale-95"
            >
              Exit Ride (@{passengerDriver.username})
            </button>
          ) : ridingBike || nearbyBike ? (
            <button
              type="button"
              onClick={onToggleBike}
              className={`pointer-events-auto rounded-2xl border-2 px-5 py-2.5 text-xs font-extrabold text-white shadow-2xl md:backdrop-blur-md active:scale-95 ${
                ridingBike
                  ? 'border-red-300/75 bg-red-600/95'
                  : 'border-emerald-300/80 bg-emerald-600/95'
              }`}
            >
              {ridingBike
                ? `Exit ${VEHICLE_CATALOG[ridingBike.kind].name}`
                : `Enter ${VEHICLE_CATALOG[nearbyBike!.kind].name}`}
            </button>
          ) : nearbyDriver ? (
            <button
              type="button"
              onClick={onTogglePassenger}
              className="pointer-events-auto rounded-2xl border-2 border-amber-300/85 bg-emerald-600/95 px-4 py-2.5 text-xs font-extrabold text-white shadow-2xl md:backdrop-blur-md active:scale-95"
            >
              🛵 Sit Behind @{nearbyDriver.username}
            </button>
          ) : (
            !activeInteraction &&
            !suppressVillagePrompts &&
            promptTarget && (
              <button
                type="button"
                onClick={onInteract}
                className="pointer-events-auto max-w-[190px] truncate rounded-2xl border-2 border-amber-300/80 bg-[#060f22]/95 px-4 py-2.5 text-xs font-extrabold text-amber-300 shadow-2xl md:backdrop-blur-md active:scale-95"
              >
                Interact: {promptTarget.label}
              </button>
            )
          )}
        </div>
      ) : (
        <div className="mb-1 flex flex-col items-center">
          {passengerDriver ? (
            <div className="pointer-events-auto mx-auto mb-2 flex items-center gap-3 rounded-2xl border border-red-300/65 bg-[#060f22]/95 px-4 py-2.5 text-white shadow-2xl md:backdrop-blur-md">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-red-300/75 bg-red-400/25 px-1.5 text-xs font-extrabold text-red-300">
                E
              </span>
              <span className="text-sm font-semibold text-white">
                Riding with @{passengerDriver.username} (Press E to Exit)
              </span>
              <Button size="sm" variant="primary" onClick={onTogglePassenger}>
                Exit
              </Button>
            </div>
          ) : ridingBike || nearbyBike ? (
            <div className="pointer-events-auto mx-auto mb-2 flex items-center gap-3 rounded-2xl border border-emerald-300/65 bg-[#060f22]/95 px-4 py-2.5 text-white shadow-2xl md:backdrop-blur-md">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-emerald-300/75 bg-emerald-400/25 px-1.5 text-xs font-extrabold text-emerald-300">
                E
              </span>
              <span className="text-sm font-semibold text-white">
                {ridingBike
                  ? `Riding ${VEHICLE_CATALOG[ridingBike.kind].name} (Press E to Exit)`
                  : `Press E to Ride ${VEHICLE_CATALOG[nearbyBike!.kind].name}`}
              </span>
              <Button size="sm" variant="primary" onClick={onToggleBike}>
                {ridingBike ? 'Exit' : 'Ride'}
              </Button>
            </div>
          ) : nearbyDriver ? (
            <div className="pointer-events-auto mx-auto mb-2 flex items-center gap-3 rounded-2xl border border-amber-300/70 bg-[#060f22]/95 px-4 py-2.5 text-white shadow-2xl md:backdrop-blur-md">
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-amber-300/75 bg-amber-400/25 px-1.5 text-xs font-extrabold text-amber-300">
                E
              </span>
              <span className="text-sm font-semibold text-white">
                Sit Behind @{nearbyDriver.username} ({VEHICLE_CATALOG[nearbyDriver.vehicleKind].name})
              </span>
              <Button size="sm" variant="primary" onClick={onTogglePassenger}>
                Sit
              </Button>
            </div>
          ) : (
            !activeInteraction &&
            !suppressVillagePrompts && (
              <InteractionPrompt target={promptTarget} onInteract={onInteract} />
            )
          )}
          <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-white/20 bg-[#060f22]/90 px-2.5 py-1.5 shadow-lg md:backdrop-blur-md">
            <Button size="sm" variant="ghost" onClick={() => onEmote('wave')}>
              👋 Wave
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onEmote('dance')}>
              💃 Dance
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (nearbyDriver) {
                  onTogglePassenger();
                } else {
                  onEmote('sit');
                }
              }}
            >
              🪑 Sit
            </Button>
          </div>
        </div>
      )}

      <InteractionModal target={activeInteraction} onClose={onCloseInteraction} />

      <GameMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        houses={houses}
        onVisitHouse={onVisitHouse}
        quality={quality}
        onQualityChange={onQualityChange}
        snowEnabled={snowEnabled}
        onToggleSnow={onToggleSnow}
        showMobileControls={showMobileControls}
        onToggleMobileControls={onToggleMobileControls}
        onFocusLocation={onFocusLocation}
        onResetCamera={onResetCamera}
      />
    </div>
  );
}
