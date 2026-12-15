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

/**
 * Dual-mode R3F Camera Controller:
 * - Mode 1: Isometric Bird's-Eye Exploration (default, fixed rotation, adjustable zoom)
 * - Mode 2: Third-Person Interaction (behind & above player framing interaction target)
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
    focusOverride: focusTarget,
  });

  const lookAtScratch = useRef(new THREE.Vector3());
  const pinchDistRef = useRef<number | null>(null);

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
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDistRef.current = Math.hypot(dx, dy);
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && pinchDistRef.current !== null) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const diff = (dist - pinchDistRef.current) * 0.004;
        pinchDistRef.current = dist;
        const next = clampZoom(camStateRef.current.zoom + diff);
        camStateRef.current.zoom = next;
        onZoomChange?.(next);
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchDistRef.current = null;
      }
    };

    dom.addEventListener('wheel', handleWheel, { passive: false });
    dom.addEventListener('touchstart', handleTouchStart, { passive: true });
    dom.addEventListener('touchmove', handleTouchMove, { passive: true });
    dom.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      dom.removeEventListener('wheel', handleWheel);
      dom.removeEventListener('touchstart', handleTouchStart);
      dom.removeEventListener('touchmove', handleTouchMove);
      dom.removeEventListener('touchend', handleTouchEnd);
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
