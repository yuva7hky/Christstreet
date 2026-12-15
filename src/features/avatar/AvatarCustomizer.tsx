import { CHARACTER_OUTFITS, getRandomCharacterOutfit } from '../../data/characterOutfits';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';

interface AvatarCustomizerProps {
  open: boolean;
  selectedOutfitId: string;
  onSelectOutfit: (outfitId: string) => void;
  onClose: () => void;
}

/**
 * Character outfit customization panel allowing players to switch freely between
 * all 3D GLB character outfits loaded from Assets/Characters.
 */
export function AvatarCustomizer({
  open,
  selectedOutfitId,
  onSelectOutfit,
  onClose,
}: AvatarCustomizerProps) {
  return (
    <Modal open={open} title="Customize Your Character Outfit" onClose={onClose}>
      <p className="mb-3 text-xs text-slate-300">
        Choose any 3D Christmas village outfit. Switch styles anytime while exploring!
      </p>

      <div className="grid max-h-72 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
        {CHARACTER_OUTFITS.map((outfit) => {
          const isSelected = outfit.id === selectedOutfitId;
          return (
            <button
              key={outfit.id}
              type="button"
              onClick={() => onSelectOutfit(outfit.id)}
              className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                isSelected
                  ? 'border-amber-300 bg-amber-400/15 shadow-md'
                  : 'border-white/10 bg-[#132347]/70 hover:border-white/30 hover:bg-[#1a2f5e]'
              }`}
            >
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/25 text-sm shadow"
                style={{ backgroundColor: outfit.accentColor }}
              >
                {isSelected ? '✓' : '🧥'}
              </span>
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white">{outfit.name}</div>
                <div className="truncate text-[11px] text-amber-200/90">{outfit.tag}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onSelectOutfit(getRandomCharacterOutfit().id)}
        >
          🎲 Random Outfit
        </Button>
        <Button size="sm" variant="primary" onClick={onClose}>
          Wear Outfit
        </Button>
      </div>
    </Modal>
  );
}
