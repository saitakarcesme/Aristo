import assert from "node:assert/strict";
import test from "node:test";
import { ReasoningStreamFilter } from "../app/lib/reasoning-filter.ts";

test("drops an unfinished hidden reasoning block at end of stream", () => {
  const filter = new ReasoningStreamFilter();
  const output = filter.push("Answer.<thinking>never show this") + filter.flush();
  assert.equal(output, "Answer.");
});

test("preserves ordinary angle brackets that are not think tags", () => {
  const filter = new ReasoningStreamFilter();
  const output = filter.push("Use <section> safely.") + filter.flush();
  assert.equal(output, "Use <section> safely.");
});

test("drops unfinished alternate reasoning blocks", () => {
  for (const tag of ["analysis", "reasoning", "reflection", "scratchpad"]) {
    const filter = new ReasoningStreamFilter();
    const output =
      filter.push(`Visible.<${tag}>private intermediate work`) + filter.flush();
    assert.equal(output, "Visible.");
  }
});
