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
    <div className="pointer-events-auto flex flex-col gap-2 rounded-2xl border border-white/15 bg-[#0b162c]/90 p-2.5 text-white shadow-xl sm:p-3 md:backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-red-600 to-amber-500 text-sm font-bold shadow">
          🎄
        </div>
        <div className="min-w-0">
          <div className="truncate text-xs font-bold text-amber-300">@{username}</div>
          <div className="text-[11px] text-slate-300">
            Plot <span className="font-semibold text-white">{plotId}</span> · {outfitName}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant="primary" onClick={onOpenCustomizer}>
          Outfit
        </Button>
        <Button size="sm" variant="secondary" onClick={onReturnHome}>
          Spawn Home
        </Button>
        {isFocusingLandmark ? (
          <Button size="sm" variant="primary" onClick={onReturnCameraToPlayer}>
            Follow Me
          </Button>
        ) : (
          <Button size="sm" variant="secondary" onClick={onFocusPlaza}>
            View Plaza
          </Button>
        )}
      </div>
    </div>
  );
}
