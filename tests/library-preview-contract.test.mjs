import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("Library items expose an accessible preview, editor, and chat callback", async () => {
  const source = await readProjectFile("app/components/LibraryView.tsx");

  assert.match(source, /type:\s*"preview"/);
  assert.match(source, /onUseInChat\?:\s*\(asset:\s*LibraryAsset\)/);
  assert.match(source, /aria-label=\{`Preview \$\{asset\.name\}`\}/);
  assert.match(source, /workspace-dialog--library-preview/);
  assert.match(source, /aria-modal="true"/);
  assert.match(source, /library-preview-description/);
  assert.match(source, /Edit content/);
  assert.match(source, /Save changes/);
  assert.match(source, /content:\s*noteContent/);
  assert.match(source, /const size = new Blob\(\[noteContent\]\)\.size/);
  assert.match(source, /onUpdateAsset\(currentAsset\.id,\s*\{[\s\S]*?content:\s*noteContent,[\s\S]*?size,/);
  assert.match(source, /<iframe/);
  assert.match(source, /sandbox=""/);
  assert.match(source, /referrerPolicy="no-referrer"/);
  assert.match(source, /libraryAssetDownloadBlob\(asset\)/);
  assert.doesNotMatch(source, /anchor\.href\s*=\s*asset\.dataUrl/);
  assert.match(
    source,
    /asset\.kind === "document"[\s\S]*?typeof asset\.content === "string"[\s\S]*?onUseInChat/,
  );
  assert.match(source, /previewIsEditable && onUseInChat/);
  assert.match(source, /onUseInChat\(previewAsset\)/);
  assert.match(source, /useFocusTrap/);
});

test("CheapGPT attaches readable Library items before returning to chat", async () => {
  const source = await readProjectFile("app/CheapGPTApp.tsx");

  assert.match(source, /libraryAssetToTextAttachment\(asset,\s*attachments\)/);
  assert.match(source, /setAttachments\(\(current\) => \[\.\.\.current,\s*result\.attachment\]\)/);
  assert.match(source, /navigateView\("chat"\)/);
  assert.match(source, /onUseInChat=\{useLibraryAssetInChat\}/);
});
