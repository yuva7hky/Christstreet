import { useRef, useState, type MutableRefObject, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import type { PlayerRuntimeState } from '../../types/game';

interface ProximityZoneProps {
  centerX: number;
  centerZ: number;
  radius: number;
  playerStateRef: MutableRefObject<PlayerRuntimeState>;
  children: ReactNode;
}

/**
 * Mounts heavy landmark GLBs only when the player is within `radius` (with hysteresis),
 * preventing frame-1 mobile freezes from decoding distant landmarks.
 */
export function ProximityZone({
  centerX,
  centerZ,
  radius,
  playerStateRef,
  children,
}: ProximityZoneProps) {
  const [visible, setVisible] = useState(() => {
    const p = playerStateRef.current;
    const dx = p.x - centerX;
    const dz = p.z - centerZ;
    return dx * dx + dz * dz <= radius * radius;
  });

  const lastCheckTime = useRef(-10);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (t - lastCheckTime.current < 0.6) return;
    lastCheckTime.current = t;

    const p = playerStateRef.current;
    const dx = p.x - centerX;
    const dz = p.z - centerZ;
    const distSq = dx * dx + dz * dz;
    const enterR = radius;
    const exitR = radius + 12;

    if (!visible && distSq <= enterR * enterR) {
      setVisible(true);
    } else if (visible && distSq > exitR * exitR) {
      setVisible(false);
    }
  });

  if (!visible) return null;
  return <>{children}</>;
}
