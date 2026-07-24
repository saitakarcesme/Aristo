import assert from "node:assert/strict";
import test from "node:test";
import {
  CHEAPLCL_STORAGE_KEY,
  LEGACY_STORAGE_KEY,
} from "../app/lib/constants.ts";
import { createConversation, createUserMessage } from "../app/lib/conversation.ts";
import {
  emptyPersistedState,
  loadPersistedState,
  parsePersistedState,
  savePersistedState,
  type StorageLike,
} from "../app/lib/storage.ts";

function memoryStorage() {
  const values = new Map<string, string>();
  const storage: StorageLike = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
  return { storage, values };
}

test("returns a clean state for malformed or outdated data", () => {
  assert.deepEqual(parsePersistedState("{broken"), emptyPersistedState());
  assert.deepEqual(
    parsePersistedState(JSON.stringify({ version: 0 })),
    emptyPersistedState(),
  );
});

test("round-trips local conversations and preferences", () => {
  const { storage, values } = memoryStorage();
  const conversation = createConversation("qwen:latest", createUserMessage("Hi"));
  const state = {
    version: 1 as const,
    activeConversationId: conversation.id,
    conversations: [conversation],
    preferences: {
      intelligenceLevel: "high" as const,
      modelOverride: "qwen:latest",
      sidebarCollapsed: true,
    },
  };
  assert.equal(savePersistedState(storage, state), true);
  assert.ok(values.has(CHEAPLCL_STORAGE_KEY));
  assert.deepEqual(loadPersistedState(storage), state);
});

test("migrates the previous storage namespace exactly once", () => {
  const { storage, values } = memoryStorage();
  const conversation = createConversation("qwen:latest", createUserMessage("Hi"));
  const legacyState = {
    version: 1 as const,
    activeConversationId: conversation.id,
    conversations: [conversation],
    preferences: {
      selectedModel: "qwen:latest",
      sidebarCollapsed: false,
    },
  };
  const migratedState = {
    ...legacyState,
    preferences: {
      intelligenceLevel: "instant" as const,
      modelOverride: "qwen:latest",
      sidebarCollapsed: false,
    },
  };

  values.set(LEGACY_STORAGE_KEY, JSON.stringify(legacyState));

  assert.deepEqual(loadPersistedState(storage), migratedState);
  assert.equal(values.get(CHEAPLCL_STORAGE_KEY), JSON.stringify(migratedState));
  assert.equal(values.has(LEGACY_STORAGE_KEY), false);

  values.set(LEGACY_STORAGE_KEY, JSON.stringify(emptyPersistedState()));
  assert.deepEqual(loadPersistedState(storage), migratedState);
});

test("keeps valid token usage and drops only malformed usage", () => {
  const base = createConversation("qwen:latest", createUserMessage("Hi"));
  const validMessage = {
    id: "message-valid",
    role: "assistant" as const,
    content: "Hello",
    createdAt: 100,
    completedAt: 200,
    status: "complete" as const,
    usage: {
      promptTokens: 8,
      outputTokens: 3,
      totalTokens: 999,
      totalDurationNs: 12_000,
      model: "qwen:latest",
    },
  };
  const malformedMessage = {
    ...validMessage,
    id: "message-malformed",
    usage: { ...validMessage.usage, promptTokens: -1 },
  };
  const parsed = parsePersistedState(
    JSON.stringify({
      version: 1,
      activeConversationId: base.id,
      conversations: [
        { ...base, messages: [...base.messages, validMessage, malformedMessage] },
      ],
      preferences: {
        intelligenceLevel: "instant",
        modelOverride: "",
        sidebarCollapsed: false,
      },
    }),
  );

  assert.deepEqual(parsed.conversations[0]?.messages[1]?.usage, {
    promptTokens: 8,
    outputTokens: 3,
    totalTokens: 11,
    totalDurationNs: 12_000,
    model: "qwen:latest",
  });
  assert.equal(parsed.conversations[0]?.messages[2]?.usage, undefined);
});
