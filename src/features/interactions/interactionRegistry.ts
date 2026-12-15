import { INTERACTION_CONFIG } from '../../config/gameConfig';
import type { InteractableTarget } from '../../types/game';

export interface InteractionSelectionResult {
  /** Nearest valid interactable object for prompt display */
  promptTarget: InteractableTarget | null;
  /** Target that should drive third-person camera mode (null => Bird's-Eye exploration) */
  cameraTarget: InteractableTarget | null;
}

/**
 * Reusable interaction registration & proximity selection manager.
 * Decoupled from 3D object meshes, camera rendering, and React UI.
 */
export class InteractionRegistry {
  private targets = new Map<string, InteractableTarget>();

  constructor(initialTargets: InteractableTarget[] = []) {
    for (const target of initialTargets) {
      this.register(target);
    }
  }

  register(target: InteractableTarget): void {
    this.targets.set(target.id, {
      ...target,
      autoThirdPerson: target.autoThirdPerson ?? true,
      available: target.available ?? true,
    });
  }

  unregister(id: string): void {
    this.targets.delete(id);
  }

  setAvailable(id: string, available: boolean): void {
    const existing = this.targets.get(id);
    if (existing) {
      existing.available = available;
    }
  }

  getById(id: string): InteractableTarget | null {
    const t = this.targets.get(id);
    if (!t || t.available === false) return null;
    return t;
  }

  getAll(): InteractableTarget[] {
    return Array.from(this.targets.values());
  }

  /**
   * Selects the best valid interactable near (playerX, playerZ),
   * applying distance hysteresis to the currently active target to prevent flickering.
   */
  selectTarget(
    playerX: number,
    playerZ: number,
    currentPromptId: string | null,
    hysteresisMargin = INTERACTION_CONFIG.hysteresisMargin
  ): InteractableTarget | null {
    let best: InteractableTarget | null = null;
    let bestScore = Infinity;

    for (const target of this.targets.values()) {
      if (target.available === false) continue;

      const tx = target.triggerX ?? target.x;
      const tz = target.triggerZ ?? target.z;
      const dist = Math.hypot(playerX - tx, playerZ - tz);

      const effectiveRadius =
        target.id === currentPromptId
          ? target.interactionRadius + hysteresisMargin
          : target.interactionRadius;

      if (dist > effectiveRadius) continue;

      // Combine proximity with priority so high-priority props/NPCs beat large background buildings
      const score = dist - target.priority * 0.85;
      if (score < bestScore) {
        bestScore = score;
        best = target;
      }
    }

    return best;
  }
}

export interface CameraModeTransitionState {
  activeCameraTargetId: string | null;
  cooldownRemaining: number;
}

export function createCameraModeTransitionState(): CameraModeTransitionState {
  return {
    activeCameraTargetId: null,
    cooldownRemaining: 0,
  };
}

/**
 * Evaluates which interactable (if any) should drive third-person camera mode,
 * enforcing hysteresis, availability fallback, and mode-switch cooldowns.
 */
export function evaluateInteractionCameraTarget(
  registry: InteractionRegistry,
  playerX: number,
  playerZ: number,
  transitionState: CameraModeTransitionState,
  dt: number,
  forcedInteractionTargetId: string | null = null
): InteractionSelectionResult {
  const clampedDt = Math.min(dt, 0.05);
  if (transitionState.cooldownRemaining > 0) {
    transitionState.cooldownRemaining = Math.max(
      0,
      transitionState.cooldownRemaining - clampedDt
    );
  }

  // If the player explicitly initiated an interaction (e.g., pressed E on another player),
  // keep third-person camera focused while available and reasonably close.
  if (forcedInteractionTargetId) {
    const forced = registry.getById(forcedInteractionTargetId);
    if (forced) {
      const tx = forced.triggerX ?? forced.x;
      const tz = forced.triggerZ ?? forced.z;
      const dist = Math.hypot(playerX - tx, playerZ - tz);
      if (dist <= forced.interactionRadius + INTERACTION_CONFIG.hysteresisMargin * 1.5) {
        transitionState.activeCameraTargetId = forced.id;
        return { promptTarget: forced, cameraTarget: forced };
      }
    }
  }

  const nearest = registry.selectTarget(
    playerX,
    playerZ,
    transitionState.activeCameraTargetId
  );

  const candidateCameraTarget =
    nearest && nearest.autoThirdPerson !== false ? nearest : null;
  const candidateId = candidateCameraTarget ? candidateCameraTarget.id : null;

  // Check if current camera target disappeared or became unavailable -> safe immediate fallback
  const currentTarget = transitionState.activeCameraTargetId
    ? registry.getById(transitionState.activeCameraTargetId)
    : null;

  if (transitionState.activeCameraTargetId && !currentTarget) {
    transitionState.activeCameraTargetId = candidateId;
    transitionState.cooldownRemaining = INTERACTION_CONFIG.switchCooldownSeconds;
    return {
      promptTarget: nearest,
      cameraTarget: candidateCameraTarget,
    };
  }

  // Apply cooldown only when switching between Exploration <-> Interaction modes
  const switchingMode =
    Boolean(transitionState.activeCameraTargetId) !== Boolean(candidateId);

  if (switchingMode && transitionState.cooldownRemaining > 0) {
    return {
      promptTarget: nearest,
      cameraTarget: currentTarget,
    };
  }

  if (transitionState.activeCameraTargetId !== candidateId) {
    if (switchingMode) {
      transitionState.cooldownRemaining = INTERACTION_CONFIG.switchCooldownSeconds;
    }
    transitionState.activeCameraTargetId = candidateId;
  }

  return {
    promptTarget: nearest,
    cameraTarget: candidateCameraTarget,
  };
}
