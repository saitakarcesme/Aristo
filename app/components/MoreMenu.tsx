"use client";

import {
  useCallback,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";
import {
  SidebarLibraryIcon,
  SidebarPluginsIcon,
  SidebarProjectsIcon,
} from "../icons";

type MoreMenuProps = {
  open: boolean;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onImages: () => void;
  onGpts: () => void;
  onSites: () => void;
};

export function MoreMenu({
  open,
  triggerRef,
  onClose,
  onImages,
  onGpts,
  onSites,
}: MoreMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => onClose(), [onClose]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        triggerRef.current?.focus();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        !menuRef.current?.contains(target) &&
        !triggerRef.current?.contains(target)
      ) {
        close();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    queueMicrotask(() =>
      menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus(),
    );
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [close, onClose, open, triggerRef]);

  if (!open) return null;

  const activate = (callback: () => void) => {
    onClose();
    callback();
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Tab") {
      onClose();
      return;
    }
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]',
      ) ?? [],
    );
    if (!items.length) return;
    const currentIndex = Math.max(0, items.indexOf(document.activeElement as HTMLButtonElement));
    let nextIndex: number | null = null;
    if (event.key === "ArrowDown") {
      nextIndex = (currentIndex + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    items[nextIndex]?.focus();
  };

  return (
    <div
      ref={menuRef}
      className="sidebar-more-menu"
      role="menu"
      aria-label="More"
      onKeyDown={handleMenuKeyDown}
    >
      <button type="button" role="menuitem" onClick={() => activate(onImages)}>
        <SidebarLibraryIcon size={20} />
        <span>Images</span>
      </button>
      <button type="button" role="menuitem" onClick={() => activate(onGpts)}>
        <SidebarPluginsIcon size={20} />
        <span>GPTs</span>
      </button>
      <button type="button" role="menuitem" onClick={() => activate(onSites)}>
        <SidebarProjectsIcon size={20} />
        <span>Sites</span>
        <span className="sidebar-more-menu__badge">New</span>
      </button>
    </div>
  );
}
