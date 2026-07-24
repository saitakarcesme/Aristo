import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("data transfer dialog is prop-driven and keyboard trapped", async () => {
  const source = await readProjectFile(
    "app/components/DataTransferDialog.tsx",
  );
  assert.match(source, /open: boolean/);
  assert.match(source, /conversations: Conversation\[\]/);
  assert.match(source, /workspace: WorkspaceData/);
  assert.match(source, /onImport:/);
  assert.match(source, /onDownload\?/);
  assert.match(source, /useFocusTrap/);
  assert.match(source, /onEscape: onClose/);
  assert.match(source, /aria-modal="true"/);
  assert.match(source, /accept="\.json,\.zip,application\/json,application\/zip"/);
  assert.match(source, /applyDataTransferImport/);
  assert.match(source, /createCheapLCLWorkspaceExportBlob/);
  assert.match(source, /Confirm replace/);
  assert.match(source, /Import limitations/);
  assert.match(source, /preview\.lossWarnings/);
  assert.match(source, /I understand these records or links will not be restored/);
  assert.match(source, /Custom GPTs/);
  assert.match(source, /Replace workspace/);
});

test("data transfer parser keeps full imports and supports native ZIP inflation", async () => {
  const source = await readProjectFile("app/lib/data-transfer.ts");
  assert.doesNotMatch(source, /MAX_CONVERSATIONS|MAX_MESSAGES_PER_CONVERSATION/);
  assert.doesNotMatch(source, /\.slice\(\s*0\s*,\s*(100|500)/);
  assert.match(source, /current_node/);
  assert.match(source, /author\?\.role !== "user"/);
  assert.match(source, /is_visually_hidden_from_conversation/);
  assert.match(source, /DecompressionStream\("deflate-raw"\)/);
  assert.match(source, /stream\.getReader\(\)/);
  assert.match(source, /MAX_TRANSFER_FILE_BYTES/);
  assert.match(source, /MAX_ZIP_COMPRESSION_RATIO/);
  assert.match(source, /stripChatOnlyRelations/);
  assert.match(source, /MAX_CHATGPT_GRAPH_DEPTH/);
  assert.match(source, /source: "chatgpt-import"/);
  assert.match(source, /extract conversations\.json/i);
  assert.match(source, /CHEAPLCL_WORKSPACE_EXPORT_FORMAT/);
  assert.match(source, /serializeCheapLCLWorkspace/);
  assert.match(source, /applyDataTransferImport/);
  assert.match(source, /customGpts/);
});

test("imports use a durable before-image across the two local databases", async () => {
  const app = await readProjectFile("app/CheapLCLApp.tsx");
  const journal = await readProjectFile("app/lib/import-journal.ts");
  const conversationsHook = await readProjectFile(
    "app/hooks/use-local-conversations.ts",
  );
  const workspaceHook = await readProjectFile(
    "app/hooks/use-local-workspace.ts",
  );
  assert.match(app, /runCrashSafeDataImport/);
  assert.match(journal, /Promise\.allSettled/);
  assert.match(journal, /recoverInterruptedDataImport/);
  assert.match(conversationsHook, /recoverInterruptedDataImport/);
  assert.match(workspaceHook, /recoverInterruptedDataImport/);
});
