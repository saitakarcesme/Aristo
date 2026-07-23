import type { Conversation } from "../lib/types";

type ConfirmDialogProps = {
  conversation: Conversation | null;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  conversation,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  if (!conversation) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <div
        className="dialog-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-description"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="delete-dialog-title">Delete chat?</h2>
        <p id="delete-dialog-description">
          This will remove “{conversation.title}” from this device.
        </p>
        <div className="dialog-actions">
          <button type="button" className="secondary-dialog-button" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="danger-dialog-button" onClick={onConfirm}>
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
