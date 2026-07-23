"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  CheckIcon,
  CopyIcon,
  DownloadIcon,
  LinkIcon,
  MoreIcon,
  RegenerateIcon,
  ShareIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "../icons";
import { useClickOutside } from "../hooks/use-click-outside";
import {
  conversationUrl,
  downloadMarkdown,
  shareLocalContent,
  writeClipboardText,
} from "../lib/share";
import type { Conversation, MessageFeedback } from "../lib/types";

type MessageActionsProps = {
  content: string;
  messageId: string;
  conversation: Conversation;
  feedback: MessageFeedback;
  canRegenerate: boolean;
  onFeedback: (feedback: MessageFeedback) => void;
  onRegenerate: () => void;
  onNotice: (message: string) => void;
};

export function MessageActions({
  content,
  messageId,
  conversation,
  feedback,
  canRegenerate,
  onFeedback,
  onRegenerate,
  onNotice,
}: MessageActionsProps) {
  const [copied, setCopied] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const copiedTimerRef = useRef<number | null>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useClickOutside(menuContainerRef, menuOpen, closeMenu);

  useEffect(() => {
    if (!menuOpen) return;
    queueMicrotask(() => {
      menuRef.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
        ?.focus();
    });
  }, [menuOpen]);

  useEffect(
    () => () => {
      if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    },
    [],
  );

  const markCopied = () => {
    setCopied(true);
    if (copiedTimerRef.current) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => setCopied(false), 1_500);
  };

  const copy = async () => {
    try {
      await writeClipboardText(content);
      markCopied();
    } catch {
      onNotice("The response could not be copied.");
    }
  };

  const responseUrl = () =>
    conversationUrl(window.location.origin, conversation.id, messageId);

  const shareResponse = async () => {
    try {
      const outcome = await shareLocalContent({
        title: conversation.title,
        text: content,
        url: responseUrl(),
      });
      if (outcome === "shared") onNotice("Response shared.");
      if (outcome === "copied") onNotice("Response and link copied.");
    } catch {
      onNotice("The response could not be shared.");
    }
  };

  const copyMarkdown = async () => {
    try {
      await writeClipboardText(content);
      closeMenu();
      onNotice("Response copied as Markdown.");
    } catch {
      onNotice("The response could not be copied.");
    }
  };

  const copyLink = async () => {
    try {
      await writeClipboardText(responseUrl());
      closeMenu();
      onNotice("Response link copied.");
    } catch {
      onNotice("The response link could not be copied.");
    }
  };

  const downloadResponse = () => {
    downloadMarkdown(`${conversation.title}-response`, content);
    closeMenu();
    onNotice("Markdown response downloaded.");
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ??
        [],
    );
    if (!items.length) return;
    const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);

    if (event.key === "Escape") {
      event.preventDefault();
      closeMenu();
      menuTriggerRef.current?.focus();
      return;
    }
    if (event.key === "Tab") {
      closeMenu();
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      items[event.key === "Home" ? 0 : items.length - 1]?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const direction = event.key === "ArrowDown" ? 1 : -1;
    const nextIndex =
      currentIndex < 0
        ? direction > 0
          ? 0
          : items.length - 1
        : (currentIndex + direction + items.length) % items.length;
    items[nextIndex]?.focus();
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
      <button
        type="button"
        aria-label="Share response"
        onClick={() => void shareResponse()}
      >
        <ShareIcon size={16} strokeWidth={1.8} />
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
      <div className="message-more-wrap" ref={menuContainerRef}>
        <button
          ref={menuTriggerRef}
          type="button"
          aria-label="More response actions"
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((current) => !current)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            setMenuOpen(true);
          }}
        >
          <MoreIcon size={16} strokeWidth={1.8} />
        </button>
        {menuOpen ? (
          <div
            ref={menuRef}
            className="message-actions-menu"
            role="menu"
            aria-label="More response actions"
            onKeyDown={handleMenuKeyDown}
          >
            <button type="button" role="menuitem" onClick={() => void copyMarkdown()}>
              <CopyIcon size={17} strokeWidth={1.8} />
              <span>Copy as Markdown</span>
            </button>
            <button type="button" role="menuitem" onClick={downloadResponse}>
              <DownloadIcon size={17} strokeWidth={1.8} />
              <span>Download response</span>
            </button>
            <button type="button" role="menuitem" onClick={() => void copyLink()}>
              <LinkIcon size={17} strokeWidth={1.8} />
              <span>Copy link</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
