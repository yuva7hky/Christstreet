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
      <p className="text-sm leading-relaxed text-[#fff7e6]">
        <span className="font-bold text-[#ffe082]">
          One World. One Christmas Street. Everyone Has a Home.
        </span>
      </p>
      <p className="mt-2 text-xs leading-relaxed text-[#ffebc2]">
        Exploring as <span className="font-bold text-[#fde047]">@{sampleUsername}</span> (Plot{' '}
        <span className="font-bold text-white">{samplePlotId}</span>).
      </p>

      <div className="mt-3 space-y-2 rounded-2xl border border-[#e6a852]/35 bg-[#2a1207]/85 p-3 text-xs text-[#fff3d6]">
        <div className="font-bold text-[#ffe082]">Controls Guide</div>
        <ul className="space-y-1.5 text-[#ffebc2]">
          <li>
            <span className="font-bold text-white">Desktop:</span> WASD / Arrow keys to walk, Shift
            to run, Space to jump, Drag mouse to rotate 360°, E to ride/interact, Scroll to zoom.
          </li>
          <li>
            <span className="font-bold text-white">Mobile:</span> Left joystick + Auto-Run button,
            Swipe right screen to rotate 360°, Jump/Dance/Wave on right, 💬 Message on left.
          </li>
        </ul>
      </div>

      <div className="mt-4 flex justify-end">
        <Button onClick={onStart} className="w-full sm:w-auto">
          Enter Christmas Village
        </Button>
      </div>
    </Modal>
  );
}
