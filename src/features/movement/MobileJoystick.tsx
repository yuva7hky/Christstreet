import { useRef, useState } from 'react';

export interface JoystickVector {
  x: number;
  y: number;
}

interface MobileJoystickProps {
  joystickRef: React.MutableRefObject<JoystickVector>;
  onJump: () => void;
  onSprintChange: (sprinting: boolean) => void;
  onWave: () => void;
  onDance: () => void;
}

const MAX_RADIUS = 42;

/**
 * Clean mobile on-screen layout:
 * - Bottom-left: Virtual Joystick (with Wave button cleanly above it)
 * - Bottom-right: Run button + Jump button (with Dance button cleanly above Run)
 */
export function MobileJoystick({
  joystickRef,
  onJump,
  onSprintChange,
  onWave,
  onDance,
}: MobileJoystickProps) {
  const baseRef = useRef<HTMLDivElement>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sprinting, setSprinting] = useState(false);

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
      {/* Wave Button directly above Left Joystick */}
      <button
        type="button"
        onClick={onWave}
        className="pointer-events-auto fixed bottom-36 left-7 z-30 flex items-center gap-1 rounded-full border border-white/25 bg-[#081227]/90 px-3.5 py-2 text-xs font-bold text-white shadow-lg md:backdrop-blur-md active:scale-95"
      >
        👋 Wave
      </button>

      {/* Virtual Joystick (Bottom-Left) */}
      <div
        ref={baseRef}
        role="application"
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          e.preventDefault();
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
        className="pointer-events-auto fixed bottom-5 left-5 z-30 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-white/30 bg-[#081227]/85 shadow-lg md:backdrop-blur-md"
      >
        <div
          className="h-12 w-12 rounded-full border border-amber-200/80 bg-gradient-to-br from-amber-300/90 to-red-500/90 shadow-md transition-transform duration-75"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Dance Button directly above Right Run Button */}
      <button
        type="button"
        onClick={onDance}
        className="pointer-events-auto fixed bottom-24 right-5 z-30 flex items-center gap-1 rounded-full border border-white/25 bg-[#081227]/90 px-3.5 py-2 text-xs font-bold text-white shadow-lg md:backdrop-blur-md active:scale-95"
      >
        💃 Dance
      </button>

      {/* Touch Action Buttons: Jump & Run (Bottom-Right) */}
      <div className="pointer-events-auto fixed bottom-5 right-5 z-30 flex items-center gap-2.5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            onJump();
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-300/60 bg-red-600/95 text-[11px] font-bold text-white shadow-lg md:backdrop-blur-md active:scale-95"
        >
          JUMP
        </button>

        <button
          type="button"
          onPointerDown={() => {
            setSprinting(true);
            onSprintChange(true);
          }}
          onPointerUp={() => {
            setSprinting(false);
            onSprintChange(false);
          }}
          onPointerCancel={() => {
            setSprinting(false);
            onSprintChange(false);
          }}
          className={`flex h-16 w-16 items-center justify-center rounded-full border-2 text-xs font-bold shadow-lg transition md:backdrop-blur-md ${
            sprinting
              ? 'border-amber-300 bg-amber-400 text-slate-900 scale-95'
              : 'border-white/30 bg-[#081227]/90 text-white'
          }`}
        >
          RUN
        </button>
      </div>
    </>
  );
}
