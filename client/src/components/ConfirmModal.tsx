import Modal from './Modal';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText: string;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asks once more before something that hurts if it was a slip. */
export default function ConfirmModal({ isOpen, title, message, confirmText, onConfirm, onCancel }: ConfirmModalProps) {
  if (!isOpen) return null;
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="text-soft">{message}</p>
      <div className="mt-8 flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onCancel} className="btn btn-quiet" autoFocus>
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onCancel();
          }}
          className="btn bg-danger text-white"
        >
          {confirmText}
        </button>
      </div>
    </Modal>
  );
}
