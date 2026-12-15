import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CameraMode,
  InteractableTarget,
  PlayerRuntimeState,
} from '../../types/game';
import {
  createCameraModeTransitionState,
  evaluateInteractionCameraTarget,
  InteractionRegistry,
} from './interactionRegistry';

interface UseInteractionDetectorOptions {
  registry: InteractionRegistry;
  playerStateRef: React.MutableRefObject<PlayerRuntimeState>;
  disabled?: boolean;
  suppressKeyE?: boolean;
}

/**
 * Bridges proximity interaction detection with keyboard (E) and HUD buttons.
 * Updates React state ONLY when the active prompt or interacted target changes.
 */
export function useInteractionDetector({
  registry,
  playerStateRef,
  disabled = false,
  suppressKeyE = false,
}: UseInteractionDetectorOptions) {
  const [promptTarget, setPromptTarget] = useState<InteractableTarget | null>(null);
  const [activeInteraction, setActiveInteraction] = useState<InteractableTarget | null>(null);
  const [cameraMode, setCameraMode] = useState<CameraMode>('exploration');

  const transitionStateRef = useRef(createCameraModeTransitionState());
  const cameraTargetRef = useRef<InteractableTarget | null>(null);
  const lastPromptIdRef = useRef<string | null>(null);
  const activeInteractionIdRef = useRef<string | null>(null);
  const lastModeRef = useRef<CameraMode>('exploration');

  activeInteractionIdRef.current = activeInteraction?.id ?? null;

  const triggerInteraction = useCallback(() => {
    if (disabled) return;
    const target = lastPromptIdRef.current
      ? registry.getById(lastPromptIdRef.current)
      : null;
    if (!target) return;
    setActiveInteraction(target);
  }, [disabled, registry]);

  const closeInteraction = useCallback(() => {
    setActiveInteraction(null);
  }, []);

  // Poll proximity at ~15 Hz outside the 60fps R3F render loop or via lightweight interval
  // and also expose stepInteraction for frame-synced camera target ref updates.
  const stepInteractionDetection = useCallback(
    (dt: number) => {
      const p = playerStateRef.current;
      const result = evaluateInteractionCameraTarget(
        registry,
        p.x,
        p.z,
        transitionStateRef.current,
        dt,
        activeInteractionIdRef.current
      );

      cameraTargetRef.current = result.cameraTarget;

      const nextPromptId = result.promptTarget?.id ?? null;
      if (nextPromptId !== lastPromptIdRef.current) {
        lastPromptIdRef.current = nextPromptId;
        setPromptTarget(result.promptTarget);
      }

      // If active modal interaction target disappeared or player walked far away, close cleanly
      if (activeInteractionIdRef.current) {
        const currentInteracted = registry.getById(activeInteractionIdRef.current);
        if (!currentInteracted || nextPromptId !== currentInteracted.id) {
          setActiveInteraction(null);
        }
      }

      const nextMode: CameraMode = result.cameraTarget ? 'interaction' : 'exploration';
      if (nextMode !== lastModeRef.current) {
        lastModeRef.current = nextMode;
        setCameraMode(nextMode);
      }
    },
    [playerStateRef, registry]
  );

  // Bind 'E' key to trigger or close interaction
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.code === 'KeyE') {
        if (suppressKeyE) return;
        if (activeInteractionIdRef.current) {
          setActiveInteraction(null);
        } else {
          triggerInteraction();
        }
      } else if (e.code === 'Escape' && activeInteractionIdRef.current) {
        setActiveInteraction(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerInteraction, suppressKeyE]);

  return {
    promptTarget,
    activeInteraction,
    cameraMode,
    cameraTargetRef,
    stepInteractionDetection,
    triggerInteraction,
    closeInteraction,
  };
}
