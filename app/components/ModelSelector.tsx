"use client";

import { useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useClickOutside } from "../hooks/use-click-outside";
import { ChevronIcon } from "../icons";
import { intelligenceLabel } from "../lib/intelligence";
import type { IntelligenceLevel, OllamaModel } from "../lib/types";
import { ModelMenu, type ModelMenuInitialFocus } from "./ModelMenu";

type ModelSelectorProps = {
  models: OllamaModel[];
  intelligenceLevel: IntelligenceLevel;
  modelOverride: string;
  selectedModel: string;
  connected: boolean;
  loading: boolean;
  error: string;
  onSelectIntelligence: (level: IntelligenceLevel) => void;
  onSelectModel: (model: OllamaModel) => void;
  onRefresh: () => void;
};

export function ModelSelector({
  models,
  intelligenceLevel,
  modelOverride,
  selectedModel,
  connected,
  loading,
  error,
  onSelectIntelligence,
  onSelectModel,
  onRefresh,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const [initialFocus, setInitialFocus] =
    useState<ModelMenuInitialFocus>("selected");
  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useClickOutside(wrapperRef, open, () => setOpen(false));

  const label = intelligenceLabel(intelligenceLevel);

  const openMenu = (focus: ModelMenuInitialFocus) => {
    setInitialFocus(focus);
    onRefresh();
    setOpen(true);
  };

  const closeMenuAndRestoreFocus = () => {
    setOpen(false);
    window.requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (open) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      openMenu("selected");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      openMenu("last");
    }
  };

  return (
    <div className="model-selector" ref={wrapperRef}>
      <button
        ref={triggerRef}
        type="button"
        className="model-selector-trigger"
        aria-label={`Intelligence: ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        title={selectedModel || undefined}
        onClick={() => {
          if (open) setOpen(false);
          else openMenu("selected");
        }}
        onKeyDown={handleTriggerKeyDown}
      >
        <span>{label}</span>
        <ChevronIcon
          size={12}
          strokeWidth={1.8}
          className={open ? "is-open" : ""}
        />
      </button>
      {open && (
        <ModelMenu
          id={menuId}
          initialFocus={initialFocus}
          models={models}
          intelligenceLevel={intelligenceLevel}
          modelOverride={modelOverride}
          selectedModel={selectedModel}
          connected={connected}
          loading={loading}
          error={error}
          onSelectIntelligence={(level) => {
            onSelectIntelligence(level);
            closeMenuAndRestoreFocus();
          }}
          onSelectModel={(model) => {
            onSelectModel(model);
            closeMenuAndRestoreFocus();
          }}
          onRefresh={onRefresh}
          onRequestClose={closeMenuAndRestoreFocus}
        />
      )}
    </div>
  );
}
