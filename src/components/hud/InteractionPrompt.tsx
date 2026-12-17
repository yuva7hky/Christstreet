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
    <div className="cs-wood-crest pointer-events-auto mx-auto mb-2 flex items-center gap-3 rounded-2xl px-4 py-2 text-white shadow-2xl">
      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-[#fde047]/75 bg-[#f59e0b]/25 px-1.5 text-xs font-extrabold text-[#fde047]">
        E
      </span>
      <span className="text-sm font-semibold text-[#fff7e6]">{target.promptText}</span>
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
      <p className="text-sm font-medium leading-relaxed text-[#fff7e6]">{target.description}</p>
      <div className="mt-4 flex items-center justify-between gap-2 text-xs text-[#ffebc2]">
        <span>Walk away or press Esc / E to continue exploring.</span>
        <Button size="sm" variant="primary" onClick={onClose}>
          Done
        </Button>
      </div>
    </Modal>
  );
}
