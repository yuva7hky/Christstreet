import { AnimatedCoinCounter } from '../ui/AnimatedCoinCounter';
import {
  BIKE_RACE_MAX_PLAYERS,
  BIKE_RACE_REWARD_COINS,
  type BikeRaceMode,
  type BikeRacePhase,
  type RaceInviteBanner,
  type RaceParticipantInfo,
} from '../../features/games/bikeRaceTypes';
import type { PresencePlayerMeta } from '../../features/multiplayer/multiplayerTypes';

interface BikeRaceHUDProps {
  phase: BikeRacePhase;
  mode: BikeRaceMode;
  nearPortal: boolean;
  nearGridBikeSlot: number | null;
  isSeatedOnRaceBike: boolean;
  countdownDigit: number;
  timeLeftSeconds: number;
  checkpointIndex: number;
  totalCheckpoints: number;
  rankLabel: string;
  totalRacers: number;
  bumpNotice: boolean;
  resultSubtitle: string;
  alertBanner: string | null;
  coinsBalance: number;
  participants: RaceParticipantInfo[];
  invitedIds: string[];
  onlinePlayers: PresencePlayerMeta[];
  localResidentId: string;
  hostResidentId: string | null;
  pendingInvite: RaceInviteBanner | null;
  showMobileControls: boolean;
  onOpenModal: () => void;
  onCloseModal: () => void;
  onStartSolo: () => void;
  onOpenMultiplayerLobby: () => void;
  onInviteFriend: (player: PresencePlayerMeta) => void;
  onLaunchMultiplayerGrid: () => void;
  onBoardGridBike: () => void;
  onAcceptInvite: () => void;
  onDeclineInvite: () => void;
  onQuit: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function BikeRaceHUD({
  phase,
  mode,
  nearPortal,
  nearGridBikeSlot,
  isSeatedOnRaceBike,
  countdownDigit,
  timeLeftSeconds,
  checkpointIndex,
  totalCheckpoints,
  rankLabel,
  totalRacers,
  bumpNotice,
  resultSubtitle,
  alertBanner,
  coinsBalance,
  participants,
  invitedIds,
  onlinePlayers,
  localResidentId,
  hostResidentId,
  pendingInvite,
  showMobileControls,
  onOpenModal,
  onCloseModal,
  onStartSolo,
  onOpenMultiplayerLobby,
  onInviteFriend,
  onLaunchMultiplayerGrid,
  onBoardGridBike,
  onAcceptInvite,
  onDeclineInvite,
  onQuit,
}: BikeRaceHUDProps) {
  const isHost = hostResidentId === localResidentId;
  const seatedCount = participants.filter((p) => p.seatedOnBike).length;
  const inviteCandidates = onlinePlayers.filter(
    (p) =>
      p.residentId !== localResidentId &&
      !p.inMission &&
      !participants.some((pt) => pt.residentId === p.residentId)
  );

  return (
    <>
      {/* 1. Incoming Multiplayer Invite Banner */}
      {pendingInvite && phase === 'IDLE' && (
        <div className="pointer-events-auto fixed left-1/2 top-16 z-40 w-[92%] max-w-sm -translate-x-1/2 rounded-xl border border-pink-400/50 bg-[#0d1729]/95 p-3 text-white shadow-2xl backdrop-blur-md">
          <div className="text-xs font-extrabold uppercase tracking-wider text-pink-400">
            Bike Race Invite (2-5 Players)
          </div>
          <p className="mt-1 text-sm font-medium text-slate-100">
            <span className="font-bold text-amber-300">{pendingInvite.hostUsername}</span> invited
            you to race Bullet Bikes for +{BIKE_RACE_REWARD_COINS} ChristCoins!
          </p>
          <div className="mt-2.5 flex justify-end gap-2">
            <button
              type="button"
              onClick={onDeclineInvite}
              className="rounded-lg bg-slate-700/80 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-600"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={onAcceptInvite}
              className="rounded-lg bg-pink-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-md hover:bg-pink-500"
            >
              Accept &amp; Join
            </button>
          </div>
        </div>
      )}

      {/* 2. Pink Portal Prompt (IDLE) */}
      {phase === 'IDLE' && nearPortal && (
        <div
          className={`pointer-events-auto fixed left-1/2 z-30 -translate-x-1/2 ${
            showMobileControls ? 'bottom-28' : 'bottom-16'
          }`}
        >
          <button
            type="button"
            onClick={onOpenModal}
            className="flex items-center gap-2.5 rounded-full border border-pink-400/70 bg-[#0b162c]/90 px-4 py-2 text-xs font-extrabold tracking-wide text-white shadow-lg shadow-pink-500/25 backdrop-blur-md transition active:scale-95"
          >
            <span className="rounded bg-pink-600 px-2 py-0.5 text-[11px] font-black text-white">
              E
            </span>
            <span>BIKE RACE (BULLET BIKES)</span>
          </button>
        </div>
      )}

      {/* 3. Mission Preview Modal (Single Player / Multiplayer) */}
      {phase === 'MISSION_PREVIEW' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-pink-500/50 bg-[#0e192f]/95 p-5 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-black uppercase tracking-widest text-pink-400">
                  Game 04 • Vice Village Circuit
                </div>
                <h2 className="mt-0.5 text-xl font-black tracking-tight text-amber-300">
                  BULLET BIKE STREET RACE
                </h2>
              </div>
              <button
                type="button"
                onClick={onCloseModal}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 hover:bg-slate-700"
              >
                Close
              </button>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Tear through Elf &amp; Mushroom Hollow on Bullet Bikes across{' '}
              <span className="font-bold text-pink-300">10 Fixed Pink Checkpoints</span> back to
              the Start Arch. Bumping rivals slows both bikes! Finish 1st to win{' '}
              <span className="font-bold text-amber-300">+{BIKE_RACE_REWARD_COINS} ChristCoins</span>.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={onStartSolo}
                className="flex flex-col items-start rounded-xl border border-amber-400/50 bg-gradient-to-br from-amber-500/20 to-red-600/20 p-3 text-left transition hover:border-amber-300 active:scale-[0.98]"
              >
                <span className="text-sm font-black text-amber-300">SINGLE PLAYER</span>
                <span className="mt-1 text-[11px] text-slate-200">
                  Race vs 4 AI Bikers • 2:00 Time Limit • +150 C
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenMultiplayerLobby}
                className="flex flex-col items-start rounded-xl border border-pink-400/50 bg-gradient-to-br from-pink-500/25 to-purple-600/20 p-3 text-left transition hover:border-pink-300 active:scale-[0.98]"
              >
                <span className="text-sm font-black text-pink-300">MULTIPLAYER (2-5P)</span>
                <span className="mt-1 text-[11px] text-slate-200">
                  Invite up to 4 friends • Winner takes +150 C
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Multiplayer Party Lobby (Max 5 Players) */}
      {phase === 'PARTY_LOBBY' && (
        <div className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-pink-500/50 bg-[#0e192f]/95 p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-black uppercase tracking-widest text-pink-400">
                  Multiplayer Race Lobby
                </div>
                <h2 className="text-lg font-black text-amber-300">
                  RACERS ({participants.length} / {BIKE_RACE_MAX_PLAYERS})
                </h2>
              </div>
              <button
                type="button"
                onClick={onQuit}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-300 hover:bg-slate-700"
              >
                Leave
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              {participants.map((pt, idx) => (
                <div
                  key={pt.residentId}
                  className="flex items-center justify-between rounded-lg border border-slate-700/70 bg-slate-900/70 px-3 py-1.5 text-xs"
                >
                  <span className="font-bold text-slate-100">
                    Slot {idx + 1}: {pt.username}
                    {pt.residentId === hostResidentId && (
                      <span className="ml-1.5 text-[10px] font-extrabold text-amber-400">
                        HOST
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-bold text-emerald-400">READY</span>
                </div>
              ))}
            </div>

            {isHost && participants.length < BIKE_RACE_MAX_PLAYERS && (
              <div className="mt-4">
                <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                  Invite Online Friends (up to {BIKE_RACE_MAX_PLAYERS - participants.length} more)
                </div>
                <div className="mt-1.5 max-h-32 space-y-1 overflow-y-auto pr-1">
                  {inviteCandidates.length === 0 ? (
                    <div className="rounded-lg bg-slate-900/60 px-3 py-2 text-xs text-slate-400">
                      No free online friends right now.
                    </div>
                  ) : (
                    inviteCandidates.map((cand) => {
                      const alreadyInvited = invitedIds.includes(cand.residentId);
                      return (
                        <div
                          key={cand.residentId}
                          className="flex items-center justify-between rounded-lg bg-slate-900/70 px-2.5 py-1.5 text-xs"
                        >
                          <span className="truncate font-semibold text-slate-200">
                            {cand.username}
                          </span>
                          <button
                            type="button"
                            disabled={alreadyInvited}
                            onClick={() => onInviteFriend(cand)}
                            className="rounded bg-pink-600 px-2.5 py-1 text-[11px] font-bold text-white disabled:opacity-50"
                          >
                            {alreadyInvited ? 'Invited' : 'Invite'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            <div className="mt-4 flex justify-end">
              {isHost ? (
                <button
                  type="button"
                  disabled={participants.length < 2}
                  onClick={onLaunchMultiplayerGrid}
                  className="w-full rounded-xl bg-gradient-to-r from-pink-600 to-amber-500 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-lg disabled:opacity-45"
                >
                  {participants.length < 2
                    ? 'Waiting for at least 1 friend...'
                    : `Spawn ${participants.length} Bikes & Go to Grid`}
                </button>
              ) : (
                <div className="w-full rounded-xl bg-slate-800/80 py-2.5 text-center text-xs font-bold text-slate-300">
                  Waiting for Host to spawn the Start Grid...
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 5. Multiplayer Grid Boarding Prompt & Seated Banner */}
      {phase === 'GRID_BOARDING' && (
        <>
          <div className="pointer-events-auto fixed left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-pink-400/50 bg-[#0b162c]/90 px-4 py-1.5 text-xs font-extrabold text-white shadow-xl">
            <span className="text-pink-300">
              {isSeatedOnRaceBike
                ? `SEATED! Waiting for others (${seatedCount} / ${participants.length})`
                : `WALK UP TO A BULLET BIKE TO BOARD (${seatedCount} / ${participants.length})`}
            </span>
            <button
              type="button"
              onClick={onQuit}
              className="rounded-full bg-slate-700 px-2.5 py-0.5 text-[11px] text-slate-200 hover:bg-slate-600"
            >
              Quit
            </button>
          </div>

          {!isSeatedOnRaceBike && nearGridBikeSlot !== null && (
            <div
              className={`pointer-events-auto fixed left-1/2 z-30 -translate-x-1/2 ${
                showMobileControls ? 'bottom-28' : 'bottom-16'
              }`}
            >
              <button
                type="button"
                onClick={onBoardGridBike}
                className="flex items-center gap-2 rounded-full border border-pink-400 bg-pink-600/95 px-5 py-2.5 text-xs font-black uppercase tracking-wider text-white shadow-xl active:scale-95"
              >
                <span className="rounded bg-black/30 px-1.5 py-0.5 text-[11px]">E</span>
                <span>ENTER BULLET BIKE</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* 6. Active Race Top Bar + Coins + Position Pill */}
      {(phase === 'COUNTDOWN' || phase === 'RACING') && (
        <>
          {/* Top-center compact timer & checkpoint counter */}
          <div className="pointer-events-none fixed left-1/2 top-3 z-30 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-pink-400/45 bg-[#0b162c]/88 px-4 py-1.5 text-white shadow-xl backdrop-blur-md">
            <span className="text-xs font-black uppercase tracking-wider text-pink-300">
              CP {Math.min(checkpointIndex + 1, totalCheckpoints)} / {totalCheckpoints}
            </span>
            {mode === 'solo' && (
              <>
                <span className="text-slate-500">•</span>
                <span
                  className={`font-mono text-sm font-black ${
                    timeLeftSeconds <= 15 ? 'animate-pulse text-red-400' : 'text-amber-300'
                  }`}
                >
                  {formatClock(timeLeftSeconds)}
                </span>
              </>
            )}
          </div>

          {/* Top-right balance + Quit */}
          <div className="pointer-events-auto fixed right-3 top-3 z-30 flex items-center gap-2">
            <div className="rounded-full border border-amber-400/40 bg-[#0b162c]/88 px-3 py-1 shadow-lg">
              <AnimatedCoinCounter value={coinsBalance} className="text-xs" />
            </div>
            <button
              type="button"
              onClick={onQuit}
              className="rounded-full border border-slate-600/70 bg-slate-900/85 px-3 py-1 text-[11px] font-bold text-slate-200 hover:bg-slate-800"
            >
              Quit
            </button>
          </div>

          {/* GTA Vice City Style Bottom-Center/Right Rank Badge ("3rd / 5") */}
          <div
            className={`pointer-events-none fixed z-30 select-none ${
              showMobileControls ? 'bottom-32 right-6' : 'bottom-10 right-8'
            }`}
          >
            <div
              className="text-3xl font-black italic tracking-tight text-sky-300 drop-shadow-[0_3px_0_rgba(0,0,0,0.95)] sm:text-4xl"
              style={{ textShadow: '0 3px 0 #020617, 0 0 14px rgba(56,189,248,0.55)' }}
            >
              {rankLabel}
              <span className="ml-1 text-base font-extrabold text-white/80 not-italic">
                / {totalRacers}
              </span>
            </div>
          </div>

          {/* Bump Slowdown Flash */}
          {bumpNotice && (
            <div className="pointer-events-none fixed left-1/2 top-14 z-30 -translate-x-1/2 rounded-full border border-amber-400/70 bg-amber-500/20 px-3 py-0.5 text-[11px] font-black uppercase tracking-widest text-amber-200 shadow">
              BIKE BUMP! -SPEED
            </div>
          )}

          {/* 5..4..3..2..1 Launch Countdown Overlay */}
          {phase === 'COUNTDOWN' && (
            <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
              <div className="text-center">
                <div
                  className="text-7xl font-black italic text-amber-300 sm:text-8xl"
                  style={{
                    textShadow: '0 6px 0 #7c2d12, 0 0 28px rgba(236,72,153,0.75)',
                  }}
                >
                  {countdownDigit}
                </div>
                <div className="mt-1 text-xs font-black uppercase tracking-[0.3em] text-pink-300 drop-shadow">
                  ENGINES READY
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Alert Pill */}
      {alertBanner && phase !== 'MISSION_SUCCESS' && phase !== 'MISSION_FAILED' && (
        <div className="pointer-events-none fixed left-1/2 top-24 z-30 -translate-x-1/2 rounded-xl border border-pink-400/45 bg-[#0b162c]/90 px-4 py-1.5 text-center text-xs font-extrabold uppercase tracking-wide text-pink-200 shadow-lg">
          {alertBanner}
        </div>
      )}

      {/* 7. GTA Style Bold Auto-Dismiss Result Banners */}
      {phase === 'MISSION_SUCCESS' && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div className="px-4 text-center">
            <div
              className="text-4xl font-black italic tracking-wide text-amber-300 sm:text-6xl"
              style={{
                textShadow: '0 5px 0 #090d16, 0 0 32px rgba(250,204,21,0.7)',
              }}
            >
              MISSION SUCCESS!
            </div>
            <div
              className="mt-2 text-lg font-extrabold uppercase tracking-widest text-white sm:text-2xl"
              style={{ textShadow: '0 3px 0 #090d16' }}
            >
              {resultSubtitle || `+${BIKE_RACE_REWARD_COINS} CHRISTCOINS EARNED`}
            </div>
          </div>
        </div>
      )}

      {phase === 'MISSION_FAILED' && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
          <div className="px-4 text-center">
            <div
              className="text-4xl font-black italic tracking-wide text-red-500 sm:text-6xl"
              style={{
                textShadow: '0 5px 0 #090d16, 0 0 28px rgba(239,68,68,0.65)',
              }}
            >
              MISSION FAILED!
            </div>
            <div
              className="mt-2 text-base font-extrabold uppercase tracking-wider text-amber-200 sm:text-xl"
              style={{ textShadow: '0 3px 0 #090d16' }}
            >
              {resultSubtitle}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
