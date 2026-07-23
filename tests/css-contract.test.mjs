import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("measured desktop layout tokens stay aligned with the live reference", async () => {
  const source = await readProjectFile("app/styles/tokens.css");
  assert.match(source, /--sidebar-width:\s*260px/);
  assert.match(source, /--header-height:\s*52px/);
  assert.match(source, /--thread-width:\s*768px/);
  assert.match(source, /--composer-height:\s*52px/);
  assert.match(source, /--composer-radius:\s*28px/);
  assert.match(source, /--user-bubble:\s*#ececec/i);
});
