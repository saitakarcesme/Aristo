import assert from "node:assert/strict";
import test from "node:test";
import { readSourceTree } from "./helpers/source-tree.mjs";

test("removed guest and extra-product surfaces do not ship", async () => {
  const source = (await readSourceTree()).map((file) => file.source).join("\n");
  for (const forbidden of [
    "See plans",
    "Log in",
    "Sign up",
    "Deep research",
    "Create an image",
    "Plugins",
    "Settings",
  ]) {
    assert.equal(source.includes(forbidden), false, `${forbidden} must be absent`);
  }
});
