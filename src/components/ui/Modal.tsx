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
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-[#050b18]/80 p-2.5 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[calc(100dvh-1.25rem)] w-full flex-col rounded-2xl border border-amber-300/40 bg-[#0b1833]/95 p-3.5 text-white shadow-2xl sm:p-5 ${maxWidthClass}`}
      >
        <div className="mb-2.5 flex shrink-0 items-center justify-between gap-3">
          <h2 className="text-base font-bold tracking-wide text-amber-300 sm:text-lg">
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-2.5 py-1 text-base font-bold text-slate-200 hover:bg-white/15 hover:text-white"
              aria-label="Close modal"
            >
              ✕
            </button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">{children}</div>
      </div>
    </div>
  );
}
