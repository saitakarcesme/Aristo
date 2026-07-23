import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("brand and assistant responses render without leading monogram logos", async () => {
  const [brand, assistant, sidebar, messages, responsive] = await Promise.all([
    readProjectFile("app/components/Brand.tsx"),
    readProjectFile("app/components/AssistantMessage.tsx"),
    readProjectFile("app/styles/sidebar.css"),
    readProjectFile("app/styles/messages.css"),
    readProjectFile("app/styles/responsive.css"),
  ]);

  assert.match(brand, />CheapGPT</);
  assert.doesNotMatch(brand, /className="[^"]*mark|>\s*A\s*</);
  assert.doesNotMatch(assistant, /assistant-mark|>\s*A\s*</);
  assert.doesNotMatch(sidebar, /\.(?:cheapgpt|assistant)-mark/);
  assert.doesNotMatch(messages, /\.assistant-mark/);
  assert.match(messages, /\.assistant-turn\s*\{\s*display:\s*block;/s);
  assert.doesNotMatch(
    responsive,
    /\.assistant-turn\s*\{[^}]*grid-template-columns/s,
  );
});

test("browser branding uses the exact current ChatGPT favicon geometry", async () => {
  const [favicon, layout, manifest] = await Promise.all([
    readProjectFile("public/favicon.svg"),
    readProjectFile("app/layout.tsx"),
    readProjectFile("public/manifest.webmanifest"),
  ]);
  const hash = createHash("sha256").update(favicon).digest("hex");

  assert.equal(
    hash,
    "8f2de046d22cfecfe3917cf87ff1ce49a48d79956f6b18be3b37db29148a0aeb",
  );
  assert.match(layout, /\/favicon\.svg\?v=chatgpt-mark/);
  assert.match(manifest, /\/favicon\.svg\?v=chatgpt-mark/);
});
