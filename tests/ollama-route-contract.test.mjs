import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("the same-origin route discovers every model and streams visible content", async () => {
  const source = await readProjectFile("app/api/ollama/route.ts");
  assert.match(source, /\/api\/tags/);
  assert.match(source, /\/api\/chat/);
  assert.match(source, /stream:\s*true/);
  assert.match(source, /think:\s*false/);
  assert.match(source, /ReasoningStreamFilter/);
  assert.match(source, /models\.sort/);
  assert.doesNotMatch(source, /models\.slice\(/);
});
