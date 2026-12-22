import { useEffect, useRef, useState } from 'react';

interface AnimatedCoinCounterProps {
  value: number;
  className?: string;
  showLabel?: boolean;
}

/**
 * GTA-style ticking ChristCoins display: animates smoothly digit-by-digit
 * (e.g. 150 -> 151 -> 152 ... -> 160) with a subtle gold pulse and floating delta.
 */
export function AnimatedCoinCounter({
  value,
  className = '',
  showLabel = false,
}: AnimatedCoinCounterProps) {
  const [displayed, setDisplayed] = useState<number>(value);
  const [deltaFlash, setDeltaFlash] = useState<number | null>(null);
  const displayedRef = useRef<number>(value);
  const timerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const start = displayedRef.current;
    const diff = value - start;
    if (diff === 0) return;

    setDeltaFlash(diff);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setDeltaFlash(null);
      flashTimerRef.current = null;
    }, 1700);

    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // For +/-10 coins, tick +1 every 65ms (exact 150, 151, 152... 160).
    // For larger rewards like +150, finish smoothly within ~1.4s cleanly.
    const totalAbs = Math.abs(diff);
    const stepSize = totalAbs <= 20 ? 1 : Math.max(1, Math.ceil(totalAbs / 24));
    const stepMs = totalAbs <= 20 ? 68 : 55;
    const sign = Math.sign(diff);

    timerRef.current = window.setInterval(() => {
      const curr = displayedRef.current;
      const remaining = value - curr;
      if (remaining === 0 || Math.sign(remaining) !== sign) {
        displayedRef.current = value;
        setDisplayed(value);
        if (timerRef.current !== null) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        return;
      }

      const jump = Math.min(Math.abs(remaining), stepSize) * sign;
      const next = curr + jump;
      displayedRef.current = next;
      setDisplayed(next);
    }, stepMs);

    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [value]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  return (
    <div className={`relative inline-flex items-center gap-1.5 ${className}`}>
      <span
        aria-hidden="true"
        className={`inline-flex h-4 w-4 items-center justify-center rounded-full border border-amber-200 bg-gradient-to-br from-amber-300 via-yellow-400 to-amber-600 text-[10px] font-black text-amber-950 shadow-sm transition-transform duration-200 ${
          deltaFlash ? 'scale-125' : 'scale-100'
        }`}
      >
        C
      </span>
      <span className="font-mono font-black tabular-nums">{displayed}</span>
      {showLabel && (
        <span className="hidden text-[10px] font-semibold text-amber-300/80 sm:inline">
          ChristCoins
        </span>
      )}
      {deltaFlash !== null && (
        <span
          className={`pointer-events-none absolute -bottom-5 right-0 rounded-full px-1.5 py-px font-mono text-[11px] font-black shadow-md animate-bounce ${
            deltaFlash > 0
              ? 'bg-emerald-600/95 text-emerald-100'
              : 'bg-rose-600/95 text-rose-100'
          }`}
        >
          {deltaFlash > 0 ? `+${deltaFlash}` : deltaFlash}
        </span>
      )}
    </div>
  );
}
