import assert from "node:assert/strict";
import test from "node:test";
import {
  isOllamaStreamFrame,
  NdjsonFrameDecoder,
} from "../app/lib/ollama-stream.ts";

test("decodes newline-delimited frames split at arbitrary boundaries", () => {
  const decoder = new NdjsonFrameDecoder();
  const frames = [
    ...decoder.push('{"type":"content","content":"Hel'),
    ...decoder.push('lo"}\n{"type":"done","done":true,"model":"qwen",'),
    ...decoder.push(
      '"promptTokens":1,"outputTokens":2,"totalDuration":3}\n',
    ),
    ...decoder.flush(),
  ];
  assert.equal(frames.length, 2);
  assert.deepEqual(frames[0], { type: "content", content: "Hello" });
  assert.equal(frames[1]?.type, "done");
});

test("ignores malformed and unknown frames", () => {
  const decoder = new NdjsonFrameDecoder();
  assert.deepEqual(decoder.push("not-json\n{}\n"), []);
  assert.equal(isOllamaStreamFrame({ type: "content", content: "ok" }), true);
  assert.equal(isOllamaStreamFrame({ type: "content", content: 1 }), false);
  assert.equal(
    isOllamaStreamFrame({
      type: "done",
      done: true,
      model: "qwen",
      promptTokens: -1,
      outputTokens: 2,
      totalDuration: 3,
    }),
    false,
  );
  assert.equal(
    isOllamaStreamFrame({
      type: "done",
      done: true,
      model: "qwen",
      promptTokens: 1,
      outputTokens: 2,
    }),
    false,
  );
});
