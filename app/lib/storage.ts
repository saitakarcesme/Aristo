import {
  CHEAPLCL_STORAGE_KEY,
  CHEAPLCL_STORAGE_VERSION,
  DEFAULT_PREFERENCES,
  LEGACY_STORAGE_KEY,
  PREVIOUS_STORAGE_KEY,
} from "./constants.ts";
import type {
  CheapLCLPreferences,
  ChatMessage,
  Conversation,
  IntelligenceLevel,
  MessageTokenUsage,
  PersistedCheapLCLState,
} from "./types.ts";

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function emptyPersistedState(): PersistedCheapLCLState {
  return {
    version: CHEAPLCL_STORAGE_VERSION,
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

function isNonNegativeInteger(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
  );
}

function cleanMessageUsage(value: unknown): MessageTokenUsage | undefined {
  if (!value || typeof value !== "object") return undefined;
  const candidate = value as Partial<MessageTokenUsage>;
  if (
    !isNonNegativeInteger(candidate.promptTokens) ||
    !isNonNegativeInteger(candidate.outputTokens) ||
    !isNonNegativeInteger(candidate.totalDurationNs) ||
    typeof candidate.model !== "string" ||
    !candidate.model.trim()
  ) {
    return undefined;
  }
  return {
    promptTokens: candidate.promptTokens,
    outputTokens: candidate.outputTokens,
    totalTokens: candidate.promptTokens + candidate.outputTokens,
    totalDurationNs: candidate.totalDurationNs,
    model: candidate.model,
  };
}

function cleanMessage(message: ChatMessage): ChatMessage {
  const usage = cleanMessageUsage(message.usage);
  const completedAt = isNonNegativeInteger(message.completedAt)
    ? message.completedAt
    : undefined;
  const messageWithoutUsage = { ...message };
  delete messageWithoutUsage.usage;
  delete messageWithoutUsage.completedAt;
  return {
    ...messageWithoutUsage,
    status: message.status === "streaming" ? "stopped" : message.status,
    ...(completedAt === undefined ? {} : { completedAt }),
    ...(usage ? { usage } : {}),
  };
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
        .map(cleanMessage),
    }));
}

function cleanPreferences(value: unknown): CheapLCLPreferences {
  if (!value || typeof value !== "object") return { ...DEFAULT_PREFERENCES };
  const candidate = value as Partial<CheapLCLPreferences>;
  const legacy = value as { selectedModel?: unknown };
  const intelligenceLevel = isIntelligenceLevel(candidate.intelligenceLevel)
    ? candidate.intelligenceLevel
    : DEFAULT_PREFERENCES.intelligenceLevel;
  const legacyOverride =
    typeof legacy.selectedModel === "string" ? legacy.selectedModel : "";
  return {
    intelligenceLevel,
    modelOverride:
      typeof candidate.modelOverride === "string"
        ? candidate.modelOverride
        : legacyOverride,
    sidebarCollapsed:
      typeof candidate.sidebarCollapsed === "boolean"
        ? candidate.sidebarCollapsed
        : DEFAULT_PREFERENCES.sidebarCollapsed,
  };
}

function isIntelligenceLevel(value: unknown): value is IntelligenceLevel {
  return (
    value === "instant" ||
    value === "medium" ||
    value === "high" ||
    value === "extra-high" ||
    value === "pro"
  );
}

export function parsePersistedState(value: string | null): PersistedCheapLCLState {
  if (!value) return emptyPersistedState();
  try {
    const parsed = JSON.parse(value) as Partial<PersistedCheapLCLState>;
    if (parsed.version !== CHEAPLCL_STORAGE_VERSION) return emptyPersistedState();
    const conversations = cleanConversations(parsed.conversations);
    const activeConversationId =
      typeof parsed.activeConversationId === "string" &&
      conversations.some(
        (conversation) => conversation.id === parsed.activeConversationId,
      )
        ? parsed.activeConversationId
        : null;
    return {
      version: CHEAPLCL_STORAGE_VERSION,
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
    const currentValue = storage.getItem(CHEAPLCL_STORAGE_KEY);
    if (currentValue !== null) return parsePersistedState(currentValue);

    const previousValue = storage.getItem(PREVIOUS_STORAGE_KEY);
    const legacyKey =
      previousValue === null ? LEGACY_STORAGE_KEY : PREVIOUS_STORAGE_KEY;
    const legacyValue =
      previousValue ?? storage.getItem(LEGACY_STORAGE_KEY);
    if (legacyValue === null) return emptyPersistedState();

    const migrated = parsePersistedState(legacyValue);
    if (savePersistedState(storage, migrated)) {
      storage.removeItem(legacyKey);
    }
    return migrated;
  } catch {
    return emptyPersistedState();
  }
}

export function savePersistedState(
  storage: StorageLike,
  state: PersistedCheapLCLState,
) {
  try {
    storage.setItem(CHEAPLCL_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearPersistedState(storage: StorageLike) {
  try {
    storage.removeItem(CHEAPLCL_STORAGE_KEY);
    storage.removeItem(PREVIOUS_STORAGE_KEY);
    storage.removeItem(LEGACY_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
