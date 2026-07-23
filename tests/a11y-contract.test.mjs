import assert from "node:assert/strict";
import test from "node:test";
import { readSourceTree } from "./helpers/source-tree.mjs";

test("core chat controls retain accessible names and keyboard affordances", async () => {
  const source = (await readSourceTree("app"))
    .map((file) => file.source)
    .join("\n");
  for (const label of [
    'aria-label="New chat"',
    'aria-label="Chat with CheapGPT"',
    'aria-label="Open sidebar"',
    'aria-label="Send prompt"',
    'aria-label="Stop generating"',
  ]) {
    assert.match(source, new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
  assert.match(source, /event\.nativeEvent\.isComposing/);
  assert.match(source, /useFocusTrap/);
  assert.match(source, /aria-modal="true"/);
  assert.match(source, /aria-live="polite"/);
  assert.match(source, /inertSelector/);
});
