"use client";

import { useState } from "react";
import { CheckIcon, CopyIcon, FileIcon } from "../icons";
import type { ChatMessage } from "../lib/types";

export function UserMessage({ message }: { message: ChatMessage }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_500);
  };

  return (
    <div className="user-turn">
      {message.attachments?.length ? (
        <div className="message-attachments">
          {message.attachments.map((attachment) => (
            <span key={attachment.id}>
              <FileIcon size={15} strokeWidth={1.8} />
              {attachment.name}
            </span>
          ))}
        </div>
      ) : null}
      <div className="user-bubble">{message.content}</div>
      <div className="user-message-actions" role="group" aria-label="Your message actions">
        <button type="button" aria-label="Copy message" onClick={copy}>
          {copied ? (
            <CheckIcon size={15} strokeWidth={2} />
          ) : (
            <CopyIcon size={15} strokeWidth={1.8} />
          )}
        </button>
      </div>
    </div>
  );
}
