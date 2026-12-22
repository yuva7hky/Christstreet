import { useRef, useState } from 'react';
import type { SnowballAimState } from '../../features/games/useSnowballFight';
import { SNOWBALL_COST_COINS } from '../../features/games/snowballTypes';

interface SnowballHUDProps {
  snowballAmmo: number;
  snowballEquipped: boolean;
  nearToymakerStall: boolean;
  buyingBusy: boolean;
  snowBanner: string | null;
  lockedTargetName: string | null;
  frozenDamageActive: boolean;
  coinsBalance: number;
  showMobileControls: boolean;
  isInHeistMission: boolean;
  aimRef: React.MutableRefObject<SnowballAimState>;
  onBuySnowball: (count: number) => void;
  onToggleEquip: () => void;
  onCancelAim: () => void;
  onThrow: () => void;
}

const AIM_PAD_RADIUS = 44;

/**
 * Game 02: Snowball Fight HUD —
 * - Toymaker Stall purchase prompt (-6 ChristCoins)
 * - Bottom-left Snowball equip slot badge (like Free Fire grenade slot)
 * - Right-side drag-to-aim & release-to-throw joystick + Cancel X
 * - Target lock pill & subtle center crosshair
 */
export function SnowballHUD({
  snowballAmmo,
  snowballEquipped,
  nearToymakerStall,
  buyingBusy,
  snowBanner,
  lockedTargetName,
  frozenDamageActive,
  coinsBalance,
  showMobileControls,
  isInHeistMission,
  aimRef,
  onBuySnowball,
  onToggleEquip,
  onCancelAim,
  onThrow,
}: SnowballHUDProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerRef = useRef<number | null>(null);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggingAim, setDraggingAim] = useState(false);

  if (isInHeistMission) return null;

  const updateAimFromClient = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > AIM_PAD_RADIUS) {
      dx = (dx / dist) * AIM_PAD_RADIUS;
      dy = (dy / dist) * AIM_PAD_RADIUS;
    }
    setKnobPos({ x: dx, y: dy });

    const normX = dx / AIM_PAD_RADIUS; // -1 left .. +1 right
    const normY = -dy / AIM_PAD_RADIUS; // +1 up (farther arc) .. -1 down (closer arc)
    aimRef.current.yawOffset = -normX * 1.15;
    aimRef.current.pitch = Math.max(0.16, Math.min(0.92, 0.42 + normY * 0.38));
  };

  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerRef.current = e.pointerId;
    setDraggingAim(true);
    updateAimFromClient(e.clientX, e.clientY);
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerRef.current !== e.pointerId) return;
    updateAimFromClient(e.clientX, e.clientY);
  };

  const handleAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerRef.current !== e.pointerId) return;
    activePointerRef.current = null;
    setDraggingAim(false);
    setKnobPos({ x: 0, y: 0 });
    onThrow();
  };

  const handleAimCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    activePointerRef.current = null;
    setDraggingAim(false);
    setKnobPos({ x: 0, y: 0 });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30">
      {/* Frozen Ice Screen Vignette Damage Flash when hit by another player's snowball */}
      {frozenDamageActive && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 transition-opacity duration-500"
          style={{
            boxShadow:
              'inset 0 0 85px 28px rgba(125, 211, 252, 0.72), inset 0 0 28px 10px rgba(248, 250, 252, 0.85)',
            background:
              'radial-gradient(circle at center, rgba(186,230,253,0) 48%, rgba(56,189,248,0.28) 84%, rgba(224,242,254,0.52) 100%)',
          }}
        >
          <div className="flex h-full w-full items-start justify-between p-4 text-3xl opacity-80 sm:text-4xl">
            <span className="animate-pulse">❄️</span>
            <span className="animate-pulse">❄️</span>
          </div>
        </div>
      )}

      {/* Subtle Center Aim Reticle + Target Lock Pill */}
      {snowballEquipped && (
        <div className="pointer-events-none fixed inset-0 flex flex-col items-center justify-center">
          <div
            className={`h-4 w-4 rounded-full border-2 transition-transform ${
              lockedTargetName
                ? 'scale-125 border-emerald-400 bg-emerald-400/35 shadow-[0_0_12px_#34d399]'
                : 'border-rose-400/90 bg-rose-400/20'
            }`}
          />
          {lockedTargetName && (
            <span className="mt-3 rounded-full border border-emerald-300/80 bg-black/75 px-3 py-0.5 text-[11px] font-black text-emerald-300 shadow-lg">
              🎯 LOCKED: {lockedTargetName} (+10 C)
            </span>
          )}
        </div>
      )}

      {/* Hit / Purchase Banner */}
      {snowBanner && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-40 -translate-x-1/2 sm:top-20">
          <div className="rounded-2xl border-2 border-sky-300/85 bg-[#07142b]/95 px-4 py-1.5 text-center text-xs font-black text-white shadow-2xl sm:text-sm">
            {snowBanner}
          </div>
        </div>
      )}

      {/* Toymaker Stall Purchase Card */}
      {nearToymakerStall && (
        <div
          className={`pointer-events-auto fixed left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-2xl border-2 border-sky-300/80 bg-[#07142b]/95 px-3.5 py-2 shadow-2xl ${
            showMobileControls ? 'bottom-28' : 'bottom-20'
          }`}
        >
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-sky-400/25 px-1.5 text-xs font-black text-sky-200">
            E
          </span>
          <div className="text-left leading-tight">
            <p className="text-xs font-black text-white">Toymaker Snowball Shop</p>
            <p className="text-[10px] font-semibold text-sky-200">
              {SNOWBALL_COST_COINS} Coins / Snowball · +10 Coins on player hit
            </p>
          </div>
          <button
            type="button"
            disabled={buyingBusy}
            onClick={() => onBuySnowball(1)}
            className="rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-3 py-1.5 text-xs font-black text-white shadow hover:brightness-110 active:scale-95 disabled:opacity-50"
          >
            Buy 1 ({SNOWBALL_COST_COINS} C)
          </button>
          <button
            type="button"
            disabled={buyingBusy || coinsBalance < SNOWBALL_COST_COINS * 3}
            onClick={() => onBuySnowball(3)}
            className="hidden rounded-xl border border-amber-300/60 bg-amber-500/25 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-200 hover:bg-amber-500/40 active:scale-95 disabled:opacity-40 sm:inline-flex"
          >
            +3 ({SNOWBALL_COST_COINS * 3} C)
          </button>
        </div>
      )}

      {/* Left-side Snowball Slot Button (Free Fire Grenade Slot style) */}
      {(snowballAmmo > 0 || nearToymakerStall) && (
        <div
          className={`pointer-events-auto fixed z-30 flex items-center gap-2 ${
            showMobileControls ? 'bottom-[152px] left-3' : 'bottom-4 left-4'
          }`}
        >
          <button
            type="button"
            onClick={onToggleEquip}
            title="Equip / Put Away Snowball (Q)"
            className={`relative flex h-12 w-12 items-center justify-center rounded-full border-2 text-lg shadow-xl transition active:scale-95 ${
              snowballEquipped
                ? 'border-rose-300 bg-rose-600/90 text-white shadow-[0_0_16px_rgba(244,63,94,0.75)]'
                : 'border-sky-300/80 bg-[#08152d]/90 text-white hover:border-amber-300'
            }`}
          >
            <span>❄️</span>
            <span className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-white/40 bg-amber-400 px-1 text-[10px] font-black text-slate-950">
              {snowballAmmo}
            </span>
          </button>

          {!showMobileControls && snowballEquipped && (
            <div className="flex items-center gap-1.5 rounded-2xl border border-rose-300/60 bg-[#07142b]/95 px-3 py-1.5 text-[11px] font-bold text-slate-100 shadow-xl">
              <span>Drag Aim · Click / F Throw</span>
              <button
                type="button"
                onClick={onThrow}
                className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-black text-white hover:bg-rose-500"
              >
                Throw
              </button>
              <button
                type="button"
                onClick={onCancelAim}
                className="rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/25"
              >
                ✕
              </button>
            </div>
          )}
        </div>
      )}

      {/* Right-Side Free-Fire Throw / Aim Joystick + Cancel X (when holding Snowball on Touch/Mobile) */}
      {snowballEquipped && showMobileControls && (
        <div
          className="pointer-events-auto fixed bottom-[132px] right-4 z-30 flex items-center gap-2.5 select-none"
          onTouchStart={(e) => e.stopPropagation()}
          onTouchMove={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onCancelAim}
            aria-label="Cancel snowball aim"
            className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/45 bg-black/70 text-sm font-black text-white shadow-xl active:scale-95"
          >
            ✕
          </button>

          <div
            ref={padRef}
            onPointerDown={handleAimDown}
            onPointerMove={handleAimMove}
            onPointerUp={handleAimUp}
            onPointerCancel={handleAimCancel}
            className={`relative flex h-[96px] w-[96px] touch-none items-center justify-center rounded-full border-2 transition ${
              draggingAim
                ? 'border-rose-300 bg-rose-950/65 shadow-[0_0_24px_rgba(244,63,94,0.65)]'
                : 'border-sky-300/80 bg-[#08152d]/75 shadow-2xl'
            }`}
          >
            <div
              className="pointer-events-none flex h-11 w-11 items-center justify-center rounded-full border border-white/75 bg-gradient-to-br from-sky-300 via-white to-sky-400 text-lg shadow-lg"
              style={{
                transform: `translate(${knobPos.x}px, ${knobPos.y}px)`,
              }}
            >
              🎯
            </div>
            <span className="pointer-events-none absolute -bottom-4 rounded-full bg-black/75 px-2 py-px text-[9px] font-black uppercase tracking-wider text-amber-200">
              {draggingAim ? 'Release Throw' : 'Drag Aim'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
