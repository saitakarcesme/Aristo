"use client";

import { useEffect, useRef } from "react";
import type { Conversation } from "../lib/types";

type RenameDialogProps = {
  conversation: Conversation | null;
  onCancel: () => void;
  onConfirm: (title: string) => void;
};

export function RenameDialog({
  conversation,
  onCancel,
  onConfirm,
}: RenameDialogProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!conversation) return;
    queueMicrotask(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
  }, [conversation]);

  if (!conversation) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={onCancel}>
      <div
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
    </div>
  );
}
