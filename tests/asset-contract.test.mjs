import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("social metadata matches the generated CheapLCL image dimensions", async () => {
  const [image, layout] = await Promise.all([
    readFile(new URL("../public/og.png", import.meta.url)),
    readProjectFile("app/layout.tsx"),
  ]);

  assert.equal(image.toString("ascii", 1, 4), "PNG");
  assert.equal(image.readUInt32BE(16), 1731);
  assert.equal(image.readUInt32BE(20), 909);
  assert.match(layout, /width:\s*1731/);
  assert.match(layout, /height:\s*909/);
  assert.match(layout, /requestHeaders\.get\("host"\)/);
  assert.doesNotMatch(layout, /metadataBase:\s*new URL\("http:\/\/localhost:3000"\)/);
});
