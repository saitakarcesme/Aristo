import assert from "node:assert/strict";
import test from "node:test";
import { titleFromPrompt } from "../app/lib/title.ts";

test("uses the prompt as a compact local chat title", () => {
  assert.equal(titleFromPrompt("  Hello   local world  "), "Hello local world");
  assert.equal(titleFromPrompt("   "), "New chat");
});

test("truncates long titles without losing the ellipsis", () => {
  const title = titleFromPrompt("x".repeat(100));
  assert.equal(title.length, 42);
  assert.equal(title.endsWith("…"), true);
});
