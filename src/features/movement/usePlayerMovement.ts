import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildWorldColliders } from '../../game/physics/collision';
import {
  DEFAULT_ISOMETRIC_BASIS,
  stepPlayerMovement,
  type BikeSteerInput,
} from '../../game/physics/movement';
import type {
  CameraBasis,
  PlayerRuntimeState,
  SampleResidentHouse,
} from '../../types/game';
import { bindDesktopControls, createDesktopInputState } from './DesktopControls';
import type { JoystickVector } from './MobileJoystick';

interface UsePlayerMovementOptions {
  initialSpawn: { x: number; z: number };
  houses: SampleResidentHouse[];
  ridingSpeedRef?: React.MutableRefObject<number | null>;
  speedMultiplierRef?: React.MutableRefObject<number>;
}

/**
 * Decouples desktop/mobile input handling from Three.js rendering.
 * High-frequency position/velocity state lives in `playerStateRef`.
 */
export function usePlayerMovement({
  initialSpawn,
  houses,
  ridingSpeedRef,
  speedMultiplierRef,
}: UsePlayerMovementOptions) {
  const playerStateRef = useRef<PlayerRuntimeState>({
    x: initialSpawn.x,
    y: 0,
    z: initialSpawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    rotY: 0,
    grounded: true,
    anim: 'idle',
    emoteTimer: 0,
    emoteKind: null,
  });

  const cameraBasisRef = useRef<CameraBasis>({ ...DEFAULT_ISOMETRIC_BASIS });
  const desktopInputRef = useRef(createDesktopInputState());
  const joystickRef = useRef<JoystickVector>({ x: 0, y: 0 });
  const bikeSteerRef = useRef<BikeSteerInput>({
    forward: false,
    backward: false,
    left: false,
    right: false,
  });
  const [autoRun, setAutoRun] = useState(false);
  const autoRunRef = useRef(false);
  const touchJumpQueuedRef = useRef(false);

  const colliders = useMemo(() => buildWorldColliders(houses), [houses]);

  useEffect(() => {
    return bindDesktopControls(desktopInputRef.current);
  }, []);

  const triggerJump = useCallback(() => {
    touchJumpQueuedRef.current = true;
  }, []);

  const toggleAutoRun = useCallback(() => {
    const next = !autoRunRef.current;
    autoRunRef.current = next;
    setAutoRun(next);
  }, []);

  const stopAutoRun = useCallback(() => {
    if (autoRunRef.current) {
      autoRunRef.current = false;
      setAutoRun(false);
    }
  }, []);

  const triggerEmote = useCallback((emote: 'wave' | 'dance' | 'sit') => {
    const s = playerStateRef.current;
    s.emoteKind = emote;
    s.emoteTimer = emote === 'sit' ? 8 : 3.2;
  }, []);

  const teleportToSpawn = useCallback((x: number, z: number) => {
    const s = playerStateRef.current;
    s.x = x;
    s.y = 0;
    s.z = z;
    s.vx = 0;
    s.vy = 0;
    s.vz = 0;
    s.grounded = true;
    s.emoteKind = null;
    s.emoteTimer = 0;
  }, []);

  const stepFrame = useCallback(
    (dt: number) => {
      const k = desktopInputRef.current;
      const j = joystickRef.current;

      const kbX = (k.right ? 1 : 0) - (k.left ? 1 : 0);
      const kbY = (k.up ? 1 : 0) - (k.down ? 1 : 0);
      const isRiding = (ridingSpeedRef?.current ?? null) !== null;

      // Cancel Free-Fire Auto-Run immediately if player uses joystick, keyboard, or mounts a bike
      if (
        autoRunRef.current &&
        (isRiding || Math.abs(j.x) > 0.08 || Math.abs(j.y) > 0.08 || kbX !== 0 || kbY !== 0)
      ) {
        autoRunRef.current = false;
        setAutoRun(false);
      }

      const rawMoveX = Math.abs(j.x) > 0.05 ? j.x : kbX;
      const rawMoveY = Math.abs(j.y) > 0.05 ? j.y : kbY;
      const moveX = autoRunRef.current ? 0 : rawMoveX;
      const moveY = autoRunRef.current ? 1 : rawMoveY;
      const jumpPressed = k.jump || touchJumpQueuedRef.current;
      touchJumpQueuedRef.current = false;

      stepPlayerMovement(
        playerStateRef.current,
        {
          moveX,
          moveY,
          sprint: k.sprint || autoRunRef.current,
          jumpPressed,
          cameraBasis: cameraBasisRef.current,
          ridingSpeed: ridingSpeedRef?.current ?? null,
          bikeSteer: bikeSteerRef.current,
          speedMultiplier: speedMultiplierRef?.current ?? 1,
        },
        colliders,
        dt
      );
    },
    [colliders, ridingSpeedRef, speedMultiplierRef]
  );

  return {
    playerStateRef,
    cameraBasisRef,
    joystickRef,
    bikeSteerRef,
    autoRun,
    stepFrame,
    triggerJump,
    toggleAutoRun,
    stopAutoRun,
    triggerEmote,
    teleportToSpawn,
  };
}
