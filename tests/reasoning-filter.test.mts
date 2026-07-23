import assert from "node:assert/strict";
import test from "node:test";
import {
  ReasoningStreamFilter,
  stripReasoningBlocks,
} from "../app/lib/reasoning-filter.ts";

test("removes complete think and thinking blocks", () => {
  assert.equal(
    stripReasoningBlocks(
      "<think>private</think>Hello <thinking>hidden</thinking>world",
    ),
    "Hello world",
  );
});

test("suppresses reasoning tags split across stream chunks", () => {
  const filter = new ReasoningStreamFilter();
  const output = [
    filter.push("Visible <thi"),
    filter.push("nk>secret"),
    filter.push(" plan</thi"),
    filter.push("nk> answer"),
    filter.flush(),
  ].join("");
  assert.equal(output, "Visible  answer");
  assert.doesNotMatch(output, /secret|plan|think/i);
});

test("suppresses nested and alternate reasoning blocks", () => {
  assert.equal(
    stripReasoningBlocks(
      "<think>outer<think>inner</think>tail</think>" +
        "<analysis>analysis</analysis>" +
        "<reasoning>reasoning</reasoning>" +
        "<reflection>reflection</reflection>" +
        "<scratchpad>scratchpad</scratchpad>answer",
    ),
    "answer",
  );
});

test("tracks nested tags split across stream chunks", () => {
  const filter = new ReasoningStreamFilter();
  const output = [
    filter.push("<analysis>outer<rea"),
    filter.push("soning>inner</reason"),
    filter.push("ing>tail</analy"),
    filter.push("sis>answer"),
    filter.flush(),
  ].join("");
  assert.equal(output, "answer");
});
