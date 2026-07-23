"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { useFocusTrap } from "../hooks/use-focus-trap";
import { CloseIcon, SidebarRecentsIcon } from "../icons";
import { searchConversations } from "../lib/chat-search";
import type { Conversation } from "../lib/types";

type SearchDialogProps = {
  open: boolean;
  conversations: Conversation[];
  onClose: () => void;
  onSelect: (conversationId: string) => void;
};

export function SearchDialog({
  open,
  conversations,
  onClose,
  onSelect,
}: SearchDialogProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const listId = useId();
  const results = useMemo(
    () => searchConversations(conversations, query),
    [conversations, query],
  );
  const hasQuery = Boolean(query.trim());
  const resolvedActiveIndex = results.length
    ? Math.min(activeIndex, results.length - 1)
    : 0;

  useFocusTrap({
    active: open,
    containerRef: dialogRef,
    initialFocusRef: inputRef,
    inertSelector: ".cheapgpt-shell",
    onEscape: onClose,
  });

  useEffect(() => {
    if (!open || !results.length) return;
    resultRefs.current[resolvedActiveIndex]?.scrollIntoView({
      block: "nearest",
    });
  }, [open, resolvedActiveIndex, results.length]);

  const activateResult = (index: number) => {
    const result = results[index];
    if (!result) return;
    onClose();
    onSelect(result.conversation.id);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) =>
        results.length
          ? (Math.min(current, results.length - 1) + 1) % results.length
          : 0,
      );
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) =>
        results.length
          ? (Math.min(current, results.length - 1) -
              1 +
              results.length) %
            results.length
          : 0,
      );
      return;
    }
    if (event.key === "Home" && results.length) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }
    if (event.key === "End" && results.length) {
      event.preventDefault();
      setActiveIndex(results.length - 1);
      return;
    }
    if (event.key === "Enter" && results.length) {
      event.preventDefault();
      activateResult(resolvedActiveIndex);
    }
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      className="search-dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="search-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Search chats"
      >
        <div className="search-dialog__header">
          <input
            ref={inputRef}
            type="search"
            role="combobox"
            value={query}
            placeholder="Search..."
            aria-label="Search chats"
            aria-autocomplete="list"
            aria-controls={listId}
            aria-expanded="true"
            aria-activedescendant={
              results.length
                ? `${listId}-option-${resolvedActiveIndex}`
                : undefined
            }
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
          />
          <button
            type="button"
            className="search-dialog__close"
            aria-label="Close search"
            onClick={onClose}
          >
            <CloseIcon size={20} strokeWidth={1.8} />
          </button>
        </div>

        <div className="search-dialog__body">
          <h2>{hasQuery ? "Chats" : "Recent chats"}</h2>
          {results.length ? (
            <div
              id={listId}
              className="search-dialog__results"
              role="listbox"
              aria-label={hasQuery ? "Search results" : "Recent chats"}
            >
              {results.map(({ conversation, snippet }, index) => (
                <button
                  ref={(node) => {
                    resultRefs.current[index] = node;
                  }}
                  id={`${listId}-option-${index}`}
                  type="button"
                  role="option"
                  tabIndex={-1}
                  className={`search-dialog__result${
                    index === resolvedActiveIndex ? " is-active" : ""
                  }`}
                  aria-selected={index === resolvedActiveIndex}
                  key={conversation.id}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => activateResult(index)}
                >
                  <SidebarRecentsIcon size={20} />
                  <span className="search-dialog__result-copy">
                    <span className="search-dialog__result-title">
                      {conversation.title}
                    </span>
                    {snippet && (
                      <span className="search-dialog__result-snippet">
                        {snippet}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="search-dialog__empty">No matching chats</p>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
