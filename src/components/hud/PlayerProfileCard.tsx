import { Button } from '../ui/Button';

interface PlayerProfileCardProps {
  username: string;
  plotId: string;
  outfitName: string;
  onOpenCustomizer: () => void;
  onReturnHome: () => void;
  onFocusPlaza: () => void;
  isFocusingLandmark: boolean;
  onReturnCameraToPlayer: () => void;
}

export function PlayerProfileCard({
  username,
  plotId,
  outfitName,
  onOpenCustomizer,
  onReturnHome,
  onFocusPlaza,
  isFocusingLandmark,
  onReturnCameraToPlayer,
}: PlayerProfileCardProps) {
  return (
    <div className="pointer-events-auto flex max-w-[195px] flex-col gap-1.5 rounded-xl border border-white/15 bg-[#0b162c]/90 p-2 text-white shadow-xl sm:max-w-[260px] sm:gap-2 sm:rounded-2xl sm:p-2.5 md:backdrop-blur-md">
      <div className="flex items-center gap-1.5 sm:gap-2">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-red-600 to-amber-500 text-xs font-bold shadow sm:h-8 sm:w-8 sm:rounded-xl sm:text-sm">
          🎄
        </div>
        <div className="min-w-0">
          <div className="truncate text-[11px] font-bold text-amber-300 sm:text-xs">
            @{username}
          </div>
          <div className="truncate text-[10px] text-slate-300 sm:text-[11px]">
            <span className="font-semibold text-white">{plotId}</span> · {outfitName}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 sm:gap-1.5">
        <Button
          size="sm"
          variant="primary"
          onClick={onOpenCustomizer}
          className="!px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-xs"
        >
          Outfit
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={onReturnHome}
          className="!px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-xs"
        >
          Home
        </Button>
        {isFocusingLandmark ? (
          <Button
            size="sm"
            variant="primary"
            onClick={onReturnCameraToPlayer}
            className="!px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-xs"
          >
            Me
          </Button>
        ) : (
          <Button
            size="sm"
            variant="secondary"
            onClick={onFocusPlaza}
            className="!px-2 !py-0.5 !text-[10px] sm:!px-2.5 sm:!py-1 sm:!text-xs"
          >
            Plaza
          </Button>
        )}
      </div>
    </div>
  );
}
