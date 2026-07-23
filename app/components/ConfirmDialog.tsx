"use client";

import { useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import type { Conversation } from "../lib/types";

type ConfirmDialogProps = {
  conversation: Conversation | null;
  restoreFocusRef: RefObject<HTMLElement | null>;
  onCancel: () => void;
  onConfirm: () => void;
};

export function ConfirmDialog({
  conversation,
  restoreFocusRef,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useFocusTrap({
    active: Boolean(conversation),
    containerRef: dialogRef,
    initialFocusRef: cancelRef,
    restoreFocusRef,
    inertSelector: ".cheapgpt-shell",
    onEscape: onCancel,
  });

  if (!conversation || typeof document === "undefined") return null;

  return createPortal(
    <div className="dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="dialog-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-dialog-title"
        aria-describedby="delete-dialog-description"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="delete-dialog-title">Delete chat?</h2>
        <p id="delete-dialog-description">
          This will remove &ldquo;{conversation.title}&rdquo; from this device.
        </p>
        <div className="dialog-actions">
          <button
            ref={cancelRef}
            type="button"
            className="secondary-dialog-button"
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="danger-dialog-button"
            onClick={onConfirm}
          >
            Delete
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
