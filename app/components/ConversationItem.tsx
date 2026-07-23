"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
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
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const initialMenuFocusRef = useRef<"first" | "last">("first");

  useEffect(() => {
    if (!menuOpen) return;

    const focusFrame = window.requestAnimationFrame(() => {
      const items = Array.from(
        wrapperRef.current?.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]:not(:disabled)',
        ) ?? [],
      );
      const target =
        initialMenuFocusRef.current === "last"
          ? items.at(-1)
          : items[0];
      target?.focus();
    });
    const handlePointerDown = (event: PointerEvent) => {
      const wrapper = wrapperRef.current;
      if (wrapper && !event.composedPath().includes(wrapper)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [menuOpen]);

  const restoreMenuButtonFocus = () => {
    window.requestAnimationFrame(() => {
      if (menuButtonRef.current?.isConnected) {
        menuButtonRef.current.focus();
      }
    });
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!menuOpen) return;

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setMenuOpen(false);
      restoreMenuButtonFocus();
      return;
    }

    if (event.key === "Tab") {
      setMenuOpen(false);
      return;
    }

    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }

    const items = Array.from(
      wrapperRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? [],
    );
    if (!items.length) return;

    event.preventDefault();
    event.stopPropagation();
    const activeIndex = items.findIndex(
      (item) => item === document.activeElement,
    );
    let nextIndex = 0;
    if (event.key === "ArrowDown") {
      nextIndex = activeIndex < 0 ? 0 : (activeIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex =
        activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }
    items[nextIndex]?.focus();
  };

  const handleMenuButtonKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
  ) => {
    if (
      menuOpen ||
      (event.key !== "ArrowDown" && event.key !== "ArrowUp")
    ) {
      return;
    }
    event.preventDefault();
    initialMenuFocusRef.current =
      event.key === "ArrowUp" ? "last" : "first";
    setMenuOpen(true);
  };

  return (
    <div
      ref={wrapperRef}
      className={`conversation-item${active ? " is-active" : ""}`}
      onKeyDown={handleMenuKeyDown}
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
        ref={menuButtonRef}
        type="button"
        className="conversation-more"
        aria-label={`Open conversation options for ${conversation.title}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onKeyDown={handleMenuButtonKeyDown}
        onClick={() => {
          if (!menuOpen) initialMenuFocusRef.current = "first";
          setMenuOpen((open) => !open);
        }}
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
