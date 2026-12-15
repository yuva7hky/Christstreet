import { useCallback, useState } from 'react';
import { detectDefaultQuality } from '../config/gameConfig';
import type { GraphicsQuality } from '../types/game';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

export function useGameSettings() {
  const [quality, setQuality] = useState<GraphicsQuality>(() => detectDefaultQuality());
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [showMobileControls, setShowMobileControls] = useState<boolean>(() =>
    detectTouchDevice()
  );

  const toggleSnow = useCallback(() => {
    setSnowEnabled((prev) => !prev);
  }, []);

  const toggleMobileControls = useCallback(() => {
    setShowMobileControls((prev) => !prev);
  }, []);

  return {
    quality,
    setQuality,
    snowEnabled,
    toggleSnow,
    showMobileControls,
    toggleMobileControls,
  };
}
