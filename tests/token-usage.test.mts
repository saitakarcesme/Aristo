import assert from "node:assert/strict";
import test from "node:test";
import { buildTokenUsageProfile } from "../app/lib/token-usage.ts";
import type { Conversation } from "../app/lib/types.ts";

function trackedConversation(completedAt: number): Conversation {
  return {
    id: "chat-token-test",
    title: "Token test",
    model: "qwen3.6:27b",
    createdAt: completedAt - 1_000,
    updatedAt: completedAt,
    messages: [
      {
        id: "assistant-one",
        role: "assistant",
        content: "One",
        createdAt: completedAt - 500,
        completedAt,
        status: "complete",
        usage: {
          promptTokens: 80,
          outputTokens: 20,
          totalTokens: 100,
          totalDurationNs: 1_000,
          model: "qwen3.6:27b",
        },
      },
      {
        id: "assistant-two",
        role: "assistant",
        content: "Two",
        createdAt: completedAt - 250,
        completedAt: completedAt + 100,
        status: "complete",
        usage: {
          promptTokens: 40,
          outputTokens: 60,
          totalTokens: 100,
          totalDurationNs: 2_000,
          model: "qwen3.6:27b",
        },
      },
    ],
  };
}

test("summarizes exact usage and builds a complete 53 by 7 activity grid", () => {
  const now = new Date(2026, 6, 23, 12);
  const completedAt = new Date(2026, 6, 19, 15).getTime();
  const profile = buildTokenUsageProfile(
    [trackedConversation(completedAt)],
    now,
  );

  assert.deepEqual(profile.totals, {
    lifetimeTokens: 200,
    promptTokens: 120,
    outputTokens: 80,
    peakResponse: 60,
    trackedReplies: 2,
  });
  assert.equal(profile.weeks.length, 53);
  assert.equal(
    profile.weeks.reduce((count, week) => count + week.days.length, 0),
    371,
  );

  const activeDay = profile.weeks
    .flatMap((week) => week.days)
    .find((day) => day.dateKey === "2026-07-19");
  assert.equal(activeDay?.tokens, 200);
  assert.equal(activeDay?.intensity, 5);
  assert.ok(profile.weeks.flatMap((week) => week.days).some((day) => day.future));
  for (let index = 1; index < profile.monthLabels.length; index += 1) {
    assert.ok(
      profile.monthLabels[index]!.column -
        profile.monthLabels[index - 1]!.column >=
        4,
    );
  }
});
