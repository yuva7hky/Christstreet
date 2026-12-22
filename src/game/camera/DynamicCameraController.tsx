import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_CONFIG } from '../../config/gameConfig';
import type { SnowballAimState } from '../../features/games/useSnowballFight';
import type { HeistRuntimeState } from '../../features/missions/heistTypes';
import type { StolenSleighRuntimeState } from '../../features/missions/stolenSleighTypes';
import type {
  CameraBasis,
  InteractableTarget,
  PlayerRuntimeState,
} from '../../types/game';
import type { WorldColliders } from '../physics/collision';
import {
  clampPitchOffset,
  clampZoom,
  stepDynamicCamera,
  type DynamicCameraState,
} from './CameraController';

interface DynamicCameraControllerProps {
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  cameraTargetRef: React.MutableRefObject<InteractableTarget | null>;
  cameraBasisRef: React.MutableRefObject<CameraBasis>;
  obstacles: WorldColliders;
  focusTarget: { x: number; z: number } | null;
  isRidingBike?: boolean;
  isChaseCamera?: boolean;
  isCinematic?: boolean;
  isSnowballAim?: boolean;
  lockBodyYawOnAim?: boolean;
  snowballAimRef?: React.MutableRefObject<SnowballAimState>;
  onSnowballDesktopThrow?: () => void;
  heistRuntimeRef?: React.MutableRefObject<HeistRuntimeState>;
  sleighRuntimeRef?: React.MutableRefObject<StolenSleighRuntimeState>;
  isSleighCinematic?: boolean;
  zoomExternal?: number;
  onZoomChange?: (zoom: number) => void;
  onStepInteraction?: (dt: number) => void;
}

const TOUCH_ORBIT_YAW_SENSITIVITY = 0.0075;
const TOUCH_ORBIT_PITCH_SENSITIVITY = 0.003;

/**
 * Dual-mode R3F Camera Controller:
 * - Mode 1: Isometric Bird's-Eye Exploration (swipe-rotatable 360° + adjustable zoom)
 * - Mode 2: Third-Person Interaction / Bike Chase (swipe-rotatable 360° Free-Look)
 *
 * Uses mutable refs and Three.js scratch vectors for zero per-frame allocations
 * and zero React state updates in the render loop.
 */
export function DynamicCameraController({
  playerStateRef,
  cameraTargetRef,
  cameraBasisRef,
  obstacles,
  focusTarget,
  isRidingBike = false,
  isChaseCamera = false,
  isCinematic = false,
  isSnowballAim = false,
  lockBodyYawOnAim = false,
  snowballAimRef,
  onSnowballDesktopThrow,
  heistRuntimeRef,
  sleighRuntimeRef,
  isSleighCinematic = false,
  zoomExternal,
  onZoomChange,
  onStepInteraction,
}: DynamicCameraControllerProps) {
  const { camera, gl } = useThree();
  const initialPlayer = playerStateRef.current;

  const camStateRef = useRef<DynamicCameraState>({
    camX: initialPlayer.x + CAMERA_CONFIG.offsetX,
    camY: CAMERA_CONFIG.offsetY,
    camZ: initialPlayer.z + CAMERA_CONFIG.offsetZ,
    lookX: initialPlayer.x,
    lookY: 0.8,
    lookZ: initialPlayer.z,
    zoom: CAMERA_CONFIG.defaultZoom,
    yawOffset: 0,
    pitchOffset: 0,
    focusOverride: focusTarget,
  });

  const lookAtScratch = useRef(new THREE.Vector3());
  const pinchDistRef = useRef<number | null>(null);
  const orbitTouchIdRef = useRef<number | null>(null);
  const lastTouchPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const mouseDraggingRef = useRef(false);
  const mouseDragDistanceRef = useRef(0);
  const lastMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const isSnowballAimRef = useRef(isSnowballAim);
  const lockBodyYawRef = useRef(lockBodyYawOnAim);
  const desktopThrowRef = useRef(onSnowballDesktopThrow);
  isSnowballAimRef.current = isSnowballAim;
  lockBodyYawRef.current = lockBodyYawOnAim;
  desktopThrowRef.current = onSnowballDesktopThrow;

  useEffect(() => {
    camStateRef.current.focusOverride = focusTarget;
  }, [focusTarget]);

  useEffect(() => {
    if (typeof zoomExternal === 'number') {
      camStateRef.current.zoom = clampZoom(zoomExternal);
    }
  }, [zoomExternal]);

  useEffect(() => {
    const dom = gl.domElement;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = -Math.sign(e.deltaY) * 0.1;
      const next = clampZoom(camStateRef.current.zoom + delta);
      camStateRef.current.zoom = next;
      onZoomChange?.(next);
    };

    const handleTouchStart = (e: TouchEvent) => {
      // Use targetTouches so holding the left-hand mobile joystick does not interfere with right-hand camera swipe
      if (e.targetTouches.length === 2) {
        orbitTouchIdRef.current = null;
        const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
        const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
        pinchDistRef.current = Math.hypot(dx, dy);
      } else if (e.targetTouches.length === 1) {
        const t = e.targetTouches[0];
        orbitTouchIdRef.current = t.identifier;
        lastTouchPosRef.current.x = t.clientX;
        lastTouchPosRef.current.y = t.clientY;
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.targetTouches.length === 2 && pinchDistRef.current !== null) {
        const dx = e.targetTouches[0].clientX - e.targetTouches[1].clientX;
        const dy = e.targetTouches[0].clientY - e.targetTouches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const diff = (dist - pinchDistRef.current) * 0.004;
        pinchDistRef.current = dist;
        const next = clampZoom(camStateRef.current.zoom + diff);
        camStateRef.current.zoom = next;
        onZoomChange?.(next);
        return;
      }

      if (e.targetTouches.length === 1 && orbitTouchIdRef.current !== null) {
        let tracked: Touch | null = null;
        for (let i = 0; i < e.targetTouches.length; i++) {
          if (e.targetTouches[i].identifier === orbitTouchIdRef.current) {
            tracked = e.targetTouches[i];
            break;
          }
        }
        if (!tracked) return;

        const dx = tracked.clientX - lastTouchPosRef.current.x;
        const dy = tracked.clientY - lastTouchPosRef.current.y;
        lastTouchPosRef.current.x = tracked.clientX;
        lastTouchPosRef.current.y = tracked.clientY;

        camStateRef.current.yawOffset -= dx * TOUCH_ORBIT_YAW_SENSITIVITY;
        camStateRef.current.pitchOffset = clampPitchOffset(
          camStateRef.current.pitchOffset + dy * TOUCH_ORBIT_PITCH_SENSITIVITY
        );
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.targetTouches.length < 2) {
        pinchDistRef.current = null;
      }
      if (e.targetTouches.length === 0) {
        orbitTouchIdRef.current = null;
      } else if (e.targetTouches.length === 1 && orbitTouchIdRef.current === null) {
        const t = e.targetTouches[0];
        orbitTouchIdRef.current = t.identifier;
        lastTouchPosRef.current.x = t.clientX;
        lastTouchPosRef.current.y = t.clientY;
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (e.button === 0 || e.button === 2) {
        mouseDraggingRef.current = true;
        mouseDragDistanceRef.current = 0;
        lastMousePosRef.current.x = e.clientX;
        lastMousePosRef.current.y = e.clientY;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!mouseDraggingRef.current || e.pointerType !== 'mouse') return;
      const dx = e.clientX - lastMousePosRef.current.x;
      const dy = e.clientY - lastMousePosRef.current.y;
      mouseDragDistanceRef.current += Math.hypot(dx, dy);
      lastMousePosRef.current.x = e.clientX;
      lastMousePosRef.current.y = e.clientY;

      if (isSnowballAimRef.current && snowballAimRef?.current) {
        if (lockBodyYawRef.current) {
          snowballAimRef.current.yawOffset = Math.max(
            -1.35,
            Math.min(1.35, snowballAimRef.current.yawOffset - dx * 0.0055)
          );
        } else {
          playerStateRef.current.rotY -= dx * 0.0055;
        }
        snowballAimRef.current.pitch = Math.max(
          0.16,
          Math.min(0.92, snowballAimRef.current.pitch - dy * 0.0035)
        );
      } else {
        camStateRef.current.yawOffset -= dx * TOUCH_ORBIT_YAW_SENSITIVITY;
        camStateRef.current.pitchOffset = clampPitchOffset(
          camStateRef.current.pitchOffset + dy * TOUCH_ORBIT_PITCH_SENSITIVITY
        );
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const wasClick =
        mouseDraggingRef.current &&
        e.button === 0 &&
        mouseDragDistanceRef.current < 6 &&
        e.target === dom;
      mouseDraggingRef.current = false;
      if (wasClick && isSnowballAimRef.current) {
        desktopThrowRef.current?.();
      }
    };

    dom.addEventListener('wheel', handleWheel, { passive: false });
    dom.addEventListener('touchstart', handleTouchStart, { passive: true });
    dom.addEventListener('touchmove', handleTouchMove, { passive: true });
    dom.addEventListener('touchend', handleTouchEnd, { passive: true });
    dom.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    dom.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);

    return () => {
      dom.removeEventListener('wheel', handleWheel);
      dom.removeEventListener('touchstart', handleTouchStart);
      dom.removeEventListener('touchmove', handleTouchMove);
      dom.removeEventListener('touchend', handleTouchEnd);
      dom.removeEventListener('touchcancel', handleTouchEnd);
      dom.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [gl, onZoomChange]);

  useEffect(() => {
    if (isChaseCamera || isRidingBike) {
      camStateRef.current.yawOffset = 0;
      camStateRef.current.pitchOffset = 0;
    }
  }, [isChaseCamera, isRidingBike]);

  useFrame((_, delta) => {
    onStepInteraction?.(delta);

    const clampedDt = Math.min(delta, 0.05);
    const p = playerStateRef.current;
    const camState = camStateRef.current;

    // While steering a bike (or in chase cam) and not actively swiping/dragging,
    // smoothly auto-align yawOffset behind steering direction so turns look natural.
    if (
      (isRidingBike || isChaseCamera) &&
      !mouseDraggingRef.current &&
      orbitTouchIdRef.current === null
    ) {
      camState.yawOffset *= Math.exp(-3.4 * clampedDt);
      if (Math.abs(camState.yawOffset) < 0.002) {
        camState.yawOffset = 0;
      }
    }

    if (isSleighCinematic && sleighRuntimeRef) {
      const s = sleighRuntimeRef.current;
      const isDeliveryCinematic =
        s.phase === 'SLEIGH_DELIVERED' || s.phase === 'MISSION_COMPLETED';
      const focusX = isDeliveryCinematic ? s.sleighX : (s.monsterX + s.sleighX) * 0.5;
      const focusZ = isDeliveryCinematic ? s.sleighZ : (s.monsterZ + s.sleighZ) * 0.5;
      const desiredCamX = focusX + (isDeliveryCinematic ? 10.5 : 9.5);
      const desiredCamY = isDeliveryCinematic ? 7.2 : 6.8;
      const desiredCamZ = focusZ + (isDeliveryCinematic ? 7.5 : 8.0);
      const alpha = 1 - Math.exp(-5.0 * clampedDt);
      camState.camX += (desiredCamX - camState.camX) * alpha;
      camState.camY += (desiredCamY - camState.camY) * alpha;
      camState.camZ += (desiredCamZ - camState.camZ) * alpha;
      camState.lookX += (focusX - camState.lookX) * alpha;
      camState.lookY += (1.5 - camState.lookY) * alpha;
      camState.lookZ += (focusZ - camState.lookZ) * alpha;
    } else if (isCinematic && heistRuntimeRef) {
      const r = heistRuntimeRef.current;
      const midX = (r.santaX + r.reindeerX) * 0.5;
      const midZ = (r.santaZ + r.reindeerZ) * 0.5;
      const desiredCamX = midX + 8.5;
      const desiredCamY = 6.2;
      const desiredCamZ = midZ - 6.8;
      const alpha = 1 - Math.exp(-5.0 * clampedDt);
      camState.camX += (desiredCamX - camState.camX) * alpha;
      camState.camY += (desiredCamY - camState.camY) * alpha;
      camState.camZ += (desiredCamZ - camState.camZ) * alpha;
      camState.lookX += (midX - camState.lookX) * alpha;
      camState.lookY += (1.2 - camState.lookY) * alpha;
      camState.lookZ += (midZ - camState.lookZ) * alpha;
    } else {
      const aim = snowballAimRef?.current;
      stepDynamicCamera(
        camState,
        p,
        cameraTargetRef.current,
        obstacles,
        clampedDt,
        cameraBasisRef.current,
        isRidingBike,
        isChaseCamera,
        isSnowballAim,
        aim?.yawOffset ?? 0,
        aim?.pitch ?? 0.36
      );
    }

    const persp = camera as THREE.PerspectiveCamera;
    if (persp && typeof persp.fov === 'number') {
      const targetFov = isChaseCamera
        ? 75
        : isSnowballAim
          ? 58
          : isCinematic || isSleighCinematic
            ? 54
            : CAMERA_CONFIG.fov;
      if (Math.abs(persp.fov - targetFov) > 0.05) {
        persp.fov += (targetFov - persp.fov) * Math.min(1, clampedDt * 6.5);
        persp.updateProjectionMatrix();
      }
    }

    camera.position.set(camState.camX, camState.camY, camState.camZ);
    lookAtScratch.current.set(camState.lookX, camState.lookY, camState.lookZ);
    camera.lookAt(lookAtScratch.current);
  });

  return null;
}
