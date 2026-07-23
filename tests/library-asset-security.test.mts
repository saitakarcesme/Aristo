import assert from "node:assert/strict";
import test from "node:test";
import {
  libraryAssetDownloadBlob,
  sanitizeLibraryAssetDataUrl,
} from "../app/lib/library-asset-security.ts";
import type { LibraryAsset } from "../app/lib/workspace-types.ts";

function asset(changes: Partial<LibraryAsset> = {}): LibraryAsset {
  return {
    id: "asset-one",
    name: "pixel.png",
    kind: "image",
    mimeType: "image/png",
    size: 1,
    createdAt: 1,
    updatedAt: 1,
    dataUrl: "data:image/png;base64,AA==",
    ...changes,
  };
}

test("creates downloads only from validated local asset bytes", async () => {
  const safe = asset();
  assert.equal(
    sanitizeLibraryAssetDataUrl(safe),
    "data:image/png;base64,AA==",
  );
  const blob = libraryAssetDownloadBlob(safe);
  assert.ok(blob);
  assert.equal(blob.type, "image/png");
  assert.deepEqual(
    Array.from(new Uint8Array(await blob.arrayBuffer())),
    [0],
  );

  assert.equal(
    libraryAssetDownloadBlob(
      asset({ dataUrl: "javascript:alert(document.domain)" }),
    ),
    null,
  );
  assert.equal(
    libraryAssetDownloadBlob(
      asset({
        mimeType: "image/svg+xml",
        dataUrl:
          "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
        size: 30,
      }),
    ),
    null,
  );
});

test("text document downloads are inert text/plain blobs", async () => {
  const blob = libraryAssetDownloadBlob(
    asset({
      name: "notes.html",
      kind: "document",
      mimeType: "text/html",
      size: 25,
      dataUrl: undefined,
      content: "<script>alert(1)</script>",
    }),
  );
  assert.ok(blob);
  assert.equal(blob.type, "text/plain;charset=utf-8");
  assert.equal(await blob.text(), "<script>alert(1)</script>");
});
