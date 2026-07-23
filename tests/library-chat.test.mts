import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_ATTACHMENTS,
  MAX_TOTAL_ATTACHMENT_CHARACTERS,
} from "../app/lib/constants.ts";
import { libraryAssetToTextAttachment } from "../app/lib/library-chat.ts";
import type { LibraryAsset } from "../app/lib/workspace-types.ts";

function asset(changes: Partial<LibraryAsset> = {}): LibraryAsset {
  return {
    id: "asset-one",
    name: "research.md",
    kind: "document",
    mimeType: "text/markdown",
    size: 13,
    createdAt: 100,
    updatedAt: 100,
    content: "# Research",
    ...changes,
  };
}

test("library text assets become real chat attachments", () => {
  const result = libraryAssetToTextAttachment(asset());
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.equal(result.attachment.name, "research.md");
  assert.equal(result.attachment.content, "# Research");
  assert.equal(result.attachment.mimeType, "text/markdown");
  assert.match(result.attachment.id, /^file-/);
});

test("library chat attachment conversion rejects unreadable and oversized context", () => {
  const binary = libraryAssetToTextAttachment(
    asset({
      kind: "image",
      mimeType: "image/png",
      content: undefined,
      dataUrl: "data:image/png;base64,AA==",
    }),
  );
  assert.deepEqual(binary, {
    ok: false,
    error: "research.md is not a text document that this model can read.",
  });

  const full = libraryAssetToTextAttachment(
    asset(),
    Array.from({ length: MAX_ATTACHMENTS }, () => ({ content: "x" })),
  );
  assert.equal(full.ok, false);

  const tooMuchContext = libraryAssetToTextAttachment(
    asset({ content: "xx" }),
    [{ content: "x".repeat(MAX_TOTAL_ATTACHMENT_CHARACTERS - 1) }],
  );
  assert.equal(tooMuchContext.ok, false);
});
