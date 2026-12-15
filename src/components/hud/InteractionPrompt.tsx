import type { InteractableTarget } from '../../types/game';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface InteractionPromptProps {
  target: InteractableTarget | null;
  onInteract: () => void;
}

/**
 * High-contrast interaction prompt banner shown on desktop when near an interactable object.
 */
export function InteractionPrompt({ target, onInteract }: InteractionPromptProps) {
  if (!target) return null;

  return (
    <div className="pointer-events-auto mx-auto mb-2 flex items-center gap-3 rounded-2xl border border-amber-300/65 bg-[#060f22]/95 px-4 py-2.5 text-white shadow-2xl backdrop-blur-md">
      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-amber-300/75 bg-amber-400/25 px-1.5 text-xs font-extrabold text-amber-300">
        E
      </span>
      <span className="text-sm font-semibold text-white">{target.promptText}</span>
      <Button size="sm" variant="primary" onClick={onInteract}>
        Interact
      </Button>
    </div>
  );
}

interface InteractionModalProps {
  target: InteractableTarget | null;
  onClose: () => void;
}

const KIND_ICON: Record<InteractableTarget['kind'], string> = {
  tree: '🎄',
  snowman: '⛄',
  santa: '🎅',
  reindeer: '🦌',
  nutcracker: '💂',
  gift: '🎁',
  cafe: '☕',
  workshop: '🛠️',
  player: '👋',
  generic: '✨',
};

export function InteractionModal({ target, onClose }: InteractionModalProps) {
  if (!target) return null;

  return (
    <Modal open={Boolean(target)} title={`${KIND_ICON[target.kind]} ${target.label}`} onClose={onClose}>
      <p className="text-sm font-medium leading-relaxed text-slate-100">{target.description}</p>
      <div className="mt-4 flex items-center justify-between gap-2 text-xs text-slate-300">
        <span>Walk away or press Esc / E to return to Bird&apos;s-Eye exploration.</span>
        <Button size="sm" variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}
