import assert from "node:assert/strict";
import test from "node:test";
import { ARISTO_STORAGE_KEY } from "../app/lib/constants.ts";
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
      selectedModel: "qwen:latest",
      sidebarCollapsed: true,
    },
  };
  assert.equal(savePersistedState(storage, state), true);
  assert.ok(values.has(ARISTO_STORAGE_KEY));
  assert.deepEqual(loadPersistedState(storage), state);
});
