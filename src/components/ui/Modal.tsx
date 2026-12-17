import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  open: boolean;
  title: string;
  onClose?: () => void;
  maxWidthClass?: string;
  children: ReactNode;
}

export function Modal({
  open,
  title,
  onClose,
  maxWidthClass = 'max-w-md',
  children,
}: ModalProps) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#060d1e]/75 p-2.5 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`cs-wood-board relative flex max-h-[calc(100dvh-1.25rem)] w-full flex-col rounded-3xl p-3.5 text-[#fff7e6] sm:p-5 ${maxWidthClass}`}
      >
        {/* Lightweight Snow Roof Cap along top edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-1.5 left-4 right-4 h-3 rounded-full bg-gradient-to-b from-white via-[#eaf3ff] to-[#bed6f7] shadow-[0_3px_6px_rgba(0,0,0,0.28)]"
        />

        {/* Pinned Festive Wooden Header */}
        <div className="relative z-10 mb-2.5 mt-1 flex shrink-0 items-center justify-between gap-3">
          <div className="cs-wood-crest flex items-center gap-2 rounded-2xl px-3 py-1.5">
            <span className="text-sm leading-none" aria-hidden="true">
              🎄
            </span>
            <h2 className="text-sm font-extrabold tracking-wide text-[#ffe082] drop-shadow sm:text-base">
              {title}
            </h2>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#e6a852]/55 bg-[#2d1408]/90 text-sm font-extrabold text-[#ffe8b3] shadow hover:bg-[#dc2626] hover:text-white active:scale-95"
              aria-label="Close modal"
            >
              ✕
            </button>
          )}
        </div>

        <div className="relative z-10 min-h-0 flex-1 overflow-y-auto pr-0.5">{children}</div>
      </div>
    </div>
  );
}
