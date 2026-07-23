import assert from "node:assert/strict";
import test from "node:test";
import {
  formatBytes,
  formatConversationDate,
  formatModelMeta,
} from "../app/lib/format.ts";

test("formats model metadata without changing its model name", () => {
  const model = {
    id: "local:qwen3.6-27b-iq3m:latest",
    name: "qwen3.6-27b-iq3m:latest",
    model: "qwen3.6-27b-iq3m:latest",
    backendId: "local",
    backendLabel: "Local Ollama",
    size: 14 * 1024 ** 3,
    details: { parameter_size: "27B", quantization_level: "IQ3_M" },
  };
  assert.equal(formatBytes(model.size), "14 GB");
  assert.equal(formatModelMeta(model), "27B · IQ3_M · 14 GB");
  assert.equal(model.name, "qwen3.6-27b-iq3m:latest");
});

test("labels recent conversations predictably", () => {
  const now = 1_000_000_000;
  assert.equal(formatConversationDate(now - 1_000, now), "Today");
  assert.equal(formatConversationDate(now - 90_000_000, now), "Yesterday");
});
