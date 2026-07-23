import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("device-local persistence is namespaced and versioned", async () => {
  const constants = await readProjectFile("app/lib/constants.ts");
  const storage = await readProjectFile("app/lib/storage.ts");
  assert.match(constants, /aristo\.chat\.v1/);
  assert.match(constants, /ARISTO_STORAGE_VERSION = 1/);
  assert.match(storage, /JSON\.parse/);
  assert.match(storage, /try \{/);
  assert.match(storage, /streaming.*stopped/s);
});
