import type { IntelligenceLevel, OllamaModel } from "./types";

export type IntelligenceOption = {
  level: IntelligenceLevel;
  label: string;
  model: string;
};

export const INTELLIGENCE_OPTIONS: readonly IntelligenceOption[] = [
  { level: "instant", label: "Instant", model: "aya-expanse:8b" },
  { level: "medium", label: "Medium", model: "ministral-3:14b" },
  { level: "high", label: "High", model: "gpt-oss:20b" },
  { level: "extra-high", label: "Extra High", model: "qwen3.5:27b" },
  { level: "pro", label: "Pro", model: "qwen3.6:27b" },
] as const;

export function intelligenceLabel(level: IntelligenceLevel) {
  return (
    INTELLIGENCE_OPTIONS.find((option) => option.level === level)?.label ??
    "Instant"
  );
}

export function resolveIntelligenceModel(
  models: OllamaModel[],
  level: IntelligenceLevel,
): OllamaModel | null {
  const modelName = INTELLIGENCE_OPTIONS.find(
    (option) => option.level === level,
  )?.model;

  const exact = models.find((model) => model.name === modelName);
  if (exact) return exact;

  const selectedIndex = INTELLIGENCE_OPTIONS.findIndex(
    (option) => option.level === level,
  );
  const fallbackOrder = [
    ...INTELLIGENCE_OPTIONS.slice(0, selectedIndex + 1).reverse(),
    ...INTELLIGENCE_OPTIONS.slice(selectedIndex + 1),
  ];
  for (const option of fallbackOrder) {
    const fallback = models.find((model) => model.name === option.model);
    if (fallback) return fallback;
  }
  return models[0] ?? null;
}
