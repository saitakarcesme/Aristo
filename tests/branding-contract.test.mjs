import assert from "node:assert/strict";
import test from "node:test";
import { readSourceTree } from "./helpers/source-tree.mjs";

test("the visible product is consistently branded as CheapGPT", async () => {
  const files = await readSourceTree();
  const source = files.map((file) => file.source).join("\n");
  const transferReferenceFiles = new Set([
    "app/components/DataTransferDialog.tsx",
    "app/lib/data-transfer.ts",
    "app/lib/plugin-catalog.ts",
  ]);
  const visibleSource = files
    .filter(
      (file) =>
        /\.(?:tsx?|jsx?)$/.test(file.path) &&
        !transferReferenceFiles.has(file.path),
    )
    .map((file) => file.source)
    .join("\n");
  assert.match(source, /CheapGPT/);
  assert.match(
    files.find(
      (file) => file.path === "app/components/DataTransferDialog.tsx",
    )?.source ?? "",
    /ChatGPT export/,
  );
  assert.doesNotMatch(source, new RegExp(`\\b${"Ari"}${"sto"}\\b`, "i"));
  assert.doesNotMatch(visibleSource, /\bChatGPT\b|\bOpenAI\b/);
  assert.doesNotMatch(visibleSource, /Chat with ChatGPT|Ask ChatGPT/);
});
