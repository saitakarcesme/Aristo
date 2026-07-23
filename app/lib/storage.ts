import {
  CHEAPGPT_STORAGE_KEY,
  CHEAPGPT_STORAGE_VERSION,
  DEFAULT_PREFERENCES,
  LEGACY_STORAGE_KEY,
  MAX_CONVERSATIONS,
  MAX_MESSAGES_PER_CONVERSATION,
} from "./constants.ts";
import type {
  CheapGPTPreferences,
  ChatMessage,
  Conversation,
  PersistedCheapGPTState,
} from "./types.ts";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function emptyPersistedState(): PersistedCheapGPTState {
  return {
    version: CHEAPGPT_STORAGE_VERSION,
    activeConversationId: null,
    conversations: [],
    preferences: { ...DEFAULT_PREFERENCES },
  };
}

function isMessage(value: unknown): value is ChatMessage {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ChatMessage>;
  return (
    typeof candidate.id === "string" &&
    (candidate.role === "user" || candidate.role === "assistant") &&
    typeof candidate.content === "string" &&
    typeof candidate.createdAt === "number"
  );
}

function isConversation(value: unknown): value is Conversation {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<Conversation>;
  return (
    typeof candidate.id === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.model === "string" &&
    typeof candidate.createdAt === "number" &&
    typeof candidate.updatedAt === "number" &&
    Array.isArray(candidate.messages)
  );
}

function cleanConversations(value: unknown) {
  if (!Array.isArray(value)) return [] as Conversation[];
  return value
    .filter(isConversation)
    .map((conversation) => ({
      ...conversation,
      messages: conversation.messages
        .filter(isMessage)
        .map((message) => ({
          ...message,
          status:
            message.status === "streaming" ? ("stopped" as const) : message.status,
        }))
        .slice(-MAX_MESSAGES_PER_CONVERSATION),
    }))
    .slice(0, MAX_CONVERSATIONS);
}

function cleanPreferences(value: unknown): CheapGPTPreferences {
  if (!value || typeof value !== "object") return { ...DEFAULT_PREFERENCES };
  const candidate = value as Partial<CheapGPTPreferences>;
  return {
    selectedModel:
      typeof candidate.selectedModel === "string"
        ? candidate.selectedModel
        : DEFAULT_PREFERENCES.selectedModel,
    sidebarCollapsed:
      typeof candidate.sidebarCollapsed === "boolean"
        ? candidate.sidebarCollapsed
        : DEFAULT_PREFERENCES.sidebarCollapsed,
  };
}

export function parsePersistedState(value: string | null): PersistedCheapGPTState {
  if (!value) return emptyPersistedState();
  try {
    const parsed = JSON.parse(value) as Partial<PersistedCheapGPTState>;
    if (parsed.version !== CHEAPGPT_STORAGE_VERSION) return emptyPersistedState();
    const conversations = cleanConversations(parsed.conversations);
    const activeConversationId =
      typeof parsed.activeConversationId === "string" &&
      conversations.some(
        (conversation) => conversation.id === parsed.activeConversationId,
      )
        ? parsed.activeConversationId
        : null;
    return {
      version: CHEAPGPT_STORAGE_VERSION,
      activeConversationId,
      conversations,
      preferences: cleanPreferences(parsed.preferences),
    };
  } catch {
    return emptyPersistedState();
  }
}

export function loadPersistedState(storage: StorageLike) {
  try {
    const currentValue = storage.getItem(CHEAPGPT_STORAGE_KEY);
    if (currentValue !== null) return parsePersistedState(currentValue);

    const legacyValue = storage.getItem(LEGACY_STORAGE_KEY);
    if (legacyValue === null) return emptyPersistedState();

    const migrated = parsePersistedState(legacyValue);
    if (savePersistedState(storage, migrated)) {
      storage.removeItem(LEGACY_STORAGE_KEY);
    }
    return migrated;
  } catch {
    return emptyPersistedState();
  }
}

export function savePersistedState(
  storage: StorageLike,
  state: PersistedCheapGPTState,
) {
  try {
    storage.setItem(CHEAPGPT_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedState(storage: StorageLike) {
  try {
    storage.removeItem(CHEAPGPT_STORAGE_KEY);
    storage.removeItem(LEGACY_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
