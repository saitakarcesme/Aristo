import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_PROJECT_TEXT_BYTES,
  planProjectFileStorage,
} from "../app/lib/project-asset-security.ts";

test("project files use the same safe binary MIME allowlist as Library", () => {
  assert.deepEqual(
    planProjectFileStorage({
      name: "photo.png",
      type: "image/png",
      size: 1,
    }),
    { kind: "image", mimeType: "image/png", storage: "data-url" },
  );
  assert.deepEqual(
    planProjectFileStorage({
      name: "brief.pdf",
      type: "application/pdf",
      size: 1,
    }),
    { kind: "document", mimeType: "application/pdf", storage: "data-url" },
  );
  assert.throws(
    () =>
      planProjectFileStorage({
        name: "active.svg",
        type: "image/svg+xml",
        size: 1,
      }),
    /unsupported file format/,
  );
  assert.throws(
    () =>
      planProjectFileStorage({
        name: "archive.zip",
        type: "application/zip",
        size: 1,
      }),
    /unsupported file format/,
  );
});

test("project text files persist as inert content or are rejected before add", () => {
  assert.deepEqual(
    planProjectFileStorage({
      name: "notes.html",
      type: "text/html",
      size: 32,
    }),
    { kind: "document", mimeType: "text/html", storage: "content" },
  );
  assert.deepEqual(
    planProjectFileStorage({
      name: "README.md",
      type: "",
      size: 32,
    }),
    {
      kind: "document",
      mimeType: "application/octet-stream",
      storage: "content",
    },
  );
  assert.throws(
    () =>
      planProjectFileStorage({
        name: "huge.txt",
        type: "text/plain",
        size: MAX_PROJECT_TEXT_BYTES + 1,
      }),
    /2 MB project text limit/,
  );
});
