"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from "react";
import { MenuIcon, MoreIcon, RenameIcon, ShareIcon, TrashIcon } from "../icons";
import { useClickOutside } from "../hooks/use-click-outside";
import { conversationUrl, shareLocalContent } from "../lib/share";
import type { Conversation } from "../lib/types";
import { ConfirmDialog } from "./ConfirmDialog";
import { RenameDialog } from "./RenameDialog";

type HeaderProps = {
  mobileMenuButtonRef: RefObject<HTMLButtonElement | null>;
  conversation: Conversation | null;
  onOpenMobile: () => void;
  onRenameConversation: (conversationId: string, title: string) => void;
  onDeleteConversation: (conversationId: string) => void;
  onNotice: (message: string) => void;
};

export function Header({
  mobileMenuButtonRef,
  conversation,
  onOpenMobile,
  onRenameConversation,
  onDeleteConversation,
  onNotice,
}: HeaderProps) {
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(null);
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuOpen = Boolean(
    conversation && menuOpenFor === conversation.id,
  );
  const closeMenu = useCallback(() => setMenuOpenFor(null), []);

  useClickOutside(menuContainerRef, menuOpen, closeMenu);

  useEffect(() => {
    if (!menuOpen) return;
    queueMicrotask(() => {
      menuRef.current
        ?.querySelector<HTMLButtonElement>('[role="menuitem"]')
        ?.focus();
    });
  }, [menuOpen]);

  const shareConversation = async () => {
    if (!conversation) return;
    try {
      const outcome = await shareLocalContent({
        title: conversation.title,
        url: conversationUrl(window.location.origin, conversation.id),
      });
      if (outcome === "shared") onNotice("Chat shared.");
      if (outcome === "copied") onNotice("Chat link copied.");
    } catch {
      onNotice("The chat link could not be copied.");
    }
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
    <>
      <header className="app-header">
        <button
          ref={mobileMenuButtonRef}
          type="button"
          className="mobile-menu-button"
          aria-label="Open sidebar"
          onClick={onOpenMobile}
        >
          <MenuIcon size={22} strokeWidth={1.8} />
        </button>
        <span className="header-brand-mobile" aria-hidden="true">
          CheapLCL
        </span>

        {conversation ? (
          <div
            className="desktop-chat-actions"
            role="group"
            aria-label="Chat actions"
          >
            <button
              type="button"
              className="header-share-button"
              aria-label="Share chat"
              onClick={() => void shareConversation()}
            >
              <ShareIcon size={17} strokeWidth={1.8} />
              <span>Share</span>
            </button>
            <div className="header-more-wrap" ref={menuContainerRef}>
              <button
                ref={menuTriggerRef}
                type="button"
                className="header-more-button"
                aria-label="More chat actions"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() =>
                  setMenuOpenFor((current) =>
                    current === conversation.id ? null : conversation.id,
                  )
                }
                onKeyDown={(event) => {
                  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                  event.preventDefault();
                  setMenuOpenFor(conversation.id);
                }}
              >
                <MoreIcon size={20} strokeWidth={1.8} />
              </button>
              {menuOpen ? (
                <div
                  ref={menuRef}
                  className="header-chat-menu"
                  role="menu"
                  aria-label={`${conversation.title} actions`}
                  onKeyDown={handleMenuKeyDown}
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      closeMenu();
                      setRenameTarget(conversation);
                    }}
                  >
                    <RenameIcon size={17} strokeWidth={1.8} />
                    <span>Rename</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="danger-menu-item"
                    onClick={() => {
                      closeMenu();
                      setDeleteTarget(conversation);
                    }}
                  >
                    <TrashIcon size={17} strokeWidth={1.8} />
                    <span>Delete</span>
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </header>

      <RenameDialog
        conversation={renameTarget}
        restoreFocusRef={menuTriggerRef}
        onCancel={() => setRenameTarget(null)}
        onConfirm={(title) => {
          if (renameTarget) onRenameConversation(renameTarget.id, title);
          setRenameTarget(null);
        }}
      />
      <ConfirmDialog
        conversation={deleteTarget}
        restoreFocusRef={menuTriggerRef}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteConversation(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </>
  );
}
