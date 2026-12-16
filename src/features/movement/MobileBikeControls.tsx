import type { BikeSteerInput } from '../../game/physics/movement';

interface MobileBikeControlsProps {
  bikeSteerRef: React.MutableRefObject<BikeSteerInput>;
}

/**
 * Dedicated mobile touch controls when riding a bike/vehicle:
 * Left / Right steering on bottom-left and Forward / Backward throttle on bottom-right.
 */
export function MobileBikeControls({ bikeSteerRef }: MobileBikeControlsProps) {
  const bindHold = (key: keyof BikeSteerInput) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      bikeSteerRef.current[key] = true;
    },
    onPointerUp: () => {
      bikeSteerRef.current[key] = false;
    },
    onPointerLeave: () => {
      bikeSteerRef.current[key] = false;
    },
    onPointerCancel: () => {
      bikeSteerRef.current[key] = false;
    },
  });

  return (
    <>
      {/* Steering: Left & Right (Bottom-Left) */}
      <div className="pointer-events-auto fixed bottom-5 left-4 z-30 flex items-center gap-2.5">
        <button
          type="button"
          aria-label="Steer Left"
          {...bindHold('left')}
          className="flex h-14 w-14 touch-none items-center justify-center rounded-2xl border-2 border-white/30 bg-[#081227]/90 text-lg font-bold text-white shadow-lg md:backdrop-blur-md active:scale-95 active:border-amber-300"
        >
          ◀
        </button>
        <button
          type="button"
          aria-label="Steer Right"
          {...bindHold('right')}
          className="flex h-14 w-14 touch-none items-center justify-center rounded-2xl border-2 border-white/30 bg-[#081227]/90 text-lg font-bold text-white shadow-lg md:backdrop-blur-md active:scale-95 active:border-amber-300"
        >
          ▶
        </button>
      </div>

      {/* Throttle: Backward & Forward (Bottom-Right) */}
      <div className="pointer-events-auto fixed bottom-5 right-4 z-30 flex items-center gap-2.5">
        <button
          type="button"
          aria-label="Backward"
          {...bindHold('backward')}
          className="flex h-14 w-14 touch-none items-center justify-center rounded-2xl border-2 border-white/30 bg-[#081227]/90 text-[11px] font-bold text-slate-100 shadow-lg md:backdrop-blur-md active:scale-95 active:border-amber-300"
        >
          ▼ BACK
        </button>
        <button
          type="button"
          aria-label="Forward"
          {...bindHold('forward')}
          className="flex h-14 w-14 touch-none items-center justify-center rounded-2xl border-2 border-emerald-300/70 bg-emerald-600/95 text-[11px] font-bold text-white shadow-lg md:backdrop-blur-md active:scale-95"
        >
          ▲ GO
        </button>
      </div>
    </>
  );
}
