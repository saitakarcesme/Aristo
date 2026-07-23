import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("project upload and actions only use validated persistent bytes", async () => {
  const source = await readProjectFile(
    "app/components/ProjectDetailView.tsx",
  );

  assert.match(source, /planProjectFileStorage\(file\)/);
  assert.match(source, /sanitizeLibraryAssetDataUrl\(/);
  assert.match(source, /libraryAssetDownloadBlob\(asset\)/);
  assert.match(source, /URL\.createObjectURL\(blob\)/);
  assert.doesNotMatch(source, /src=\{asset\.dataUrl\}/);
  assert.doesNotMatch(source, /href=\{assetDownloadUrl\(asset\)\}/);
  assert.doesNotMatch(source, /onAddAsset\([\s\S]*?dataUrl,\s*\}\)/);
});
