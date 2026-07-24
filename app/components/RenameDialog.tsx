"use client";

import { useEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import type { Conversation } from "../lib/types";

type RenameDialogProps = {
  conversation: Conversation | null;
  restoreFocusRef: RefObject<HTMLElement | null>;
  onCancel: () => void;
  onConfirm: (title: string) => void;
};

export function RenameDialog({
  conversation,
  restoreFocusRef,
  onCancel,
  onConfirm,
}: RenameDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap({
    active: Boolean(conversation),
    containerRef: dialogRef,
    initialFocusRef: inputRef,
    restoreFocusRef,
    inertSelector: ".cheaplcl-shell",
    onEscape: onCancel,
  });

  useEffect(() => {
    if (conversation) queueMicrotask(() => inputRef.current?.select());
  }, [conversation]);

  if (!conversation || typeof document === "undefined") return null;

  return createPortal(
    <div className="dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="dialog-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-dialog-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h2 id="rename-dialog-title">Rename chat</h2>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onConfirm(inputRef.current?.value ?? "");
          }}
        >
          <label htmlFor="rename-chat-input" className="sr-only">
            Chat name
          </label>
          <input
            id="rename-chat-input"
            ref={inputRef}
            defaultValue={conversation.title}
            maxLength={80}
          />
          <div className="dialog-actions">
            <button type="button" className="secondary-dialog-button" onClick={onCancel}>
              Cancel
            </button>
            <button
              type="submit"
              className="primary-dialog-button"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
