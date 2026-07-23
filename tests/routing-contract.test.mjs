import assert from "node:assert/strict";
import test from "node:test";
import { access } from "node:fs/promises";
import path from "node:path";
import { projectRoot, readProjectFile } from "./helpers/source-tree.mjs";

test("new chat and local conversation URLs share the CheapGPT shell", async () => {
  await access(path.join(projectRoot, "app/[...path]/page.tsx"));
  const route = await readProjectFile("app/[...path]/page.tsx");
  const storageHook = await readProjectFile(
    "app/hooks/use-local-conversations.ts",
  );
  assert.match(route, /CheapGPTApp/);
  assert.match(storageHook, /\/c\//);
  assert.match(storageHook, /\/profile/);
  assert.match(storageHook, /activeView/);
  assert.match(storageHook, /history\.pushState/);
});
