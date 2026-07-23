"use client";

import { useEffect, useRef, useState } from "react";
import { useClickOutside } from "../hooks/use-click-outside";
import { MoreIcon } from "../icons";
import type { Conversation } from "../lib/types";
import { ConversationMenu } from "./ConversationMenu";

type ConversationItemProps = {
  conversation: Conversation;
  active: boolean;
  onSelect: () => void;
  onRename: () => void;
  onDelete: () => void;
};

export function ConversationItem({
  conversation,
  active,
  onSelect,
  onRename,
  onDelete,
}: ConversationItemProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  useClickOutside(wrapperRef, menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  return (
    <div
      ref={wrapperRef}
      className={`conversation-item${active ? " is-active" : ""}`}
    >
      <button
        type="button"
        className="conversation-link"
        onClick={onSelect}
        aria-current={active ? "page" : undefined}
        title={conversation.title}
      >
        <span>{conversation.title}</span>
      </button>
      <button
        type="button"
        className="conversation-more"
        aria-label={`Open conversation options for ${conversation.title}`}
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <MoreIcon size={18} strokeWidth={1.9} />
      </button>
      {menuOpen && (
        <ConversationMenu
          title={conversation.title}
          onRename={() => {
            setMenuOpen(false);
            onRename();
          }}
          onDelete={() => {
            setMenuOpen(false);
            onDelete();
          }}
        />
      )}
    </div>
  );
}
