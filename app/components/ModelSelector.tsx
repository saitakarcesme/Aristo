"use client";

import { useEffect, useRef, useState } from "react";
import { useClickOutside } from "../hooks/use-click-outside";
import { ChevronIcon } from "../icons";
import type { OllamaModel } from "../lib/types";
import { ModelMenu } from "./ModelMenu";

type ModelSelectorProps = {
  models: OllamaModel[];
  selectedModel: string;
  connected: boolean;
  loading: boolean;
  error: string;
  onSelect: (model: OllamaModel) => void;
  onRefresh: () => void;
};

export function ModelSelector({
  models,
  selectedModel,
  connected,
  loading,
  error,
  onSelect,
  onRefresh,
}: ModelSelectorProps) {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  useClickOutside(wrapperRef, open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const label = selectedModel || (loading ? "Loading…" : "Select model");

  return (
    <div className="model-selector" ref={wrapperRef}>
      <button
        type="button"
        className="model-selector-trigger"
        aria-label={`Model: ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title={selectedModel || undefined}
        onClick={() => {
          setOpen((current) => {
            if (!current) onRefresh();
            return !current;
          });
        }}
      >
        <span>{label}</span>
        <ChevronIcon
          size={15}
          strokeWidth={1.8}
          className={open ? "is-open" : ""}
        />
      </button>
      {open && (
        <ModelMenu
          models={models}
          selectedModel={selectedModel}
          connected={connected}
          loading={loading}
          error={error}
          onSelect={(model) => {
            onSelect(model);
            setOpen(false);
          }}
          onRefresh={onRefresh}
        />
      )}
    </div>
  );
}
