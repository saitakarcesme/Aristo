import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("the same-origin route discovers every model and streams visible content", async () => {
  const [source, viteConfig, nextConfig] = await Promise.all([
    readProjectFile("app/api/ollama/route.ts"),
    readProjectFile("vite.config.ts"),
    readProjectFile("next.config.ts"),
  ]);
  assert.match(source, /\/api\/tags/);
  assert.match(source, /\/api\/chat/);
  assert.match(source, /stream:\s*true/);
  assert.match(source, /think:\s*false/);
  assert.match(source, /ReasoningStreamFilter/);
  assert.match(source, /models\.sort/);
  assert.match(source, /sec-fetch-site/);
  assert.match(source, /request\.headers\.get\("origin"\)/);
  assert.match(source, /request\.headers\.get\("host"\)/);
  assert.match(source, /contentType !== "application\/json"/);
  assert.match(source, /TRUSTED_REMOTE_ORIGINS/);
  assert.match(source, /Access-Control-Allow-Private-Network/);
  assert.match(source, /export function OPTIONS/);
  assert.match(viteConfig, /https:\/\/cheaplcl-rho\.vercel\.app/);
  assert.match(viteConfig, /Access-Control-Allow-Private-Network/);
  assert.match(viteConfig, /preflightContinue:\s*true/);
  assert.match(nextConfig, /allowedDevOrigins/);
  assert.match(nextConfig, /cheaplcl-rho\.vercel\.app/);
  assert.doesNotMatch(source, /models\.slice\(/);
});
