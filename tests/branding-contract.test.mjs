import assert from "node:assert/strict";
import test from "node:test";
import { readSourceTree } from "./helpers/source-tree.mjs";

test("the visible product is consistently branded as CheapGPT", async () => {
  const source = (await readSourceTree()).map((file) => file.source).join("\n");
  assert.match(source, /CheapGPT/);
  assert.doesNotMatch(source, new RegExp(`\\b${"Ari"}${"sto"}\\b`, "i"));
  assert.doesNotMatch(source, /\bChatGPT\b|\bOpenAI\b/);
  assert.doesNotMatch(source, /Chat with ChatGPT|Ask ChatGPT/);
});
