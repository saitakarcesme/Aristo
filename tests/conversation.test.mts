import assert from "node:assert/strict";
import test from "node:test";
import {
  appendMessage,
  createAssistantMessage,
  createConversation,
  createUserMessage,
  removeLastAssistantTurn,
  renameConversation,
  setMessageFeedback,
} from "../app/lib/conversation.ts";

test("creates a titled conversation and appends a streaming assistant", () => {
  const user = createUserMessage("Explain local language models");
  const conversation = createConversation("model:latest", user);
  const assistant = createAssistantMessage();
  const next = appendMessage(conversation, assistant);
  assert.equal(next.title, "Explain local language models");
  assert.equal(next.model, "model:latest");
  assert.equal(next.messages.length, 2);
  assert.equal(next.messages[1]?.status, "streaming");
});

test("renames, rates, and removes the latest assistant turn", () => {
  const user = createUserMessage("Hello");
  const assistant = { ...createAssistantMessage(), status: "complete" as const };
  const conversation = appendMessage(
    createConversation("qwen", user),
    assistant,
  );
  const renamed = renameConversation(conversation, "  Local chat  ");
  const rated = setMessageFeedback(renamed, assistant.id, "up");
  assert.equal(rated.title, "Local chat");
  assert.equal(rated.messages[1]?.feedback, "up");
  assert.equal(removeLastAssistantTurn(rated).messages.length, 1);
});
