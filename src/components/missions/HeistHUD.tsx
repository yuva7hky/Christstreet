import { AnimatedCoinCounter } from '../ui/AnimatedCoinCounter';
import {
  HEIST_MAX_CHANCES,
  HEIST_REWARD_COINS,
  type HeistPhase,
  type HidingTreeSpot,
} from '../../features/missions/heistTypes';

interface HeistHUDProps {
  phase: HeistPhase;
  introOpen: boolean;
  timeLeftSeconds: number;
  headStartDigit: number | null;
  chancesLeft: number;
  graceSecondsLeft: number;
  failReason: 'timer' | 'chances';
  nearWorkshopGift: boolean;
  nearHidingTree: boolean;
  hidingTree: HidingTreeSpot | null;
  alertBanner: string | null;
  coinsBalance: number;
  lastAwardedCoins: number;
  rewardStatusNote: string | null;
  showMobileControls: boolean;
  onOpenIntro: () => void;
  onCloseIntro: () => void;
  onStartHeist: () => void;
  onHideAtTree: () => void;
  onRetry: () => void;
  onExitToVillage: () => void;
}

function formatTimer(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function GoldCoinIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex items-center justify-center rounded-full border border-amber-200 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 text-[10px] font-black text-amber-950 shadow-sm ${className}`}
    >
      C
    </span>
  );
}

/**
 * Dedicated Game 01 HUD layer:
 * - Workshop "E — Steal a Christmas Gift" trigger & intro brief
 * - Big centered 3-2-1-RUN head-start countdown
 * - Top-center 60s countdown + radar note + 3 Chance circles + Recovery Shield pill
 * - Top-right live ChristCoins counter
 * - Forest "HIDE" prompt & Mission Success / Failed outcome modals
 */
export function HeistHUD({
  phase,
  introOpen,
  timeLeftSeconds,
  headStartDigit,
  chancesLeft,
  graceSecondsLeft,
  failReason,
  nearWorkshopGift,
  nearHidingTree,
  hidingTree,
  alertBanner,
  coinsBalance,
  lastAwardedCoins,
  rewardStatusNote: _rewardStatusNote,
  showMobileControls,
  onOpenIntro,
  onCloseIntro,
  onStartHeist,
  onHideAtTree,
  onRetry: _onRetry,
  onExitToVillage,
}: HeistHUDProps) {
  const isChaseTimerVisible =
    phase === 'REINDEER_RELEASED' ||
    phase === 'CHASE_ACTIVE' ||
    phase === 'PLAYER_CAUGHT' ||
    phase === 'PLAYER_RECOVERY' ||
    phase === 'HIDING_REACHED';

  const isPrivateMissionActive = phase !== 'IDLE' && phase !== 'GIFT_AVAILABLE';
  const urgent = timeLeftSeconds <= 15;

  return (
    <div className="pointer-events-none fixed inset-0 z-40 flex flex-col justify-between p-2 sm:p-4">
      {/* Top Center Countdown, Radar Hint, & 3 Small Chance Dots */}
      {isChaseTimerVisible && (
        <div className="pointer-events-none fixed left-1/2 top-2.5 z-40 flex -translate-x-1/2 flex-col items-center gap-1 sm:top-3.5">
          <div
            className={`flex items-center gap-2.5 rounded-2xl border-2 px-4 py-1.5 shadow-2xl md:backdrop-blur-md ${
              urgent
                ? 'animate-pulse border-red-300 bg-red-700/95 text-white'
                : 'border-amber-300/80 bg-[#071226]/95 text-amber-300'
            }`}
          >
            <span className="text-[10px] font-extrabold uppercase tracking-widest opacity-90 sm:text-xs">
              {phase === 'HIDING_REACHED'
                ? 'HIDING...'
                : phase === 'REINDEER_RELEASED'
                  ? 'HEAD START'
                  : 'ESCAPE'}
            </span>
            <span className="font-mono text-xl font-black tracking-wider text-white sm:text-2xl">
              {formatTimer(timeLeftSeconds)}
            </span>
          </div>

          {hidingTree &&
            (phase === 'REINDEER_RELEASED' ||
              phase === 'CHASE_ACTIVE' ||
              phase === 'PLAYER_RECOVERY') && (
              <div className="rounded-full border border-amber-300/60 bg-[#071226]/90 px-3 py-0.5 text-[11px] font-bold text-amber-200 shadow-lg">
                Follow the yellow marker on radar
              </div>
            )}

          {/* 3 Small Chance Circles below the message + optional Safe Shield pill */}
          <div className="flex items-center gap-2 rounded-full border border-white/15 bg-[#071226]/90 px-3 py-1 shadow-lg">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
              Chances
            </span>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: HEIST_MAX_CHANCES }).map((_, idx) => {
                const alive = idx < chancesLeft;
                return (
                  <span
                    key={idx}
                    aria-label={alive ? 'Chance active' : 'Chance lost'}
                    className={`h-3.5 w-3.5 rounded-full border transition-all duration-300 ${
                      alive
                        ? 'scale-100 border-amber-200 bg-gradient-to-br from-rose-500 to-amber-400 shadow-[0_0_8px_rgba(244,63,94,0.8)]'
                        : 'scale-90 border-white/15 bg-slate-800/90 opacity-40'
                    }`}
                  />
                );
              })}
            </div>
            {graceSecondsLeft > 0 && (
              <span className="ml-1 rounded-full bg-sky-500/25 px-2 py-px text-[10px] font-extrabold text-sky-300">
                SAFE {graceSecondsLeft}s
              </span>
            )}
          </div>
        </div>
      )}

      {/* Top Right ChristCoins Balance Pill during active mission */}
      {isPrivateMissionActive && (
        <div className="pointer-events-auto fixed right-2.5 top-2.5 z-40 flex items-center gap-2 sm:right-4 sm:top-3.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/75 bg-[#071226]/95 px-3 py-1.5 text-xs font-extrabold text-amber-200 shadow-xl">
            <AnimatedCoinCounter value={coinsBalance} showLabel />
          </div>
          {phase !== 'MISSION_SUCCESS' && phase !== 'MISSION_FAILED' && (
            <button
              type="button"
              onClick={onExitToVillage}
              className="rounded-xl border border-white/25 bg-[#071226]/90 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 shadow hover:bg-red-700/85 hover:text-white"
            >
              Quit
            </button>
          )}
        </div>
      )}

      {/* Center Action Alert Banner */}
      {alertBanner && isPrivateMissionActive && phase !== 'MISSION_SUCCESS' && (
        <div className="pointer-events-none fixed left-1/2 top-28 z-40 -translate-x-1/2 sm:top-32">
          <div className="rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-red-700/95 via-red-600/95 to-amber-600/95 px-5 py-2 text-center text-xs font-black uppercase tracking-wider text-white shadow-2xl sm:text-sm">
            {alertBanner}
          </div>
        </div>
      )}

      {/* Huge 3 - 2 - 1 - RUN! Head-Start Countdown */}
      {headStartDigit !== null && (
        <div className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center">
          <div className="flex flex-col items-center">
            <span className="animate-bounce select-none font-black text-7xl tracking-tight text-amber-300 drop-shadow-[0_6px_22px_rgba(220,38,38,0.95)] sm:text-8xl">
              {headStartDigit > 0 ? headStartDigit : 'RUN!'}
            </span>
            {headStartDigit > 0 && (
              <span className="mt-1 rounded-full border border-amber-300/70 bg-black/70 px-4 py-1 text-xs font-black uppercase tracking-widest text-white">
                Get out of Santa&apos;s Workshop!
              </span>
            )}
          </div>
        </div>
      )}

      {/* Workshop Steal Gift Prompt (Idle near Workshop gifts) */}
      {(phase === 'IDLE' || phase === 'GIFT_AVAILABLE') &&
        nearWorkshopGift &&
        !introOpen && (
          <div className="pointer-events-auto fixed bottom-16 left-1/2 z-40 -translate-x-1/2">
            <button
              type="button"
              onClick={onOpenIntro}
              className="flex items-center gap-2.5 rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-red-700 to-amber-600 px-5 py-2.5 text-xs font-black text-white shadow-2xl transition hover:scale-105 active:scale-95 sm:text-sm"
            >
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-black/35 px-1.5 text-xs font-black text-amber-300">
                E
              </span>
              <span>Steal a Christmas Gift</span>
            </button>
          </div>
        )}

      {/* Forest Hiding Tree Prompt */}
      {(phase === 'CHASE_ACTIVE' || phase === 'PLAYER_RECOVERY') && nearHidingTree && (
        <div
          className={`pointer-events-auto fixed left-1/2 z-50 -translate-x-1/2 ${
            showMobileControls ? 'bottom-20' : 'bottom-16'
          }`}
        >
          <button
            type="button"
            onClick={onHideAtTree}
            className="animate-bounce flex items-center gap-2.5 rounded-2xl border-2 border-yellow-200 bg-gradient-to-r from-emerald-600 to-amber-500 px-6 py-3 text-sm font-black text-white shadow-2xl transition active:scale-95"
          >
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-black/35 px-1.5 text-xs font-black text-yellow-200">
              E
            </span>
            <span>HIDE AT THE MARKED TREE!</span>
          </button>
        </div>
      )}

      {/* Mission Introduction Modal */}
      {introOpen && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060d1f]/75 p-4">
          <div className="cs-wood-board relative w-full max-w-md rounded-3xl p-5 text-[#fff7e6] sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1.5 left-5 right-5 h-3 rounded-full bg-gradient-to-b from-white via-[#eaf3ff] to-[#bed6f7]"
            />
            <div className="text-center">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#fde047]/65 bg-gradient-to-br from-[#dc2626] to-[#f59e0b] text-2xl shadow-lg">
                🎁
              </div>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300">
                Game 01 — Solo Mission
              </p>
              <h2 className="mt-0.5 text-xl font-black text-white">
                SANTA&apos;S GIFT HEIST
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-[#ffebc2]">
                Steal a wrapped gift from Santa&apos;s Workshop! Santa will run to unhitch his fastest reindeer. Use your <strong className="text-amber-300">3-2-1 head start</strong> to escape and hide at the marked pine tree before <strong className="text-white">60s</strong> runs out — you only have <strong className="text-rose-300">3 chances</strong>!
              </p>
              <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-300/60 bg-black/35 px-3.5 py-1 text-xs font-bold text-amber-200">
                <GoldCoinIcon className="h-4 w-4" />
                <span>Reward: +{HEIST_REWARD_COINS} ChristCoins</span>
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={onCloseIntro}
                className="flex-1 rounded-full border border-white/25 bg-[#10203e] px-4 py-2.5 text-xs font-bold text-slate-200 hover:bg-[#1a3159]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onStartHeist}
                className="cs-candy-btn flex-[1.5] rounded-full px-4 py-2.5 text-xs font-black text-white shadow-lg"
              >
                Steal Gift &amp; Run!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pure GTA-Style Bold On-Screen Mission Success Overlay (Auto-returns in place) */}
      {phase === 'MISSION_SUCCESS' && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center p-4 text-center">
          <h2 className="select-none font-black text-4xl uppercase tracking-tight text-amber-300 drop-shadow-[0_6px_24px_rgba(0,0,0,0.98)] sm:text-6xl">
            MISSION SUCCESS!
          </h2>
          <p className="mt-2 select-none font-black text-xl uppercase tracking-wider text-amber-200 drop-shadow-[0_4px_16px_rgba(0,0,0,0.98)] sm:text-3xl">
            +{lastAwardedCoins || HEIST_REWARD_COINS} CHRISTCOINS EARNED
          </p>
        </div>
      )}

      {/* Pure GTA-Style Bold On-Screen Mission Failed Overlay (Auto-returns in place) */}
      {phase === 'MISSION_FAILED' && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center p-4 text-center">
          <h2 className="select-none font-black text-4xl uppercase tracking-tight text-amber-300 drop-shadow-[0_6px_24px_rgba(220,38,38,0.98)] sm:text-6xl">
            MISSION FAILED!
          </h2>
          <p className="mt-2 select-none font-black text-lg uppercase tracking-wider text-rose-300 drop-shadow-[0_4px_16px_rgba(0,0,0,0.98)] sm:text-2xl">
            {failReason === 'chances'
              ? 'THE REINDEER CAUGHT YOU!'
              : 'TIME EXPIRED!'}
          </p>
        </div>
      )}
    </div>
  );
}
