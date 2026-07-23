import assert from "node:assert/strict";
import test from "node:test";
import { readSourceTree } from "./helpers/source-tree.mjs";

test("the visible product is consistently branded as Aristo", async () => {
  const source = (await readSourceTree()).map((file) => file.source).join("\n");
  assert.match(source, /Aristo/);
  assert.doesNotMatch(source, /\bChatGPT\b|\bOpenAI\b/);
  assert.doesNotMatch(source, /Chat with ChatGPT|Ask ChatGPT/);
});
