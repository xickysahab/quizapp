import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  /** Keep it open on a click outside, for forms with something typed in. */
  sticky?: boolean;
}

/** The browser's own dialog: it traps focus, closes on Escape and sits above everything. */
export default function Modal({ title, onClose, children, wide, sticky }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
    // The last one into the top layer wins, so the messages go in again after the dialog.
    const toasts = document.getElementById('toasts');
    toasts?.togglePopover?.(false);
    toasts?.togglePopover?.(true);
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`modal ${wide ? 'modal-wide' : ''}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (!sticky && e.target === ref.current) onClose();
      }}
    >
      <div className="p-6 sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-4">
          <h2 className="text-2xl leading-tight sm:text-3xl">{title}</h2>
          <button type="button" onClick={onClose} className="btn btn-quiet btn-icon -mt-1 -mr-1" aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
