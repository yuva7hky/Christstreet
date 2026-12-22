import type { BikeSteerInput } from '../../game/physics/movement';

interface MobileBikeControlsProps {
  bikeSteerRef: React.MutableRefObject<BikeSteerInput>;
}

/**
 * Ergonomic mobile touch controls when riding a bike/vehicle:
 * Elevated above the bottom screen bezel (`bottom-10`) and enlarged for comfortable thumb control.
 */
export function MobileBikeControls({ bikeSteerRef }: MobileBikeControlsProps) {
  const bindHold = (key: keyof BikeSteerInput) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unsupported
      }
      bikeSteerRef.current[key] = true;
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.stopPropagation();
      bikeSteerRef.current[key] = false;
    },
    onPointerLeave: () => {
      bikeSteerRef.current[key] = false;
    },
    onPointerCancel: () => {
      bikeSteerRef.current[key] = false;
    },
    onTouchStart: (e: React.TouchEvent) => e.stopPropagation(),
    onTouchMove: (e: React.TouchEvent) => e.stopPropagation(),
    onTouchEnd: (e: React.TouchEvent) => e.stopPropagation(),
  });

  return (
    <>
      {/* Steering: Left & Right (Elevated Bottom-Left) */}
      <div className="pointer-events-auto fixed bottom-10 left-5 z-30 flex items-center gap-3">
        <button
          type="button"
          aria-label="Steer Left"
          {...bindHold('left')}
          className="flex h-16 w-16 touch-none items-center justify-center rounded-2xl border-2 border-white/35 bg-[#081227]/90 text-xl font-bold text-white shadow-xl active:scale-95 active:border-amber-300 md:backdrop-blur-md"
        >
          ◀
        </button>
        <button
          type="button"
          aria-label="Steer Right"
          {...bindHold('right')}
          className="flex h-16 w-16 touch-none items-center justify-center rounded-2xl border-2 border-white/35 bg-[#081227]/90 text-xl font-bold text-white shadow-xl active:scale-95 active:border-amber-300 md:backdrop-blur-md"
        >
          ▶
        </button>
      </div>

      {/* Throttle: Backward & Forward (Elevated Bottom-Right) */}
      <div className="pointer-events-auto fixed bottom-10 right-5 z-30 flex items-center gap-3">
        <button
          type="button"
          aria-label="Backward"
          {...bindHold('backward')}
          className="flex h-16 w-[74px] touch-none items-center justify-center rounded-2xl border-2 border-white/35 bg-[#081227]/90 text-xs font-extrabold text-slate-100 shadow-xl active:scale-95 active:border-amber-300 md:backdrop-blur-md"
        >
          ▼ BACK
        </button>
        <button
          type="button"
          aria-label="Forward"
          {...bindHold('forward')}
          className="flex h-16 w-[74px] touch-none items-center justify-center rounded-2xl border-2 border-emerald-300/80 bg-emerald-600/95 text-xs font-extrabold text-white shadow-xl active:scale-95 md:backdrop-blur-md"
        >
          ▲ GO
        </button>
      </div>
    </>
  );
}
