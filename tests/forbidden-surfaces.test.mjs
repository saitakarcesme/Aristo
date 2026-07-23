import assert from "node:assert/strict";
import test from "node:test";
import { readSourceTree } from "./helpers/source-tree.mjs";

test("guest and remote account surfaces do not ship", async () => {
  const source = (await readSourceTree()).map((file) => file.source).join("\n");
  for (const forbidden of [
    "See plans",
    "Log in",
    "Sign up",
    "Deep research",
    "Create an image",
    "Settings",
  ]) {
    assert.equal(source.includes(forbidden), false, `${forbidden} must be absent`);
  }
});
