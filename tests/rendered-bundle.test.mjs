import assert from "node:assert/strict";
import test from "node:test";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { projectRoot } from "./helpers/source-tree.mjs";

test("the production client contains CheapGPT and omits legacy research copy", async () => {
  const assetsDirectory = path.join(projectRoot, "dist/client/assets");
  const assets = await readdir(assetsDirectory);
  const scripts = assets.filter((name) => name.endsWith(".js"));
  const source = (
    await Promise.all(
      scripts.map((name) => readFile(path.join(assetsDirectory, name), "utf8")),
    )
  ).join("\n");
  assert.match(source, /Where should we begin\?/);
  assert.match(source, /Ask CheapGPT/);
  assert.doesNotMatch(source, /Local AI as research infrastructure/);
  assert.doesNotMatch(source, /Reasoning<\/summary>/);
});
