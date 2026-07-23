"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");
const activeTraps: symbol[] = [];

function focusableElements(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (element) =>
      !element.hasAttribute("hidden") &&
      element.getAttribute("aria-hidden") !== "true" &&
      element.getClientRects().length > 0,
  );
}

type FocusTrapOptions = {
  active: boolean;
  containerRef: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  restoreFocusRef?: RefObject<HTMLElement | null>;
  inertSelector: string;
  onEscape: () => void;
};

export function useFocusTrap({
  active,
  containerRef,
  initialFocusRef,
  restoreFocusRef,
  inertSelector,
  onEscape,
}: FocusTrapOptions) {
  const escapeRef = useRef(onEscape);

  useEffect(() => {
    escapeRef.current = onEscape;
  }, [onEscape]);

  useEffect(() => {
    if (!active) return;

    const container = containerRef.current;
    if (!container) return;
    const trapToken = Symbol("focus-trap");
    activeTraps.push(trapToken);

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const restoreFocus = restoreFocusRef?.current ?? null;
    const inertTarget = document.querySelector<HTMLElement>(inertSelector);
    const alreadyInert = inertTarget?.hasAttribute("inert") ?? false;
    inertTarget?.setAttribute("inert", "");

    queueMicrotask(() => {
      const initial =
        initialFocusRef?.current ??
        container.querySelector<HTMLElement>("[data-initial-focus]") ??
        focusableElements(container)[0] ??
        container;
      initial.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (activeTraps.at(-1) !== trapToken) return;

      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        escapeRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const focusable = focusableElements(container);
      if (!focusable.length) {
        event.preventDefault();
        container.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable.at(-1)!;
      const current = document.activeElement;
      if (
        event.shiftKey &&
        (current === first || !container.contains(current))
      ) {
        event.preventDefault();
        last.focus();
      } else if (
        !event.shiftKey &&
        (current === last || !container.contains(current))
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      const trapIndex = activeTraps.lastIndexOf(trapToken);
      if (trapIndex >= 0) activeTraps.splice(trapIndex, 1);
      if (!alreadyInert) inertTarget?.removeAttribute("inert");
      queueMicrotask(() => {
        const returnTarget = restoreFocus?.isConnected
          ? restoreFocus
          : previousFocus?.isConnected
            ? previousFocus
            : null;
        if (returnTarget?.isConnected) returnTarget.focus();
      });
    };
  }, [
    active,
    containerRef,
    inertSelector,
    initialFocusRef,
    restoreFocusRef,
  ]);
}
