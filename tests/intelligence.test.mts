import assert from "node:assert/strict";
import test from "node:test";
import {
  INTELLIGENCE_OPTIONS,
  resolveIntelligenceModel,
} from "../app/lib/intelligence.ts";
import type { OllamaModel } from "../app/lib/types.ts";

function model(name: string): OllamaModel {
  return {
    id: name,
    name,
    model: name,
    backendId: "local",
    backendLabel: "Local Ollama",
  };
}

test("maps the five intelligence levels to the intended 3090 models", () => {
  assert.deepEqual(
    INTELLIGENCE_OPTIONS.map(({ level, model: modelName }) => [
      level,
      modelName,
    ]),
    [
      ["instant", "aya-expanse:8b"],
      ["medium", "ministral-3:14b"],
      ["high", "gpt-oss:20b"],
      ["extra-high", "qwen3.5:27b"],
      ["pro", "qwen3.6:27b"],
    ],
  );
});

test("resolves an exact tier and degrades deterministically when unavailable", () => {
  const installed = [
    model("aya-expanse:8b"),
    model("gpt-oss:20b"),
    model("qwen3.6:27b"),
  ];
  assert.equal(
    resolveIntelligenceModel(installed, "pro")?.name,
    "qwen3.6:27b",
  );
  assert.equal(
    resolveIntelligenceModel(installed, "extra-high")?.name,
    "gpt-oss:20b",
  );
  assert.equal(resolveIntelligenceModel([], "instant"), null);
});
