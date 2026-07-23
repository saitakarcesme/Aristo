import assert from "node:assert/strict";
import test from "node:test";
import {
  attachmentsAsContext,
  extensionOf,
  isAcceptedTextFile,
  validateAttachmentSelection,
} from "../app/lib/attachments.ts";

test("accepts common text attachments and rejects binaries", () => {
  assert.equal(extensionOf("notes.MD"), ".md");
  assert.equal(isAcceptedTextFile({ name: "notes.md", type: "" }), true);
  assert.equal(
    isAcceptedTextFile({ name: "archive.zip", type: "application/zip" }),
    false,
  );
  assert.match(
    validateAttachmentSelection([
      { name: "archive.zip", type: "application/zip", size: 20 },
    ]) ?? "",
    /not a supported text file/,
  );
});

test("serializes attachment text with explicit file boundaries", () => {
  const context = attachmentsAsContext([
    {
      id: "file-1",
      name: "evidence.txt",
      mimeType: "text/plain",
      size: 5,
      content: "hello",
    },
  ]);
  assert.match(context, /Attached file: evidence\.txt/);
  assert.match(context, /hello/);
});
