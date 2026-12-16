import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_CONFIG } from '../../config/gameConfig';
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
  const lastMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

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
        lastMousePosRef.current.x = e.clientX;
        lastMousePosRef.current.y = e.clientY;
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!mouseDraggingRef.current || e.pointerType !== 'mouse') return;
      const dx = e.clientX - lastMousePosRef.current.x;
      const dy = e.clientY - lastMousePosRef.current.y;
      lastMousePosRef.current.x = e.clientX;
      lastMousePosRef.current.y = e.clientY;

      camStateRef.current.yawOffset -= dx * TOUCH_ORBIT_YAW_SENSITIVITY;
      camStateRef.current.pitchOffset = clampPitchOffset(
        camStateRef.current.pitchOffset + dy * TOUCH_ORBIT_PITCH_SENSITIVITY
      );
    };

    const handlePointerUp = () => {
      mouseDraggingRef.current = false;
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

  useFrame((_, delta) => {
    onStepInteraction?.(delta);

    const p = playerStateRef.current;
    const camState = camStateRef.current;

    stepDynamicCamera(
      camState,
      p,
      cameraTargetRef.current,
      obstacles,
      delta,
      cameraBasisRef.current,
      isRidingBike
    );

    camera.position.set(camState.camX, camState.camY, camState.camZ);
    lookAtScratch.current.set(camState.lookX, camState.lookY, camState.lookZ);
    camera.lookAt(lookAtScratch.current);
  });

  return null;
}
