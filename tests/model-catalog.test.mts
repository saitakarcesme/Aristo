import assert from "node:assert/strict";
import test from "node:test";
import { isAuthoritativeModelCatalog } from "../app/hooks/use-ollama-models.ts";

test("offline catalogs are not authoritative even when the API request succeeds", () => {
  assert.equal(
    isAuthoritativeModelCatalog({
      connected: false,
      models: [],
      backends: [{ connected: false }],
    }),
    false,
  );
});

test("a partial backend refresh cannot prove an override is absent", () => {
  assert.equal(
    isAuthoritativeModelCatalog({
      connected: true,
      models: [],
      backends: [{ connected: true }, { connected: false }],
    }),
    false,
  );
});

test("a fully connected empty catalog can authoritatively prove absence", () => {
  assert.equal(
    isAuthoritativeModelCatalog({
      connected: true,
      models: [],
      backends: [{ connected: true }],
    }),
    true,
  );
});
