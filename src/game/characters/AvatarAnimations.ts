import * as THREE from 'three';
import type { AvatarAnimationState } from '../../types/game';

export const CLIP_FOR_STATE: Record<AvatarAnimationState, string> = {
  idle: 'idle',
  walk: 'walk',
  run: 'run',
  jump: 'jump',
  wave: 'wave',
  dance: 'wave',
  sit: 'idle',
};

/**
 * Registers all embedded GLTF AnimationClips on a mixer with appropriate loop rules.
 */
export function buildCharacterActions(
  mixer: THREE.AnimationMixer,
  animations: THREE.AnimationClip[]
): Record<string, THREE.AnimationAction> {
  const actions: Record<string, THREE.AnimationAction> = {};

  for (const clip of animations) {
    const action = mixer.clipAction(clip);
    if (clip.name === 'jump') {
      action.setLoop(THREE.LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[clip.name] = action;
  }

  return actions;
}

/**
 * Smoothly crossfades to the target skeletal animation clip when `desiredAnim` changes.
 */
export function syncCharacterClip(
  actions: Record<string, THREE.AnimationAction>,
  desiredAnim: AvatarAnimationState,
  currentClipName: string | null
): string | null {
  const targetClipName = CLIP_FOR_STATE[desiredAnim] ?? 'idle';
  if (targetClipName === currentClipName) {
    return currentClipName;
  }

  const nextAction = actions[targetClipName] ?? actions.idle;
  const prevAction = currentClipName ? actions[currentClipName] : null;

  if (!nextAction) {
    return currentClipName;
  }

  nextAction.reset();
  nextAction.setEffectiveTimeScale(desiredAnim === 'run' ? 1.15 : 1);
  nextAction.play();
  if (prevAction && prevAction !== nextAction) {
    prevAction.crossFadeTo(nextAction, 0.18, true);
  }

  return nextAction.getClip().name;
}
