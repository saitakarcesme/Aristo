import assert from "node:assert/strict";
import test from "node:test";
import { createId } from "../app/lib/id.ts";

test("creates namespaced unique identifiers", () => {
  const first = createId("chat");
  const second = createId("chat");
  assert.match(first, /^chat-/);
  assert.match(second, /^chat-/);
  assert.notEqual(first, second);
});
