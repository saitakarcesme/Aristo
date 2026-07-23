import { CheckIcon, CpuIcon, RegenerateIcon } from "../icons";
import { formatModelMeta } from "../lib/format";
import type { OllamaModel } from "../lib/types";
import { StatusDot } from "./StatusDot";

type ModelMenuProps = {
  models: OllamaModel[];
  selectedModel: string;
  connected: boolean;
  loading: boolean;
  error: string;
  onSelect: (model: OllamaModel) => void;
  onRefresh: () => void;
};

export function ModelMenu({
  models,
  selectedModel,
  connected,
  loading,
  error,
  onSelect,
  onRefresh,
}: ModelMenuProps) {
  return (
    <div className="model-menu" role="menu" aria-label="Ollama models">
      <div className="model-menu-heading">
        <span>Ollama models</span>
        <span className="model-menu-status">
          <StatusDot connected={connected} />
          {connected ? "Connected" : "Offline"}
        </span>
      </div>

      <div className="model-menu-list">
        {models.map((model) => {
          const selected = model.name === selectedModel;
          const meta = formatModelMeta(model);
          return (
            <button
              key={model.id}
              type="button"
              role="menuitemradio"
              aria-checked={selected}
              className={`model-menu-item${selected ? " is-selected" : ""}`}
              onClick={() => onSelect(model)}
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
        <div className="model-menu-message">Loading installed models…</div>
      )}
      {!loading && !models.length && (
        <div className="model-menu-message">
          <strong>{error || "No Ollama models are installed."}</strong>
          <span>Run Ollama locally, then refresh this list.</span>
        </div>
      )}

      <button
        type="button"
        className="model-menu-refresh"
        onClick={onRefresh}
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
  );
}
