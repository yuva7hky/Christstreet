import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { CAMERA_CONFIG } from '../../config/gameConfig';
import {
  clampZoom,
  stepCameraFollow,
  type CameraTargetState,
} from './CameraController';

interface IsometricCameraProps {
  playerStateRef: React.MutableRefObject<{ x: number; z: number }>;
  focusTarget: { x: number; z: number } | null;
  zoomExternal?: number;
  onZoomChange?: (zoom: number) => void;
}

/**
 * Bounded angled overhead isometric camera with smooth follow, scroll zoom,
 * mobile pinch zoom, and smooth focus transitions.
 */
export function IsometricCamera({
  playerStateRef,
  focusTarget,
  zoomExternal,
  onZoomChange,
}: IsometricCameraProps) {
  const { camera, gl } = useThree();
  const camStateRef = useRef<CameraTargetState>({
    targetX: playerStateRef.current.x,
    targetZ: playerStateRef.current.z,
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
    const { x, z } = playerStateRef.current;
    const pose = stepCameraFollow(camStateRef.current, x, z, delta);

    camera.position.set(pose.camX, pose.camY, pose.camZ);
    lookAtScratch.current.set(pose.lookX, 0.8, pose.lookZ);
    camera.lookAt(lookAtScratch.current);
  });

  return null;
}
