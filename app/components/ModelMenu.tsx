"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, RefObject } from "react";
import { CheckIcon, ChevronIcon, CpuIcon, RegenerateIcon } from "../icons";
import { formatModelMeta } from "../lib/format";
import { INTELLIGENCE_OPTIONS } from "../lib/intelligence";
import type { IntelligenceLevel, OllamaModel } from "../lib/types";
import { StatusDot } from "./StatusDot";

export type ModelMenuInitialFocus = "selected" | "first" | "last";

type ModelMenuProps = {
  id: string;
  initialFocus: ModelMenuInitialFocus;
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
  onRequestClose: () => void;
};

type MenuItemRef = HTMLButtonElement | null;

function focusMenuItem(
  refs: RefObject<MenuItemRef[]>,
  startIndex: number,
  direction: 1 | -1,
  itemCount: number,
  onActiveIndexChange: (index: number) => void,
) {
  for (let offset = 0; offset < itemCount; offset += 1) {
    const candidate = startIndex + offset * direction;
    const index = ((candidate % itemCount) + itemCount) % itemCount;
    const item = refs.current[index];
    if (item && !item.disabled) {
      onActiveIndexChange(index);
      item.focus();
      return;
    }
  }
}

export function ModelMenu({
  id,
  initialFocus,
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
  onRequestClose,
}: ModelMenuProps) {
  const [modelsOpen, setModelsOpen] = useState(false);
  const selectedIntelligenceIndex = Math.max(
    0,
    INTELLIGENCE_OPTIONS.findIndex(
      (option) => option.level === intelligenceLevel,
    ),
  );
  const initialPrimaryIndex =
    initialFocus === "first"
      ? 0
      : initialFocus === "last"
        ? INTELLIGENCE_OPTIONS.length
        : selectedIntelligenceIndex;
  const [primaryActiveIndex, setPrimaryActiveIndex] =
    useState(initialPrimaryIndex);
  const [explicitActiveIndex, setExplicitActiveIndex] = useState(0);
  const primaryItemRefs = useRef<MenuItemRef[]>([]);
  const explicitItemRefs = useRef<MenuItemRef[]>([]);
  const modelRowIndex = INTELLIGENCE_OPTIONS.length;
  const explicitModelLabel =
    modelOverride || selectedModel || (loading ? "Loading…" : "Select model");

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setPrimaryActiveIndex(initialPrimaryIndex);
      primaryItemRefs.current[initialPrimaryIndex]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [initialPrimaryIndex]);

  useEffect(() => {
    if (!modelsOpen) return;

    const selectedModelIndex = models.findIndex(
      (model) => model.name === selectedModel,
    );
    const nextIndex =
      selectedModelIndex >= 0 ? selectedModelIndex + 1 : models.length ? 1 : 0;
    const frame = window.requestAnimationFrame(() => {
      setExplicitActiveIndex(nextIndex);
      explicitItemRefs.current[nextIndex]?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [models, modelsOpen, selectedModel]);

  const openModelsMenu = () => {
    setModelsOpen(true);
  };

  const closeModelsMenu = () => {
    setModelsOpen(false);
    setPrimaryActiveIndex(modelRowIndex);
    window.requestAnimationFrame(() =>
      primaryItemRefs.current[modelRowIndex]?.focus(),
    );
  };

  const handlePrimaryKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const itemCount = INTELLIGENCE_OPTIONS.length + 1;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      focusMenuItem(
        primaryItemRefs,
        primaryActiveIndex + direction,
        direction,
        itemCount,
        setPrimaryActiveIndex,
      );
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const direction = event.key === "Home" ? 1 : -1;
      focusMenuItem(
        primaryItemRefs,
        event.key === "Home" ? 0 : itemCount - 1,
        direction,
        itemCount,
        setPrimaryActiveIndex,
      );
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      primaryItemRefs.current[primaryActiveIndex]?.click();
    } else if (
      event.key === "ArrowRight" &&
      primaryActiveIndex === modelRowIndex
    ) {
      event.preventDefault();
      openModelsMenu();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onRequestClose();
    }
  };

  const handleExplicitKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const itemCount = models.length + 2;

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      focusMenuItem(
        explicitItemRefs,
        explicitActiveIndex + direction,
        direction,
        itemCount,
        setExplicitActiveIndex,
      );
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const direction = event.key === "Home" ? 1 : -1;
      focusMenuItem(
        explicitItemRefs,
        event.key === "Home" ? 0 : itemCount - 1,
        direction,
        itemCount,
        setExplicitActiveIndex,
      );
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      explicitItemRefs.current[explicitActiveIndex]?.click();
    } else if (event.key === "ArrowLeft" || event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeModelsMenu();
    }
  };

  return (
    <>
      <div
        id={id}
        className="model-menu model-menu-primary"
        role="menu"
        aria-label="Intelligence"
        onKeyDown={handlePrimaryKeyDown}
      >
        <div className="intelligence-menu-heading">Intelligence</div>

        <div className="intelligence-menu-list">
          {INTELLIGENCE_OPTIONS.map((option, index) => {
            const selected = option.level === intelligenceLevel;
            return (
              <button
                ref={(element) => {
                  primaryItemRefs.current[index] = element;
                }}
                key={option.level}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                tabIndex={primaryActiveIndex === index ? 0 : -1}
                className={`intelligence-menu-item${
                  selected ? " is-selected" : ""
                }`}
                onClick={() => onSelectIntelligence(option.level)}
                onFocus={() => setPrimaryActiveIndex(index)}
              >
                <span>{option.label}</span>
                {selected && <CheckIcon size={16} strokeWidth={1.9} />}
              </button>
            );
          })}
        </div>

        <div className="intelligence-menu-separator" />

        <button
          ref={(element) => {
            primaryItemRefs.current[modelRowIndex] = element;
          }}
          type="button"
          className="intelligence-model-row"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={modelsOpen}
          aria-controls={modelsOpen ? `${id}-models` : undefined}
          tabIndex={primaryActiveIndex === modelRowIndex ? 0 : -1}
          title={explicitModelLabel}
          onClick={() => {
            if (modelsOpen) closeModelsMenu();
            else openModelsMenu();
          }}
          onFocus={() => setPrimaryActiveIndex(modelRowIndex)}
        >
          <span>{explicitModelLabel}</span>
          <ChevronIcon
            size={16}
            strokeWidth={1.9}
            className="points-right"
          />
        </button>
      </div>

      {modelsOpen && (
        <div
          id={`${id}-models`}
          className="model-menu model-menu-explicit"
          role="menu"
          aria-label="Installed Ollama models"
          onKeyDown={handleExplicitKeyDown}
        >
          <div className="model-menu-heading">
            <button
              ref={(element) => {
                explicitItemRefs.current[0] = element;
              }}
              type="button"
              className="model-menu-back"
              role="menuitem"
              tabIndex={explicitActiveIndex === 0 ? 0 : -1}
              aria-label="Back to intelligence"
              onClick={closeModelsMenu}
              onFocus={() => setExplicitActiveIndex(0)}
            >
              <ChevronIcon
                size={16}
                strokeWidth={1.9}
                className="points-left"
              />
            </button>
            <span>Models</span>
            <span className="model-menu-status">
              <StatusDot connected={connected} />
              {connected ? "Connected" : "Offline"}
            </span>
          </div>

          <div className="model-menu-list">
            {models.map((model, index) => {
              const selected = model.name === selectedModel;
              const meta = formatModelMeta(model);
              const menuIndex = index + 1;
              return (
                <button
                  ref={(element) => {
                    explicitItemRefs.current[menuIndex] = element;
                  }}
                  key={model.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={selected}
                  tabIndex={explicitActiveIndex === menuIndex ? 0 : -1}
                  className={`model-menu-item${
                    selected ? " is-selected" : ""
                  }`}
                  onClick={() => onSelectModel(model)}
                  onFocus={() => setExplicitActiveIndex(menuIndex)}
                >
                  <CpuIcon size={17} strokeWidth={1.7} />
                  <span className="model-menu-copy">
                    <span className="model-menu-name">{model.name}</span>
                    {meta && <span className="model-menu-meta">{meta}</span>}
                  </span>
                  {selected && <CheckIcon size={17} strokeWidth={2} />}
                </button>
              );
            })}
          </div>

          {loading && !models.length && (
            <div className="model-menu-message">
              Loading installed models…
            </div>
          )}
          {!loading && !models.length && (
            <div className="model-menu-message">
              <strong>{error || "No Ollama models are installed."}</strong>
              <span>Run Ollama locally, then refresh this list.</span>
            </div>
          )}

          <button
            ref={(element) => {
              explicitItemRefs.current[models.length + 1] = element;
            }}
            type="button"
            className="model-menu-refresh"
            role="menuitem"
            tabIndex={explicitActiveIndex === models.length + 1 ? 0 : -1}
            onClick={onRefresh}
            onFocus={() => setExplicitActiveIndex(models.length + 1)}
            disabled={loading}
          >
            <RegenerateIcon
              size={16}
              strokeWidth={1.8}
              className={loading ? "is-spinning" : ""}
            />
            <span>{loading ? "Refreshing…" : "Refresh models"}</span>
          </button>
        </div>
      )}
    </>
  );
}
