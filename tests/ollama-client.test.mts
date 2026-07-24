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

test("hosted pages use the fixed loopback CheapLCL bridge", () => {
  assert.equal(
    resolveOllamaApiUrl("cheaplcl-rho.vercel.app"),
    "http://localhost:3002/api/ollama",
  );
});
