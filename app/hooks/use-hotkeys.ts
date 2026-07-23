"use client";

import { useEffect } from "react";

type HotkeyOptions = {
  onNewChat: () => void;
  onToggleSidebar: () => void;
};

export function useHotkeys({
  onNewChat,
  onToggleSidebar,
}: HotkeyOptions) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!event.ctrlKey || !event.shiftKey) return;
      if (event.key.toLowerCase() === "o") {
        event.preventDefault();
        onNewChat();
      }
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        onToggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onNewChat, onToggleSidebar]);
}
