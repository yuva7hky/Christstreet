import { useRef, useState } from 'react';

export interface JoystickVector {
  x: number;
  y: number;
}

interface MobileJoystickProps {
  joystickRef: React.MutableRefObject<JoystickVector>;
  autoRun: boolean;
  onToggleAutoRun: () => void;
  onStopAutoRun: () => void;
  onJump: () => void;
  onWave: () => void;
  onDance: () => void;
}

const MAX_RADIUS = 40;

/**
 * Free Fire / BGMI inspired mobile layout:
 * - Bottom-left: Virtual Joystick + Auto-Run toggle button above-left of joystick
 * - Bottom-right: Jump, Dance & Wave action cluster
 */
export function MobileJoystick({
  joystickRef,
  autoRun,
  onToggleAutoRun,
  onStopAutoRun,
  onJump,
  onWave,
  onDance,
}: MobileJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const updateFromClient = (clientX: number, clientY: number) => {
    const base = baseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);

    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }

    setKnobOffset({ x: dx, y: dy });
    joystickRef.current.x = dx / MAX_RADIUS;
    joystickRef.current.y = -dy / MAX_RADIUS;
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    joystickRef.current.x = 0;
    joystickRef.current.y = 0;
  };

  return (
    <>
      {/* Left: Free-Fire Auto-Run Toggle Button (positioned above-left of Joystick) */}
      <button
        type="button"
        onClick={onToggleAutoRun}
        aria-pressed={autoRun}
        aria-label={autoRun ? 'Stop Auto-Run' : 'Auto-Run'}
        className={`pointer-events-auto fixed bottom-36 left-5 z-30 flex h-12 w-12 flex-col items-center justify-center rounded-full border-2 text-[10px] font-extrabold shadow-lg transition active:scale-95 ${
          autoRun
            ? 'border-amber-300 bg-amber-400 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.65)]'
            : 'border-white/35 bg-[#081227]/75 text-white'
        }`}
      >
        <span className="text-sm leading-none">🏃</span>
        <span className="leading-none">{autoRun ? 'ON' : 'RUN'}</span>
      </button>

      {/* Bottom-Left: Free-Fire Virtual Joystick */}
      <div
        ref={baseRef}
        role="application"
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          e.preventDefault();
          onStopAutoRun();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          pointerIdRef.current = e.pointerId;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          updateFromClient(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (pointerIdRef.current === e.pointerId) {
            resetStick();
          }
        }}
        onPointerCancel={resetStick}
        className="pointer-events-auto fixed bottom-4 left-5 z-30 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/30 bg-[#081227]/65 shadow-lg"
      >
        {/* Subtle 4-way Free-Fire direction chevrons */}
        <span className="pointer-events-none absolute top-1.5 text-[10px] font-bold text-white/45">
          ^
        </span>
        <span className="pointer-events-none absolute bottom-1.5 text-[10px] font-bold text-white/45">
          v
        </span>
        <span className="pointer-events-none absolute left-2 text-[10px] font-bold text-white/45">
          ‹
        </span>
        <span className="pointer-events-none absolute right-2 text-[10px] font-bold text-white/45">
          ›
        </span>

        <div
          className="h-11 w-11 rounded-full border border-amber-200/80 bg-gradient-to-br from-amber-300/90 to-red-500/90 shadow-md transition-transform duration-75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Bottom-Right: Free-Fire Arc Action Cluster (Jump, Dance, Wave) */}
      <button
        type="button"
        onClick={onWave}
        className="pointer-events-auto fixed bottom-[92px] right-4 z-30 flex h-11 items-center gap-1 rounded-full border border-white/30 bg-[#081227]/80 px-3 text-xs font-bold text-white shadow-lg active:scale-95"
      >
        👋 Wave
      </button>

      <button
        type="button"
        onClick={onDance}
        className="pointer-events-auto fixed bottom-[70px] right-[86px] z-30 flex h-12 w-12 flex-col items-center justify-center rounded-full border border-white/30 bg-[#081227]/80 text-[10px] font-bold text-white shadow-lg active:scale-95"
      >
        <span className="text-sm leading-none">💃</span>
        <span className="leading-none">Dance</span>
      </button>

      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onJump();
        }}
        className="pointer-events-auto fixed bottom-5 right-5 z-30 flex h-16 w-16 items-center justify-center rounded-full border-2 border-amber-300/75 bg-red-600/95 text-xs font-extrabold text-white shadow-xl active:scale-95"
      >
        JUMP
      </button>
    </>
  );
}
