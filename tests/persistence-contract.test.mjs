import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("device-local persistence is namespaced and versioned", async () => {
  const constants = await readProjectFile("app/lib/constants.ts");
  const storage = await readProjectFile("app/lib/storage.ts");
  assert.match(constants, /cheaplcl\.chat\.v1/);
  assert.match(constants, /CHEAPLCL_STORAGE_VERSION = 1/);
  assert.match(constants, /LEGACY_STORAGE_KEY/);
  assert.match(storage, /savePersistedState\(storage, migrated\)/);
  assert.match(storage, /removeItem\(LEGACY_STORAGE_KEY\)/);
  assert.match(storage, /JSON\.parse/);
  assert.match(storage, /try \{/);
  assert.match(storage, /streaming.*stopped/s);
});
