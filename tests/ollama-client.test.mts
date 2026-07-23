import assert from "node:assert/strict";
import test from "node:test";
import { resolveOllamaApiUrl } from "../app/lib/ollama-client.ts";

test("local pages use their same-origin bridge", () => {
  for (const hostname of [
    "localhost",
    "127.0.0.1",
    "[::1]",
    "::1",
  ]) {
    assert.equal(resolveOllamaApiUrl(hostname), "/api/ollama");
  }
});

test("hosted pages use the fixed loopback CheapGPT bridge", () => {
  assert.equal(
    resolveOllamaApiUrl("cheapgpt-rho.vercel.app"),
    "http://127.0.0.1:3002/api/ollama",
  );
});
