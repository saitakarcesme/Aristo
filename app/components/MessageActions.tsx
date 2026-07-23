"use client";

import { useState } from "react";
import {
  CheckIcon,
  CopyIcon,
  RegenerateIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "../icons";
import type { MessageFeedback } from "../lib/types";

type MessageActionsProps = {
  content: string;
  feedback: MessageFeedback;
  canRegenerate: boolean;
  onFeedback: (feedback: MessageFeedback) => void;
  onRegenerate: () => void;
};

export function MessageActions({
  content,
  feedback,
  canRegenerate,
  onFeedback,
  onRegenerate,
}: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_500);
  };

  return (
    <div className="message-actions" role="group" aria-label="Response actions">
      <button type="button" aria-label="Copy response" onClick={copy}>
        {copied ? (
          <CheckIcon size={16} strokeWidth={2} />
        ) : (
          <CopyIcon size={16} strokeWidth={1.8} />
        )}
      </button>
      <button
        type="button"
        aria-label="Good response"
        aria-pressed={feedback === "up"}
        onClick={() => onFeedback("up")}
      >
        <ThumbsUpIcon size={16} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        aria-label="Bad response"
        aria-pressed={feedback === "down"}
        onClick={() => onFeedback("down")}
      >
        <ThumbsDownIcon size={16} strokeWidth={1.8} />
      </button>
      {canRegenerate && (
        <button
          type="button"
          aria-label="Regenerate response"
          onClick={onRegenerate}
        >
          <RegenerateIcon size={16} strokeWidth={1.8} />
        </button>
      )}
    </div>
  );
}
