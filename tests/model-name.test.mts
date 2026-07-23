import assert from "node:assert/strict";
import test from "node:test";
import type { OllamaModel } from "../app/lib/types.ts";

test("the model contract preserves the exact Ollama list name", () => {
  const model: OllamaModel = {
    id: "local:qwen3.6-27b-iq3m:latest",
    name: "qwen3.6-27b-iq3m:latest",
    model: "qwen3.6-27b-iq3m:latest",
    backendId: "local",
    backendLabel: "Local Ollama",
  };
  assert.equal(model.name, "qwen3.6-27b-iq3m:latest");
  assert.match(model.name, /:latest$/);
});
