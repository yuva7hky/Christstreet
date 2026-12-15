import { Button } from './Button';
import { Modal } from './Modal';

interface WelcomeModalProps {
  open: boolean;
  sampleUsername: string;
  samplePlotId: string;
  onStart: () => void;
}

export function WelcomeModal({
  open,
  sampleUsername,
  samplePlotId,
  onStart,
}: WelcomeModalProps) {
  return (
    <Modal open={open} title="Welcome to CHRIST STREET" onClose={onStart}>
      <p className="text-sm leading-relaxed text-slate-200">
        <span className="font-semibold text-amber-300">
          One World. One Christmas Street. Everyone Has a Home.
        </span>
      </p>
      <p className="mt-2 text-xs leading-relaxed text-slate-300">
        You are exploring the <span className="font-semibold text-white">Phase 1 Local Village Prototype</span>{' '}
        as sample resident <span className="font-semibold text-amber-300">@{sampleUsername}</span>{' '}
        (Plot <span className="font-semibold text-white">{samplePlotId}</span>).
      </p>

      <div className="mt-4 space-y-2 rounded-xl border border-white/10 bg-[#091224]/70 p-3 text-xs text-slate-200">
        <div className="font-semibold text-amber-200">Controls</div>
        <ul className="space-y-1 text-slate-300">
          <li>
            <span className="font-semibold text-white">Desktop:</span> WASD / Arrow keys to walk,
            Shift to run, Space to jump, E to interact near landmarks, Scroll wheel to zoom.
          </li>
          <li>
            <span className="font-semibold text-white">Mobile:</span> Touch thumbstick, Jump/Run
            buttons, Tap Interact near objects, Pinch to zoom.
          </li>
        </ul>
      </div>

      <div className="mt-5 flex justify-end">
        <Button onClick={onStart} className="w-full sm:w-auto">
          Enter Christmas Village
        </Button>
      </div>
    </Modal>
  );
}
