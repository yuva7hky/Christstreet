import { useMemo, useState } from 'react';
import { HOUSE_CATALOG } from '../../data/houseCatalog';
import { WORLD_LOCATIONS } from '../../data/worldLocations';
import type { GraphicsQuality, SampleResidentHouse } from '../../types/game';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface GameMenuProps {
  open: boolean;
  onClose: () => void;
  houses: SampleResidentHouse[];
  onVisitHouse: (house: SampleResidentHouse) => void;
  quality: GraphicsQuality;
  onQualityChange: (q: GraphicsQuality) => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
  showMobileControls: boolean;
  onToggleMobileControls: () => void;
  onFocusLocation: (x: number, z: number, label: string) => void;
  onResetCamera: () => void;
}

const QUALITY_OPTIONS: GraphicsQuality[] = ['low', 'medium', 'high'];

export function GameMenu({
  open,
  onClose,
  houses,
  onVisitHouse,
  quality,
  onQualityChange,
  snowEnabled,
  onToggleSnow,
  showMobileControls,
  onToggleMobileControls,
  onFocusLocation,
  onResetCamera,
}: GameMenuProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const matchingHouses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase().replace(/^@/, '');
    if (!q) return houses.slice(0, 6);
    return houses
      .filter(
        (h) =>
          h.username.toLowerCase().includes(q) ||
          h.plot.plotId.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [houses, searchQuery]);

  return (
    <Modal
      open={open}
      title={`Village Menu (${houses.length} Homes)`}
      onClose={onClose}
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-3">
        {/* Find Any Resident House */}
        <div>
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            Find Resident House (@username or Plot)
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search @username or CV-001..."
            className="w-full rounded-xl border border-white/15 bg-[#091224] px-3 py-1.5 text-xs text-white placeholder-slate-400 focus:border-amber-300 focus:outline-none"
          />
          <div className="mt-1.5 max-h-24 space-y-1 overflow-y-auto pr-1">
            {matchingHouses.map((h) => (
              <div
                key={h.houseId}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#132347]/65 px-2.5 py-1 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-amber-300">@{h.username}</span>{' '}
                  <span className="text-[11px] text-slate-300">
                    ({h.plot.plotId} · {HOUSE_CATALOG[h.plot.houseType]?.label ?? h.plot.houseType})
                  </span>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    onVisitHouse(h);
                    onClose();
                  }}
                >
                  Go
                </Button>
              </div>
            ))}
          </div>
        </div>

        {/* Graphics Quality */}
        <div>
          <div className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            Graphics Quality
          </div>
          <div className="grid grid-cols-3 gap-2">
            {QUALITY_OPTIONS.map((q) => (
              <Button
                key={q}
                size="sm"
                variant={quality === q ? 'primary' : 'secondary'}
                onClick={() => onQualityChange(q)}
                className="capitalize"
              >
                {q}
              </Button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={snowEnabled ? 'primary' : 'secondary'}
            onClick={onToggleSnow}
          >
            Snowfall: {snowEnabled ? 'On' : 'Off'}
          </Button>
          <Button
            size="sm"
            variant={showMobileControls ? 'primary' : 'secondary'}
            onClick={onToggleMobileControls}
          >
            Touch Joystick: {showMobileControls ? 'On' : 'Off'}
          </Button>
        </div>

        {/* Landmark Camera Preview */}
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Preview Locations
            </span>
            <button
              type="button"
              onClick={() => {
                onResetCamera();
                onClose();
              }}
              className="text-xs font-semibold text-amber-300 hover:underline"
            >
              Snap to Avatar
            </button>
          </div>
          <div className="grid max-h-28 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
            {WORLD_LOCATIONS.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => {
                  onFocusLocation(loc.x, loc.z, loc.name);
                  onClose();
                }}
                className="rounded-lg border border-white/10 bg-[#132347]/70 px-2.5 py-1.5 text-left text-xs text-slate-100 hover:border-amber-300/50 hover:bg-[#1a2f5e]"
              >
                {loc.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
