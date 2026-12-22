import { useRef, useState } from 'react';
import type { SnowballAimState } from '../../features/games/useSnowballFight';
import {
  SLEIGH_DEFENDER_SNOWBALLS,
  SLEIGH_MONSTER_MAX_HP,
  SLEIGH_SOLO_REWARD_COINS,
  type SleighPartyMember,
  type StolenSleighMode,
  type StolenSleighPhase,
} from '../../features/missions/stolenSleighTypes';
import type {
  PresencePlayerMeta,
  SleighCoopInviteBroadcast,
} from '../../features/multiplayer/multiplayerTypes';
import { AnimatedCoinCounter } from '../ui/AnimatedCoinCounter';

interface StolenSleighHUDProps {
  phase: StolenSleighPhase;
  mode: StolenSleighMode;
  nearStartRing: boolean;
  nearCaveOrParkedSleigh: boolean;
  driverTaken: boolean;
  passengerTaken: boolean;
  isDrivingSleigh: boolean;
  isSleighPassenger: boolean;
  reboardSecondsLeft: number;
  defenderAmmo: number;
  monsterHp: number;
  monsterLocked: boolean;
  objectiveText: string;
  alertBanner: string | null;
  coinsBalance: number;
  lastAwardedCoins: number;
  partyMembers: SleighPartyMember[];
  eligibleCoopFriends: PresencePlayerMeta[];
  incomingInvite: SleighCoopInviteBroadcast | null;
  partnerDisconnectedNotice: string | null;
  isHost: boolean;
  showMobileControls: boolean;
  defenderAimRef: React.MutableRefObject<SnowballAimState>;
  onOpenPreview: () => void;
  onClosePreview: () => void;
  onStartSolo: () => void;
  onOpenCoopLobby: () => void;
  onInviteFriend: (friend: PresencePlayerMeta) => void;
  onAcceptInvite: () => void;
  onDeclineInvite: () => void;
  onLaunchCoop: () => void;
  onBoardSeat: (seat: 'driver' | 'passenger') => void;
  onDismountSleigh: () => void;
  onDefenderThrow: () => void;
  onExitToVillage: () => void;
}

const DEF_PAD_RADIUS = 44;

/**
 * Dedicated HUD for Mission 03: THE STOLEN SLEIGH (Solo + Max 2-Player Co-op):
 * - Pink Ring Entry & Mode Preview + 2-Player Party Lobby
 * - Dual "Drive [E]" vs "Sit Back [R]" Boarding Choices
 * - 10s Re-board Countdown Warning after monster knockoff
 * - Rear Seat Defender 4 Snowballs, Monster HP bar, & Right-Side Aim/Throw Joystick
 * - Bold GTA "MISSION SUCCESS!" / "MISSION FAILED!" auto-dismiss overlays
 */
export function StolenSleighHUD({
  phase,
  mode,
  nearStartRing,
  nearCaveOrParkedSleigh,
  driverTaken,
  passengerTaken,
  isDrivingSleigh,
  isSleighPassenger,
  reboardSecondsLeft,
  defenderAmmo,
  monsterHp,
  monsterLocked,
  objectiveText,
  alertBanner,
  coinsBalance,
  lastAwardedCoins,
  partyMembers,
  eligibleCoopFriends,
  incomingInvite,
  partnerDisconnectedNotice,
  isHost,
  showMobileControls,
  defenderAimRef,
  onOpenPreview,
  onClosePreview,
  onStartSolo,
  onOpenCoopLobby,
  onInviteFriend,
  onAcceptInvite,
  onDeclineInvite,
  onLaunchCoop,
  onBoardSeat,
  onDismountSleigh,
  onDefenderThrow,
  onExitToVillage,
}: StolenSleighHUDProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggingAim, setDraggingAim] = useState(false);

  const isPrivateMissionActive =
    phase !== 'IDLE' && phase !== 'MISSION_PREVIEW' && phase !== 'PARTY_LOBBY';

  const updateAimFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > DEF_PAD_RADIUS) {
      dx = (dx / dist) * DEF_PAD_RADIUS;
      dy = (dy / dist) * DEF_PAD_RADIUS;
    }
    setKnobPos({ x: dx, y: dy });

    const normX = dx / DEF_PAD_RADIUS;
    const normY = -dy / DEF_PAD_RADIUS;
    defenderAimRef.current.yawOffset = -normX * 1.25;
    defenderAimRef.current.pitch = Math.max(0.16, Math.min(0.92, 0.36 + normY * 0.38));
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      {/* Pink Mission Ring Prompt */}
      {phase === 'IDLE' && nearStartRing && (
        <div
          className={`pointer-events-auto fixed left-1/2 z-40 -translate-x-1/2 ${
            showMobileControls ? 'bottom-28' : 'bottom-16'
          }`}
        >
          <button
            type="button"
            onClick={onOpenPreview}
            className="flex items-center gap-2.5 rounded-2xl border-2 border-pink-300 bg-gradient-to-r from-pink-700 via-rose-600 to-amber-600 px-5 py-2.5 text-xs font-black text-white shadow-2xl transition hover:scale-105 active:scale-95 sm:text-sm"
          >
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-black/35 px-1.5 text-xs font-black text-pink-200">
              E
            </span>
            <span>THE STOLEN SLEIGH</span>
          </button>
        </div>
      )}

      {/* Incoming Co-op Party Invite */}
      {incomingInvite && phase === 'IDLE' && (
        <div className="pointer-events-auto fixed right-3 top-20 z-50 w-72 rounded-2xl border-2 border-pink-300/80 bg-[#0b162c]/95 p-4 text-white shadow-2xl sm:right-5">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-pink-300">
            Mission 03 Co-op Invite (2 Players)
          </p>
          <p className="mt-1 text-xs font-bold">
            @{incomingInvite.hostUsername} invited you to{' '}
            <span className="text-amber-300">THE STOLEN SLEIGH</span>!
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={onDeclineInvite}
              className="flex-1 rounded-xl border border-white/25 bg-white/10 py-1.5 text-xs font-bold hover:bg-white/20"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={onAcceptInvite}
              className="flex-1 rounded-xl bg-gradient-to-r from-pink-600 to-rose-500 py-1.5 text-xs font-black text-white shadow"
            >
              Accept
            </button>
          </div>
        </div>
      )}

      {/* Mission Preview Modal */}
      {phase === 'MISSION_PREVIEW' && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060d1f]/75 p-4">
          <div className="cs-wood-board relative w-full max-w-md rounded-3xl p-5 text-[#fff7e6] sm:p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1.5 left-5 right-5 h-3 rounded-full bg-gradient-to-b from-white via-[#eaf3ff] to-[#bed6f7]"
            />
            <div className="text-center">
              <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-pink-300/70 bg-gradient-to-br from-pink-600 to-rose-600 text-2xl shadow-lg">
                🛷
              </div>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-pink-300">
                Mission 03 · Difficulty: Hard
              </p>
              <h2 className="mt-0.5 text-xl font-black text-white">THE STOLEN SLEIGH</h2>
              <p className="mt-2 text-xs leading-relaxed text-[#ffebc2]">
                A Frost Troll hopped into Santa&apos;s 4-reindeer sleigh and rode to the East Perimeter Ice Cave! Track it down, rescue &amp; drive the sleigh back to Santa&apos;s Workshop.
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold">
                <span className="rounded-full border border-amber-300/60 bg-black/35 px-3 py-1 text-amber-200">
                  Solo Reward: +{SLEIGH_SOLO_REWARD_COINS} ChristCoins
                </span>
                <span className="rounded-full border border-pink-300/60 bg-black/35 px-3 py-1 text-pink-200">
                  Co-op: Driver + Snowball Defender
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onStartSolo}
                className="cs-candy-btn w-full rounded-full px-4 py-2.5 text-xs font-black text-white shadow-lg"
              >
                1. PLAY SOLO (+{SLEIGH_SOLO_REWARD_COINS} ChristCoins)
              </button>
              <button
                type="button"
                onClick={onOpenCoopLobby}
                className="w-full rounded-full border-2 border-pink-300/70 bg-pink-700/80 px-4 py-2.5 text-xs font-black text-white shadow-lg hover:bg-pink-600"
              >
                2. PLAY WITH FRIEND (2-Player Co-op)
              </button>
              <button
                type="button"
                onClick={onClosePreview}
                className="w-full rounded-full border border-white/25 bg-[#10203e] px-4 py-2 text-xs font-bold text-slate-200 hover:bg-[#1a3159]"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2-Player Co-op Party Lobby */}
      {phase === 'PARTY_LOBBY' && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060d1f]/80 p-4">
          <div className="cs-wood-board relative w-full max-w-md rounded-3xl p-5 text-[#fff7e6]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1.5 left-5 right-5 h-3 rounded-full bg-gradient-to-b from-white via-[#eaf3ff] to-[#bed6f7]"
            />
            <h2 className="text-center text-lg font-black text-amber-200">
              CO-OP PARTY LOBBY ({partyMembers.length}/2)
            </h2>
            <p className="mt-1 text-center text-[11px] text-[#ffebc2]">
              Player 1 Drives Front · Player 2 Sits Back with 4 Snowballs!
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {[0, 1].map((slotIdx) => {
                const m = partyMembers[slotIdx];
                return (
                  <div
                    key={slotIdx}
                    className="flex flex-col items-center rounded-2xl border border-white/20 bg-black/35 p-3 text-center"
                  >
                    <span className="text-xl">{m ? '🧝' : '➕'}</span>
                    <span className="mt-1 truncate text-xs font-extrabold text-white">
                      {m ? `@${m.username}` : 'Waiting for Friend...'}
                    </span>
                    <span
                      className={`mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        m ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {m ? 'READY' : 'Empty Slot (Max 2)'}
                    </span>
                  </div>
                );
              })}
            </div>

            {isHost && partyMembers.length < 2 && (
              <div className="mt-3 max-h-32 overflow-y-auto rounded-2xl border border-white/15 bg-black/30 p-2">
                <p className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">
                  Invite Online Friend
                </p>
                {eligibleCoopFriends.length === 0 ? (
                  <p className="px-1 py-2 text-center text-xs text-slate-400">
                    No free online players available right now.
                  </p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {eligibleCoopFriends.map((f) => (
                      <div
                        key={f.residentId}
                        className="flex items-center justify-between rounded-xl bg-white/10 px-2.5 py-1.5"
                      >
                        <span className="truncate text-xs font-bold text-white">
                          @{f.username}
                        </span>
                        <button
                          type="button"
                          onClick={() => onInviteFriend(f)}
                          className="rounded-lg bg-pink-600 px-2.5 py-1 text-[11px] font-black text-white hover:bg-pink-500"
                        >
                          Invite
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <p className="mt-2.5 text-center text-[10px] text-amber-200/80">
              Co-op reward payout awaits your approved payout rule (currently 0 in preview).
            </p>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={onExitToVillage}
                className="flex-1 rounded-full border border-white/25 bg-[#10203e] py-2 text-xs font-bold text-slate-200"
              >
                Leave Party
              </button>
              {isHost && (
                <button
                  type="button"
                  disabled={partyMembers.length < 2}
                  onClick={onLaunchCoop}
                  className="cs-candy-btn flex-[1.4] rounded-full py-2 text-xs font-black text-white disabled:opacity-45"
                >
                  Start Co-op Mission
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Top Center Title, Objective, Troll HP (Co-op), & 10s Re-Board Warning */}
      {isPrivateMissionActive &&
        phase !== 'MISSION_COMPLETED' &&
        phase !== 'MISSION_FAILED' && (
          <div className="pointer-events-none fixed left-1/2 top-2.5 z-40 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:top-3.5">
            <div className="rounded-2xl border-2 border-pink-300/80 bg-[#071226]/95 px-4 py-1 text-center shadow-2xl">
              <p className="text-[10px] font-black uppercase tracking-widest text-pink-300">
                THE STOLEN SLEIGH {mode === 'coop' ? '· 2P CO-OP' : '· SOLO'}
              </p>
              <p className="text-xs font-black text-white sm:text-sm">
                {objectiveText || 'FOLLOW OBJECTIVE'}
              </p>
            </div>

            {/* Co-op Monster Health Line + Rear Seat Role Indicator */}
            {mode === 'coop' &&
              (phase === 'ESCAPING_TO_WORKSHOP' ||
                phase === 'MONSTER_CHASE_ACTIVE' ||
                phase === 'WAITING_REBOARD') && (
                <div className="flex items-center gap-2 rounded-full border border-red-300/50 bg-[#071226]/90 px-3 py-1 shadow-lg">
                  <span className="text-[10px] font-black uppercase text-rose-300">
                    Troll HP
                  </span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: SLEIGH_MONSTER_MAX_HP }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2.5 w-4 rounded-sm ${
                          i < monsterHp ? 'bg-red-500 shadow-[0_0_6px_#ef4444]' : 'bg-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[10px] font-extrabold text-white">
                    {monsterHp}/{SLEIGH_MONSTER_MAX_HP}
                  </span>
                  {isSleighPassenger && (
                    <span className="ml-1 rounded-full bg-sky-500/25 px-2 py-px text-[10px] font-black text-sky-200">
                      ❄️ {defenderAmmo}/{SLEIGH_DEFENDER_SNOWBALLS}
                    </span>
                  )}
                </div>
              )}

            {/* Urgent 10-Second Re-Board Timer */}
            {phase === 'WAITING_REBOARD' && reboardSecondsLeft > 0 && (
              <div className="animate-pulse rounded-2xl border-2 border-red-300 bg-red-700/95 px-5 py-1.5 text-center shadow-2xl">
                <p className="text-xs font-black uppercase tracking-wider text-white sm:text-sm">
                  GET INTO THE SLEIGH WITHIN{' '}
                  <span className="font-mono text-lg text-amber-300">{reboardSecondsLeft}s</span>!
                </p>
              </div>
            )}
          </div>
        )}

      {/* Top Right Coins & Quit */}
      {isPrivateMissionActive && (
        <div className="pointer-events-auto fixed right-2.5 top-2.5 z-40 flex items-center gap-2 sm:right-4 sm:top-3.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-300/75 bg-[#071226]/95 px-3 py-1.5 text-xs font-extrabold text-amber-200 shadow-xl">
            <AnimatedCoinCounter value={coinsBalance} showLabel />
          </div>
          {phase !== 'MISSION_COMPLETED' && phase !== 'MISSION_FAILED' && (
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

      {/* Center Action Alert / Target Lock / Disconnect Notice */}
      {(alertBanner || partnerDisconnectedNotice || (isSleighPassenger && monsterLocked)) &&
        isPrivateMissionActive &&
        phase !== 'MISSION_COMPLETED' &&
        phase !== 'MISSION_FAILED' && (
          <div className="pointer-events-none fixed left-1/2 top-28 z-40 flex -translate-x-1/2 flex-col items-center gap-1.5 sm:top-32">
            {alertBanner && (
              <div className="rounded-2xl border-2 border-amber-300 bg-gradient-to-r from-pink-700/95 via-rose-600/95 to-amber-600/95 px-5 py-2 text-center text-xs font-black uppercase tracking-wider text-white shadow-2xl sm:text-sm">
                {alertBanner}
              </div>
            )}
            {isSleighPassenger && monsterLocked && (
              <div className="rounded-full border border-emerald-300/80 bg-black/80 px-3.5 py-0.5 text-xs font-black text-emerald-300 shadow-lg">
                🎯 MONSTER LOCKED — THROW NOW!
              </div>
            )}
            {partnerDisconnectedNotice && (
              <div className="rounded-xl border border-amber-300/70 bg-black/80 px-3.5 py-1 text-[11px] font-bold text-amber-200">
                {partnerDisconnectedNotice}
              </div>
            )}
          </div>
        )}

      {/* Center Reticle for Rear Defender */}
      {isSleighPassenger && defenderAmmo > 0 && phase === 'ESCAPING_TO_WORKSHOP' && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div
            className={`h-4 w-4 rounded-full border-2 ${
              monsterLocked
                ? 'scale-125 border-emerald-400 bg-emerald-400/35 shadow-[0_0_12px_#34d399]'
                : 'border-rose-400/90 bg-rose-400/20'
            }`}
          />
        </div>
      )}

      {/* Dual Sleigh Boarding Choices (Solo: Drive; Co-op: Drive Front [E] AND/OR Sit Back [R]) */}
      {nearCaveOrParkedSleigh && !isDrivingSleigh && !isSleighPassenger && (
        <div
          className={`pointer-events-auto fixed left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 ${
            showMobileControls ? 'bottom-24' : 'bottom-16'
          }`}
        >
          {!driverTaken && (
            <button
              type="button"
              onClick={() => onBoardSeat('driver')}
              className="flex items-center gap-2 rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-600 to-green-600 px-4 py-2.5 text-xs font-black text-white shadow-2xl active:scale-95 sm:text-sm"
            >
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-black/35 px-1.5 text-xs font-black">
                E
              </span>
              <span>Drive Sleigh</span>
            </button>
          )}
          {mode === 'coop' && !passengerTaken && (
            <button
              type="button"
              onClick={() => onBoardSeat('passenger')}
              className="flex items-center gap-2 rounded-2xl border-2 border-sky-300 bg-gradient-to-r from-sky-600 to-blue-600 px-4 py-2.5 text-xs font-black text-white shadow-2xl active:scale-95 sm:text-sm"
            >
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-black/35 px-1.5 text-xs font-black">
                {driverTaken ? 'E' : 'R'}
              </span>
              <span>Sit Back &amp; Defend (4 Snowballs)</span>
            </button>
          )}
        </div>
      )}

      {/* Exit Sleigh / Desktop Defender Throw Bar */}
      {(isDrivingSleigh || isSleighPassenger) && (
        <div
          className={`pointer-events-auto fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 ${
            showMobileControls ? 'bottom-4' : 'bottom-14'
          }`}
        >
          {isSleighPassenger && defenderAmmo > 0 && !showMobileControls && (
            <button
              type="button"
              onClick={onDefenderThrow}
              className="rounded-2xl border-2 border-rose-300 bg-rose-600/95 px-4 py-2 text-xs font-black text-white shadow-2xl hover:bg-rose-500 active:scale-95"
            >
              ❄️ Throw Snowball (Click / F) [{defenderAmmo}]
            </button>
          )}
          <button
            type="button"
            onClick={onDismountSleigh}
            className="rounded-2xl border border-red-300/80 bg-red-700/90 px-4 py-2 text-xs font-black text-white shadow-xl active:scale-95"
          >
            Exit Sleigh [E]
          </button>
        </div>
      )}

      {/* Right-Side Rear Defender Aim & Release Throw Joystick (Mobile Touch) */}
      {isSleighPassenger &&
        defenderAmmo > 0 &&
        phase === 'ESCAPING_TO_WORKSHOP' &&
        showMobileControls && (
          <div
            className="pointer-events-auto fixed bottom-24 right-5 z-40 flex flex-col items-center gap-1 select-none"
            onTouchStart={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            onTouchEnd={(e) => e.stopPropagation()}
          >
            <div
              ref={padRef}
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                pointerIdRef.current = e.pointerId;
                setDraggingAim(true);
                updateAimFromClient(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                e.stopPropagation();
                if (pointerIdRef.current !== e.pointerId) return;
                updateAimFromClient(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                if (pointerIdRef.current !== e.pointerId) return;
                pointerIdRef.current = null;
                setDraggingAim(false);
                setKnobPos({ x: 0, y: 0 });
                onDefenderThrow();
              }}
              onPointerCancel={() => {
                pointerIdRef.current = null;
                setDraggingAim(false);
                setKnobPos({ x: 0, y: 0 });
              }}
              className={`relative flex h-[98px] w-[98px] touch-none items-center justify-center rounded-full border-2 ${
                draggingAim
                  ? 'border-rose-300 bg-rose-950/65 shadow-[0_0_24px_rgba(244,63,94,0.65)]'
                  : 'border-sky-300/80 bg-[#08152d]/75 shadow-2xl'
              }`}
            >
              <div
                className="pointer-events-none flex h-11 w-11 items-center justify-center rounded-full border border-white/75 bg-gradient-to-br from-sky-300 via-white to-sky-400 text-lg shadow-lg"
                style={{ transform: `translate(${knobPos.x}px, ${knobPos.y}px)` }}
              >
                🎯
              </div>
              <span className="pointer-events-none absolute -bottom-4 rounded-full bg-black/75 px-2 py-px text-[9px] font-black uppercase tracking-wider text-amber-200">
                {draggingAim ? 'Release Throw' : `Aim (${defenderAmmo})`}
              </span>
            </div>
          </div>
        )}

      {/* GTA Bold On-Screen Mission Completed Overlay (Auto-returns cleanly) */}
      {phase === 'MISSION_COMPLETED' && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center p-4 text-center">
          <h2 className="select-none font-black text-4xl uppercase tracking-tight text-amber-300 drop-shadow-[0_6px_24px_rgba(0,0,0,0.98)] sm:text-6xl">
            MISSION SUCCESS!
          </h2>
          <p className="mt-2 select-none font-black text-xl uppercase tracking-wider text-amber-200 drop-shadow-[0_4px_16px_rgba(0,0,0,0.98)] sm:text-3xl">
            {mode === 'solo'
              ? `+${lastAwardedCoins || SLEIGH_SOLO_REWARD_COINS} CHRISTCOINS EARNED`
              : "SANTA'S SLEIGH RESCUED! (CO-OP PREVIEW)"}
          </p>
        </div>
      )}

      {/* GTA Bold On-Screen Mission Failed Overlay (Auto-returns cleanly) */}
      {phase === 'MISSION_FAILED' && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center p-4 text-center">
          <h2 className="select-none font-black text-4xl uppercase tracking-tight text-amber-300 drop-shadow-[0_6px_24px_rgba(220,38,38,0.98)] sm:text-6xl">
            MISSION FAILED!
          </h2>
          <p className="mt-2 select-none font-black text-lg uppercase tracking-wider text-rose-300 drop-shadow-[0_4px_16px_rgba(0,0,0,0.98)] sm:text-2xl">
            FAILED TO RE-BOARD THE SLEIGH IN TIME!
          </p>
        </div>
      )}
    </div>
  );
}
