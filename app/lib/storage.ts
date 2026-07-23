import {
  ARISTO_STORAGE_KEY,
  ARISTO_STORAGE_VERSION,
  DEFAULT_PREFERENCES,
  MAX_CONVERSATIONS,
  MAX_MESSAGES_PER_CONVERSATION,
} from "./constants.ts";
import type {
  AristoPreferences,
  ChatMessage,
  Conversation,
  PersistedAristoState,
} from "./types.ts";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function emptyPersistedState(): PersistedAristoState {
  return {
    version: ARISTO_STORAGE_VERSION,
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

function cleanPreferences(value: unknown): AristoPreferences {
  if (!value || typeof value !== "object") return { ...DEFAULT_PREFERENCES };
  const candidate = value as Partial<AristoPreferences>;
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

export function parsePersistedState(value: string | null): PersistedAristoState {
  if (!value) return emptyPersistedState();
  try {
    const parsed = JSON.parse(value) as Partial<PersistedAristoState>;
    if (parsed.version !== ARISTO_STORAGE_VERSION) return emptyPersistedState();
    const conversations = cleanConversations(parsed.conversations);
    const activeConversationId =
      typeof parsed.activeConversationId === "string" &&
      conversations.some(
        (conversation) => conversation.id === parsed.activeConversationId,
      )
        ? parsed.activeConversationId
        : null;
    return {
      version: ARISTO_STORAGE_VERSION,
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
    return parsePersistedState(storage.getItem(ARISTO_STORAGE_KEY));
  } catch {
    return emptyPersistedState();
  }
}

export function savePersistedState(
  storage: StorageLike,
  state: PersistedAristoState,
) {
  try {
    storage.setItem(ARISTO_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedState(storage: StorageLike) {
  try {
    storage.removeItem(ARISTO_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
