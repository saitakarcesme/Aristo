import type {
  ChatMessage,
  Conversation,
  MessageStatus,
  TextAttachment,
} from "./types.ts";
import { parseWorkspaceData } from "./workspace-storage.ts";
import {
  emptyWorkspaceData,
  type WorkspaceData,
} from "./workspace-types.ts";

// Kept for backward-compatible imports of the original chat-only backup.
export const CHEAPLCL_EXPORT_FORMAT = "cheaplcl-conversations";
export const CHEAPLCL_EXPORT_VERSION = 1;
export const CHEAPLCL_WORKSPACE_EXPORT_FORMAT = "cheaplcl-workspace";
export const CHEAPLCL_WORKSPACE_EXPORT_VERSION = 2;
export const MAX_TRANSFER_FILE_BYTES = 512 * 1024 * 1024;
export const MAX_ZIP_ENTRY_BYTES = 512 * 1024 * 1024;
export const MAX_ZIP_COMPRESSION_RATIO = 200;
export const MAX_CHATGPT_GRAPH_NODES = 50_000;
export const MAX_CHATGPT_GRAPH_EDGES = 200_000;
export const MAX_CHATGPT_GRAPH_DEPTH = 10_000;
export const ZIP_EXTRACTION_HELP =
  "This browser cannot unpack the ZIP. Extract conversations.json from the ChatGPT export and select that JSON file.";

export type ImportMode = "merge" | "replace";
export type DataTransferSource = "chatgpt" | "cheaplcl";

export type DataTransferPreview = {
  source: DataTransferSource;
  conversations: Conversation[];
  workspace: WorkspaceData | null;
  includesWorkspace: boolean;
  conversationCount: number;
  skippedConversationCount: number;
  messageCount: number;
  userMessageCount: number;
  assistantMessageCount: number;
  projectCount: number;
  libraryItemCount: number;
  scheduledTaskCount: number;
  scheduledRunCount: number;
  pluginStateCount: number;
  customGptCount: number;
  warnings: string[];
  lossWarnings: string[];
};

export type CheapLCLExportEnvelope = {
  format: typeof CHEAPLCL_EXPORT_FORMAT;
  version: typeof CHEAPLCL_EXPORT_VERSION;
  exportedAt: number;
  conversations: Conversation[];
};

export type CheapLCLWorkspaceExportEnvelope = {
  format: typeof CHEAPLCL_WORKSPACE_EXPORT_FORMAT;
  version: typeof CHEAPLCL_WORKSPACE_EXPORT_VERSION;
  exportedAt: number;
  conversations: Conversation[];
  workspace: WorkspaceData;
};

export type AppliedDataTransfer = {
  conversations: Conversation[];
  workspace: WorkspaceData;
  importedWorkspace: boolean;
};

export class DataTransferError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DataTransferError";
  }
}

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function safeTimestamp(value: unknown) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
    ? Math.round(value)
    : undefined;
}

function secondsToMilliseconds(value: unknown) {
  return typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0
    ? Math.round(value * 1_000)
    : undefined;
}

function uniqueId(base: string, used: Set<string>) {
  const safeBase = base.trim() || "imported";
  if (!used.has(safeBase)) {
    used.add(safeBase);
    return safeBase;
  }
  let suffix = 2;
  while (used.has(`${safeBase}-${suffix}`)) suffix += 1;
  const id = `${safeBase}-${suffix}`;
  used.add(id);
  return id;
}

function cleanAttachment(value: unknown): TextAttachment | null {
  if (!isRecord(value)) return null;
  const size = safeTimestamp(value.size);
  if (
    !nonEmptyString(value.id) ||
    !nonEmptyString(value.name) ||
    typeof value.mimeType !== "string" ||
    size === undefined ||
    typeof value.content !== "string"
  ) {
    return null;
  }
  return {
    id: value.id,
    name: value.name,
    mimeType: value.mimeType,
    size,
    content: value.content,
  };
}

function isMessageStatus(value: unknown): value is MessageStatus {
  return (
    value === "complete" ||
    value === "streaming" ||
    value === "stopped" ||
    value === "error"
  );
}

function isConversationSource(
  value: unknown,
): value is NonNullable<Conversation["source"]> {
  return (
    value === "local" ||
    value === "chatgpt-import" ||
    value === "scheduled"
  );
}

function cleanCheapLCLMessage(
  value: unknown,
  fallbackId: string,
  usedMessageIds: Set<string>,
): ChatMessage | null {
  if (!isRecord(value)) return null;
  if (
    (value.role !== "user" && value.role !== "assistant") ||
    typeof value.content !== "string"
  ) {
    return null;
  }
  const createdAt = safeTimestamp(value.createdAt);
  if (createdAt === undefined) return null;
  const attachments = Array.isArray(value.attachments)
    ? value.attachments.flatMap((attachment) => {
        const clean = cleanAttachment(attachment);
        return clean ? [clean] : [];
      })
    : [];
  const completedAt = safeTimestamp(value.completedAt);
  const rawUsage = isRecord(value.usage) ? value.usage : null;
  const promptTokens = safeTimestamp(rawUsage?.promptTokens);
  const outputTokens = safeTimestamp(rawUsage?.outputTokens);
  const totalDurationNs = safeTimestamp(rawUsage?.totalDurationNs);
  const usage =
    promptTokens !== undefined &&
    outputTokens !== undefined &&
    totalDurationNs !== undefined &&
    nonEmptyString(rawUsage?.model)
      ? {
          promptTokens,
          outputTokens,
          totalTokens: promptTokens + outputTokens,
          totalDurationNs,
          model: rawUsage.model,
        }
      : undefined;
  const status = isMessageStatus(value.status) ? value.status : "complete";
  return {
    id: uniqueId(
      nonEmptyString(value.id) ? value.id : fallbackId,
      usedMessageIds,
    ),
    role: value.role,
    content: value.content,
    createdAt,
    status: status === "streaming" ? "stopped" : status,
    ...(attachments.length ? { attachments } : {}),
    ...(value.feedback === "up" || value.feedback === "down"
      ? { feedback: value.feedback }
      : value.feedback === null
        ? { feedback: null }
        : {}),
    ...(typeof value.error === "string" ? { error: value.error } : {}),
    ...(completedAt === undefined ? {} : { completedAt }),
    ...(usage ? { usage } : {}),
  };
}

function cleanCheapLCLConversation(
  value: unknown,
  index: number,
  usedConversationIds: Set<string>,
  usedMessageIds: Set<string>,
): Conversation | null {
  if (!isRecord(value) || !Array.isArray(value.messages)) return null;
  const createdAt = safeTimestamp(value.createdAt);
  const updatedAt = safeTimestamp(value.updatedAt);
  if (
    !nonEmptyString(value.title) ||
    typeof value.model !== "string" ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return null;
  }
  const conversationId = uniqueId(
    nonEmptyString(value.id) ? value.id : `imported-chat-${index + 1}`,
    usedConversationIds,
  );
  const messages = value.messages.flatMap((message, messageIndex) => {
    const clean = cleanCheapLCLMessage(
      message,
      `${conversationId}-message-${messageIndex + 1}`,
      usedMessageIds,
    );
    return clean ? [clean] : [];
  });
  return {
    id: conversationId,
    title: value.title,
    model: value.model,
    createdAt,
    updatedAt,
    messages,
    ...(nonEmptyString(value.projectId)
      ? { projectId: value.projectId }
      : {}),
    ...(nonEmptyString(value.customGptId)
      ? { customGptId: value.customGptId }
      : {}),
    ...(isConversationSource(value.source) ? { source: value.source } : {}),
  };
}

export function parseCheapLCLConversations(value: unknown) {
  let candidate = value;
  if (isRecord(value) && value.format === CHEAPLCL_EXPORT_FORMAT) {
    if (value.version !== CHEAPLCL_EXPORT_VERSION) {
      throw new DataTransferError(
        `CheapLCL conversation backup version ${String(value.version)} is not supported.`,
      );
    }
    candidate = value.conversations;
  } else if (
    isRecord(value) &&
    value.format === CHEAPLCL_WORKSPACE_EXPORT_FORMAT
  ) {
    if (value.version !== CHEAPLCL_WORKSPACE_EXPORT_VERSION) {
      throw new DataTransferError(
        `CheapLCL workspace backup version ${String(value.version)} is not supported.`,
      );
    }
    candidate = value.conversations;
  } else if (isRecord(value) && nonEmptyString(value.format)) {
    throw new DataTransferError(
      `The export format "${value.format}" is not supported.`,
    );
  }
  if (!Array.isArray(candidate)) {
    throw new DataTransferError("The CheapLCL export is not a conversation array.");
  }
  const usedConversationIds = new Set<string>();
  const usedMessageIds = new Set<string>();
  return candidate.flatMap((conversation, index) => {
    const clean = cleanCheapLCLConversation(
      conversation,
      index,
      usedConversationIds,
      usedMessageIds,
    );
    return clean ? [clean] : [];
  });
}

function textFromMultimodalPart(value: unknown, depth = 0): string {
  if (typeof value === "string") return value;
  if (!isRecord(value) || depth > 3) return "";

  const pieces: string[] = [];
  for (const key of ["text", "caption", "transcript"]) {
    if (typeof value[key] === "string") pieces.push(value[key]);
  }
  if (
    typeof value.content === "string" &&
    (value.content_type === "text" ||
      value.content_type === "multimodal_text" ||
      value.type === "text")
  ) {
    pieces.push(value.content);
  }
  if (Array.isArray(value.parts)) {
    pieces.push(
      ...value.parts.map((part) => textFromMultimodalPart(part, depth + 1)),
    );
  }
  return pieces.filter(Boolean).join("\n");
}

function chatGPTMessageText(message: UnknownRecord) {
  const content = isRecord(message.content) ? message.content : null;
  if (!content) return "";
  const parts = Array.isArray(content.parts)
    ? content.parts
    : typeof content.parts === "string"
      ? [content.parts]
      : [];
  return parts
    .map((part) => textFromMultimodalPart(part))
    .filter((part) => part.trim())
    .join("\n")
    .trim();
}

function isHiddenChatGPTNode(node: UnknownRecord, message: UnknownRecord) {
  const nodeMetadata = isRecord(node.metadata) ? node.metadata : null;
  const messageMetadata = isRecord(message.metadata) ? message.metadata : null;
  return (
    nodeMetadata?.is_visually_hidden_from_conversation === true ||
    nodeMetadata?.is_hidden === true ||
    messageMetadata?.is_visually_hidden_from_conversation === true ||
    messageMetadata?.is_hidden === true
  );
}

function nodeParentId(node: UnknownRecord) {
  return nonEmptyString(node.parent) ? node.parent : null;
}

function nodeChildIds(node: UnknownRecord) {
  return Array.isArray(node.children)
    ? node.children.filter(nonEmptyString)
    : [];
}

function pathToCurrentNode(
  mapping: Record<string, UnknownRecord>,
  currentNodeId: string,
): UnknownRecord[] {
  const path: UnknownRecord[] = [];
  const visited = new Set<string>();
  let nodeId: string | null = currentNodeId;
  while (nodeId && !visited.has(nodeId)) {
    if (path.length >= MAX_CHATGPT_GRAPH_DEPTH) {
      throw new DataTransferError(
        `A ChatGPT conversation exceeds the safe graph depth limit (${MAX_CHATGPT_GRAPH_DEPTH.toLocaleString()} nodes).`,
      );
    }
    const node: UnknownRecord | undefined = mapping[nodeId];
    if (!node) break;
    visited.add(nodeId);
    path.push(node);
    nodeId = nodeParentId(node);
  }
  return path.reverse();
}

function nodeMessageTimestamp(node: UnknownRecord) {
  const message = isRecord(node.message) ? node.message : null;
  return secondsToMilliseconds(message?.create_time) ?? 0;
}

function bestFallbackPath(
  mapping: Record<string, UnknownRecord>,
): UnknownRecord[] {
  const entries = Object.entries(mapping);
  if (!entries.length) return [];
  const roots = entries.filter(
    ([, node]) => !nodeParentId(node) || !mapping[nodeParentId(node)!],
  );
  const startingNodes = roots.length ? roots : entries.slice(0, 1);
  let best: {
    nodes: UnknownRecord[];
    timestamp: number;
    order: number;
  } | null = null;
  let order = 0;
  const globallyVisited = new Set<string>();

  type TraversalFrame = {
    id: string;
    node: UnknownRecord;
    children: string[];
    childIndex: number;
    timestamp: number;
  };

  for (const [rootId] of startingNodes) {
    if (globallyVisited.has(rootId)) continue;
    const root = mapping[rootId];
    if (!root) continue;
    const stack: TraversalFrame[] = [];
    const pathNodes: UnknownRecord[] = [];
    const pathIds = new Set<string>();

    const pushNode = (nodeId: string, inheritedTimestamp: number) => {
      if (pathIds.has(nodeId) || globallyVisited.has(nodeId)) return false;
      if (stack.length >= MAX_CHATGPT_GRAPH_DEPTH) {
        throw new DataTransferError(
          `A ChatGPT conversation exceeds the safe graph depth limit (${MAX_CHATGPT_GRAPH_DEPTH.toLocaleString()} nodes).`,
        );
      }
      const node = mapping[nodeId];
      if (!node) return false;
      globallyVisited.add(nodeId);
      pathIds.add(nodeId);
      pathNodes.push(node);
      stack.push({
        id: nodeId,
        node,
        children: nodeChildIds(node).filter((childId) => Boolean(mapping[childId])),
        childIndex: 0,
        timestamp: Math.max(inheritedTimestamp, nodeMessageTimestamp(node)),
      });
      return true;
    };

    pushNode(rootId, 0);
    while (stack.length) {
      const frame = stack.at(-1)!;
      let pushedChild = false;
      while (frame.childIndex < frame.children.length) {
        const childId = frame.children[frame.childIndex++]!;
        if (pushNode(childId, frame.timestamp)) {
          pushedChild = true;
          break;
        }
      }
      if (pushedChild) continue;

      if (frame.children.length === 0) {
        const candidate = {
          nodes: pathNodes.slice(),
          timestamp: frame.timestamp,
          order: order++,
        };
        if (
          !best ||
          candidate.timestamp > best.timestamp ||
          (candidate.timestamp === best.timestamp &&
            candidate.nodes.length > best.nodes.length) ||
          (candidate.timestamp === best.timestamp &&
            candidate.nodes.length === best.nodes.length &&
            candidate.order > best.order)
        ) {
          best = candidate;
        }
      }
      stack.pop();
      pathNodes.pop();
      pathIds.delete(frame.id);
    }
  }
  const selected = best as
    | { nodes: UnknownRecord[]; timestamp: number; order: number }
    | null;
  return selected ? selected.nodes : [];
}

function chatGPTVisiblePath(conversation: UnknownRecord): UnknownRecord[] {
  if (!isRecord(conversation.mapping)) return [];
  const entries = Object.entries(conversation.mapping).filter(
    (entry): entry is [string, UnknownRecord] => isRecord(entry[1]),
  );
  if (entries.length > MAX_CHATGPT_GRAPH_NODES) {
    throw new DataTransferError(
      `A ChatGPT conversation contains more than ${MAX_CHATGPT_GRAPH_NODES.toLocaleString()} graph nodes and cannot be imported safely.`,
    );
  }
  let edgeCount = 0;
  for (const [, node] of entries) {
    edgeCount += nodeChildIds(node).length;
    if (edgeCount > MAX_CHATGPT_GRAPH_EDGES) {
      throw new DataTransferError(
        `A ChatGPT conversation contains more than ${MAX_CHATGPT_GRAPH_EDGES.toLocaleString()} graph edges and cannot be imported safely.`,
      );
    }
  }
  const mapping = Object.fromEntries(entries);
  if (nonEmptyString(conversation.current_node)) {
    const currentPath = pathToCurrentNode(mapping, conversation.current_node);
    if (currentPath.length) return currentPath;
  }
  return bestFallbackPath(mapping);
}

function chatGPTConversation(
  value: unknown,
  index: number,
  usedConversationIds: Set<string>,
  usedMessageIds: Set<string>,
): Conversation | null {
  if (!isRecord(value)) return null;
  const sourceId = nonEmptyString(value.id)
    ? value.id
    : nonEmptyString(value.conversation_id)
      ? value.conversation_id
      : `conversation-${index + 1}`;
  const conversationId = uniqueId(
    `chatgpt-${sourceId}`,
    usedConversationIds,
  );
  const conversationCreatedAt =
    secondsToMilliseconds(value.create_time) ?? 0;
  const path = chatGPTVisiblePath(value);
  const messages = path.flatMap((node, messageIndex) => {
    const message = isRecord(node.message) ? node.message : null;
    const author = isRecord(message?.author) ? message.author : null;
    if (
      !message ||
      (author?.role !== "user" && author?.role !== "assistant") ||
      isHiddenChatGPTNode(node, message)
    ) {
      return [];
    }
    const role: "user" | "assistant" = author.role;
    const content = chatGPTMessageText(message);
    if (!content) return [];
    const sourceMessageId = nonEmptyString(message.id)
      ? message.id
      : nonEmptyString(node.id)
        ? node.id
        : `${sourceId}-${messageIndex + 1}`;
    return [
      {
        id: uniqueId(`chatgpt-${sourceMessageId}`, usedMessageIds),
        role,
        content,
        createdAt:
          secondsToMilliseconds(message.create_time) ?? conversationCreatedAt,
        status: "complete" as const,
      },
    ];
  });
  if (!messages.length) return null;
  const latestMessageAt = Math.max(...messages.map((message) => message.createdAt));
  const createdAt =
    secondsToMilliseconds(value.create_time) ??
    Math.min(...messages.map((message) => message.createdAt));
  const updatedAt =
    secondsToMilliseconds(value.update_time) ?? latestMessageAt;
  return {
    id: conversationId,
    title: nonEmptyString(value.title) ? value.title : "Imported chat",
    model: "",
    createdAt,
    updatedAt,
    messages,
    source: "chatgpt-import",
  };
}

export function parseChatGPTConversations(value: unknown) {
  if (!Array.isArray(value)) {
    throw new DataTransferError(
      "ChatGPT conversations.json must contain a conversation array.",
    );
  }
  const usedConversationIds = new Set<string>();
  const usedMessageIds = new Set<string>();
  return value.flatMap((conversation, index) => {
    const clean = chatGPTConversation(
      conversation,
      index,
      usedConversationIds,
      usedMessageIds,
    );
    return clean ? [clean] : [];
  });
}

function looksLikeChatGPTExport(value: unknown) {
  return (
    Array.isArray(value) &&
    value.some((conversation) => isRecord(conversation?.mapping))
  );
}

function workspaceCustomGptCount(workspace: WorkspaceData) {
  const value = (workspace as unknown as UnknownRecord).customGpts;
  return Array.isArray(value) ? value.length : 0;
}

function sourceConversations(value: unknown) {
  if (Array.isArray(value)) return value;
  return isRecord(value) && Array.isArray(value.conversations)
    ? value.conversations
    : [];
}

function sourceMessageCount(value: unknown) {
  return sourceConversations(value).reduce(
    (total, conversation) =>
      total +
      (isRecord(conversation) && Array.isArray(conversation.messages)
        ? conversation.messages.length
        : 0),
    0,
  );
}

function stripChatOnlyRelations(conversations: Conversation[]) {
  let stripped = 0;
  const clean = conversations.map((conversation) => {
    if (!conversation.projectId && !conversation.customGptId) {
      return conversation;
    }
    stripped += Number(Boolean(conversation.projectId));
    stripped += Number(Boolean(conversation.customGptId));
    const copy = { ...conversation };
    delete copy.projectId;
    delete copy.customGptId;
    return copy;
  });
  return { conversations: clean, stripped };
}

function workspaceSanitizationWarnings(
  rawWorkspace: UnknownRecord,
  workspace: WorkspaceData,
) {
  const warnings: string[] = [];
  const arrays: Array<{
    key: "projects" | "assets" | "tasks" | "runs" | "customGpts";
    label: string;
    cleanCount: number;
  }> = [
    { key: "projects", label: "project", cleanCount: workspace.projects.length },
    { key: "assets", label: "Library item", cleanCount: workspace.assets.length },
    { key: "tasks", label: "scheduled task", cleanCount: workspace.tasks.length },
    { key: "runs", label: "scheduled run", cleanCount: workspace.runs.length },
    {
      key: "customGpts",
      label: "custom GPT",
      cleanCount: workspace.customGpts.length,
    },
  ];
  for (const { key, label, cleanCount } of arrays) {
    const raw = Array.isArray(rawWorkspace[key]) ? rawWorkspace[key].length : 0;
    const removed = Math.max(0, raw - cleanCount);
    if (removed) {
      warnings.push(
        `${removed.toLocaleString()} ${label} record${removed === 1 ? " was" : "s were"} removed because ${removed === 1 ? "it was" : "they were"} malformed, duplicated, or referenced a missing parent record.`,
      );
    }
  }

  const projectIds = new Set(workspace.projects.map(({ id }) => id));
  const assetById = new Map(workspace.assets.map((asset) => [asset.id, asset]));
  const folderIds = new Set(
    workspace.assets
      .filter(({ kind }) => kind === "folder")
      .map(({ id }) => id),
  );
  const taskById = new Map(workspace.tasks.map((task) => [task.id, task]));
  let invalidProjectReferences = 0;
  let invalidFolderReferences = 0;
  let invalidTaskProjectReferences = 0;

  if (Array.isArray(rawWorkspace.assets)) {
    for (const candidate of rawWorkspace.assets) {
      if (!isRecord(candidate) || !nonEmptyString(candidate.id)) continue;
      const clean = assetById.get(candidate.id);
      if (!clean) continue;
      if (
        nonEmptyString(candidate.projectId) &&
        !projectIds.has(candidate.projectId)
      ) {
        invalidProjectReferences += 1;
      }
      if (
        nonEmptyString(candidate.parentId) &&
        (!folderIds.has(candidate.parentId) || candidate.parentId === clean.id)
      ) {
        invalidFolderReferences += 1;
      }
    }
  }
  if (Array.isArray(rawWorkspace.tasks)) {
    for (const candidate of rawWorkspace.tasks) {
      if (!isRecord(candidate) || !nonEmptyString(candidate.id)) continue;
      if (
        taskById.has(candidate.id) &&
        nonEmptyString(candidate.projectId) &&
        !projectIds.has(candidate.projectId)
      ) {
        invalidTaskProjectReferences += 1;
      }
    }
  }
  if (invalidProjectReferences || invalidTaskProjectReferences) {
    const count = invalidProjectReferences + invalidTaskProjectReferences;
    warnings.push(
      `${count.toLocaleString()} missing project reference${count === 1 ? " was" : "s were"} removed from imported Library items or scheduled tasks.`,
    );
  }
  if (invalidFolderReferences) {
    warnings.push(
      `${invalidFolderReferences.toLocaleString()} invalid Library folder reference${invalidFolderReferences === 1 ? " was" : "s were"} removed.`,
    );
  }

  const rawPluginCount = isRecord(rawWorkspace.pluginStates)
    ? Object.keys(rawWorkspace.pluginStates).length
    : 0;
  const removedPluginStates =
    rawPluginCount - Object.keys(workspace.pluginStates).length;
  if (removedPluginStates > 0) {
    warnings.push(
      `${removedPluginStates.toLocaleString()} invalid plugin state entr${removedPluginStates === 1 ? "y was" : "ies were"} removed.`,
    );
  }
  return warnings;
}

function parseWorkspaceBackup(value: UnknownRecord) {
  if (!isRecord(value.workspace) || value.workspace.version !== 1) {
    throw new DataTransferError(
      "The CheapLCL workspace backup does not contain a supported workspace.",
    );
  }
  const workspace = parseWorkspaceData(value.workspace);
  return {
    workspace,
    lossWarnings: workspaceSanitizationWarnings(value.workspace, workspace),
  };
}

export function previewConversationTransfer(value: unknown): DataTransferPreview {
  const source: DataTransferSource =
    isRecord(value) &&
    (value.format === CHEAPLCL_EXPORT_FORMAT ||
      value.format === CHEAPLCL_WORKSPACE_EXPORT_FORMAT)
      ? "cheaplcl"
      : looksLikeChatGPTExport(value)
        ? "chatgpt"
        : "cheaplcl";
  const parsedConversations =
    source === "chatgpt"
      ? parseChatGPTConversations(value)
      : parseCheapLCLConversations(value);
  const includesWorkspace =
    isRecord(value) &&
    value.format === CHEAPLCL_WORKSPACE_EXPORT_FORMAT &&
    value.version === CHEAPLCL_WORKSPACE_EXPORT_VERSION;
  const workspaceBackup = includesWorkspace ? parseWorkspaceBackup(value) : null;
  const workspace = workspaceBackup?.workspace ?? null;
  const chatOnlyRelations = includesWorkspace
    ? { conversations: parsedConversations, stripped: 0 }
    : stripChatOnlyRelations(parsedConversations);
  const conversations = chatOnlyRelations.conversations;
  const messages = conversations.flatMap(
    (conversation) => conversation.messages,
  );
  const sourceConversationCount = Array.isArray(value)
    ? value.length
    : isRecord(value) && Array.isArray(value.conversations)
      ? value.conversations.length
      : conversations.length;
  const skippedConversationCount = Math.max(
    0,
    sourceConversationCount - conversations.length,
  );
  const sanitizedMessageCount =
    source === "cheaplcl" ? messages.length : sourceMessageCount(value);
  const removedMessageCount =
    source === "cheaplcl"
      ? Math.max(0, sourceMessageCount(value) - sanitizedMessageCount)
      : 0;
  const lossWarnings = [
    ...(skippedConversationCount
      ? [
          `${skippedConversationCount.toLocaleString()} conversation${skippedConversationCount === 1 ? " was" : "s were"} skipped because no valid visible messages could be recovered.`,
        ]
      : []),
    ...(removedMessageCount
      ? [
          `${removedMessageCount.toLocaleString()} malformed message${removedMessageCount === 1 ? " was" : "s were"} removed from the backup.`,
        ]
      : []),
    ...(chatOnlyRelations.stripped
      ? [
          `${chatOnlyRelations.stripped.toLocaleString()} project or custom GPT link${chatOnlyRelations.stripped === 1 ? " was" : "s were"} removed from this chat-only backup so imported chats cannot attach themselves to unrelated local records.`,
        ]
      : []),
    ...(workspaceBackup?.lossWarnings ?? []),
  ];
  if (workspace) {
    const conversationIds = new Set(conversations.map(({ id }) => id));
    const orphanRunLinks = workspace.runs.filter(
      (run) =>
        Boolean(run.conversationId) &&
        !conversationIds.has(run.conversationId!),
    ).length;
    if (orphanRunLinks) {
      lossWarnings.push(
        `${orphanRunLinks.toLocaleString()} scheduled-run chat link${orphanRunLinks === 1 ? " was" : "s were"} removed because the referenced conversation was missing.`,
      );
    }
    const projectIds = new Set(workspace.projects.map(({ id }) => id));
    const customGptIds = new Set(workspace.customGpts.map(({ id }) => id));
    const orphanConversationLinks = conversations.reduce(
      (count, conversation) =>
        count +
        Number(
          Boolean(
            conversation.projectId &&
              !projectIds.has(conversation.projectId),
          ),
        ) +
        Number(
          Boolean(
            conversation.customGptId &&
              !customGptIds.has(conversation.customGptId),
          ),
        ),
      0,
    );
    if (orphanConversationLinks) {
      lossWarnings.push(
        `${orphanConversationLinks.toLocaleString()} chat relation${orphanConversationLinks === 1 ? " was" : "s were"} removed because the referenced project or custom GPT was missing.`,
      );
    }
  }
  const warnings =
    source === "chatgpt"
      ? [
          "Visible user and assistant text is imported. ChatGPT files, images, voice, tool output, citations, canvases, and alternate branches are not embedded in conversations.json and are not copied.",
          ...lossWarnings,
        ]
      : includesWorkspace
        ? lossWarnings
        : [
            "This is a chat-only CheapLCL export. Projects, Library items, scheduled tasks, plugin states, and custom GPTs are not present and will be left unchanged.",
            ...lossWarnings,
          ];
  return {
    source,
    conversations,
    workspace,
    includesWorkspace,
    conversationCount: conversations.length,
    skippedConversationCount,
    messageCount: messages.length,
    userMessageCount: messages.filter((message) => message.role === "user")
      .length,
    assistantMessageCount: messages.filter(
      (message) => message.role === "assistant",
    ).length,
    projectCount: workspace?.projects.length ?? 0,
    libraryItemCount: workspace?.assets.length ?? 0,
    scheduledTaskCount: workspace?.tasks.length ?? 0,
    scheduledRunCount: workspace?.runs.length ?? 0,
    pluginStateCount: workspace
      ? Object.keys(workspace.pluginStates).length
      : 0,
    customGptCount: workspace ? workspaceCustomGptCount(workspace) : 0,
    warnings,
    lossWarnings,
  };
}

export function serializeCheapLCLConversations(
  conversations: Conversation[],
  exportedAt = Date.now(),
) {
  const envelope: CheapLCLExportEnvelope = {
    format: CHEAPLCL_EXPORT_FORMAT,
    version: CHEAPLCL_EXPORT_VERSION,
    exportedAt,
    conversations,
  };
  return JSON.stringify(envelope, null, 2);
}

export function createCheapLCLExportBlob(
  conversations: Conversation[],
  exportedAt = Date.now(),
) {
  return new Blob([serializeCheapLCLConversations(conversations, exportedAt)], {
    type: "application/json;charset=utf-8",
  });
}

export function serializeCheapLCLWorkspace(
  conversations: Conversation[],
  workspace: WorkspaceData,
  exportedAt = Date.now(),
) {
  const envelope: CheapLCLWorkspaceExportEnvelope = {
    format: CHEAPLCL_WORKSPACE_EXPORT_FORMAT,
    version: CHEAPLCL_WORKSPACE_EXPORT_VERSION,
    exportedAt,
    conversations: parseCheapLCLConversations(conversations),
    workspace: parseWorkspaceData(workspace),
  };
  return JSON.stringify(envelope, null, 2);
}

export function createCheapLCLWorkspaceExportBlob(
  conversations: Conversation[],
  workspace: WorkspaceData,
  exportedAt = Date.now(),
) {
  return new Blob(
    [serializeCheapLCLWorkspace(conversations, workspace, exportedAt)],
    { type: "application/json;charset=utf-8" },
  );
}

function copyConversationWithUniqueIds(
  conversation: Conversation,
  usedConversationIds: Set<string>,
  usedMessageIds: Set<string>,
) {
  const id = uniqueId(conversation.id, usedConversationIds);
  return {
    ...conversation,
    id,
    messages: conversation.messages.map((message) => ({
      ...message,
      id: uniqueId(message.id, usedMessageIds),
    })),
  };
}

export function applyConversationImport(
  current: Conversation[],
  imported: Conversation[],
  mode: ImportMode,
) {
  if (mode === "replace") {
    const usedConversationIds = new Set<string>();
    const usedMessageIds = new Set<string>();
    return imported
      .map((conversation) =>
        copyConversationWithUniqueIds(
          conversation,
          usedConversationIds,
          usedMessageIds,
        ),
      )
      .sort((left, right) => right.updatedAt - left.updatedAt);
  }

  const usedConversationIds = new Set(current.map(({ id }) => id));
  const usedMessageIds = new Set(
    current.flatMap((conversation) =>
      conversation.messages.map(({ id }) => id),
    ),
  );
  return [
    ...current,
    ...imported.map((conversation) =>
      copyConversationWithUniqueIds(
        conversation,
        usedConversationIds,
        usedMessageIds,
      ),
    ),
  ].sort((left, right) => right.updatedAt - left.updatedAt);
}

function mapImportedIds<T extends { id: string }>(
  values: T[],
  usedIds: Set<string>,
) {
  const ids = new Map<string, string>();
  const mapped = values.map((value) => {
    const id = uniqueId(value.id, usedIds);
    ids.set(value.id, id);
    return { ...value, id };
  });
  return { ids, mapped };
}

function remapOptionalId(
  value: string | undefined,
  ids: Map<string, string>,
  allowedFallbackIds: Set<string>,
) {
  if (!value) return undefined;
  return ids.get(value) ?? (allowedFallbackIds.has(value) ? value : undefined);
}

function copyImportedConversations(
  current: Conversation[],
  imported: Conversation[],
  mode: ImportMode,
  projectIds: Map<string, string>,
  allowedProjectIds: Set<string>,
  customGptIds: Map<string, string>,
  allowedCustomGptIds: Set<string>,
) {
  const usedConversationIds = new Set(
    mode === "merge" ? current.map(({ id }) => id) : [],
  );
  const usedMessageIds = new Set(
    mode === "merge"
      ? current.flatMap((conversation) =>
          conversation.messages.map(({ id }) => id),
        )
      : [],
  );
  const conversationIds = new Map<string, string>();
  const copies = imported.map((conversation) => {
    const id = uniqueId(conversation.id, usedConversationIds);
    conversationIds.set(conversation.id, id);
    const projectId = remapOptionalId(
      conversation.projectId,
      projectIds,
      allowedProjectIds,
    );
    const customGptId = remapOptionalId(
      conversation.customGptId,
      customGptIds,
      allowedCustomGptIds,
    );
    const copy: Conversation = {
      ...conversation,
      id,
      messages: conversation.messages.map((message) => ({
        ...message,
        id: uniqueId(message.id, usedMessageIds),
      })),
    };
    if (projectId) copy.projectId = projectId;
    else delete copy.projectId;
    if (customGptId) copy.customGptId = customGptId;
    else delete copy.customGptId;
    return copy;
  });
  return {
    conversationIds,
    conversations: [
      ...(mode === "merge" ? current : []),
      ...copies,
    ].sort((left, right) => right.updatedAt - left.updatedAt),
  };
}

function workspaceWithImportedData(
  current: WorkspaceData,
  imported: WorkspaceData,
  mode: ImportMode,
) {
  const base = mode === "merge" ? parseWorkspaceData(current) : emptyWorkspaceData();

  const projects = mapImportedIds(
    imported.projects,
    new Set(base.projects.map(({ id }) => id)),
  );
  const projectIds = new Set([
    ...base.projects.map(({ id }) => id),
    ...projects.mapped.map(({ id }) => id),
  ]);

  const assets = mapImportedIds(
    imported.assets,
    new Set(base.assets.map(({ id }) => id)),
  );
  const tasks = mapImportedIds(
    imported.tasks,
    new Set(base.tasks.map(({ id }) => id)),
  );
  const customGpts = mapImportedIds(
    imported.customGpts,
    new Set(base.customGpts.map(({ id }) => id)),
  );
  const customGptIds = new Set([
    ...base.customGpts.map(({ id }) => id),
    ...customGpts.mapped.map(({ id }) => id),
  ]);

  const remappedAssets = assets.mapped.map((asset, index) => {
    const source = imported.assets[index]!;
    const projectId = remapOptionalId(
      source.projectId,
      projects.ids,
      projectIds,
    );
    const parentId = source.parentId
      ? assets.ids.get(source.parentId)
      : undefined;
    const copy = { ...asset };
    if (projectId) copy.projectId = projectId;
    else delete copy.projectId;
    if (parentId && parentId !== copy.id) copy.parentId = parentId;
    else delete copy.parentId;
    return copy;
  });

  const remappedTasks = tasks.mapped.map((task, index) => {
    const source = imported.tasks[index]!;
    const projectId = remapOptionalId(
      source.projectId,
      projects.ids,
      projectIds,
    );
    const copy = { ...task };
    if (projectId) copy.projectId = projectId;
    else delete copy.projectId;
    return copy;
  });

  return {
    base,
    projectIds: projects.ids,
    allowedProjectIds: projectIds,
    taskIds: tasks.ids,
    customGptIds: customGpts.ids,
    allowedCustomGptIds: customGptIds,
    workspace: {
      version: 1 as const,
      projects: [...base.projects, ...projects.mapped],
      assets: [...base.assets, ...remappedAssets],
      tasks: [...base.tasks, ...remappedTasks],
      runs: [...base.runs],
      pluginStates:
        mode === "merge"
          ? { ...imported.pluginStates, ...base.pluginStates }
          : { ...imported.pluginStates },
      customGpts: [...base.customGpts, ...customGpts.mapped],
    },
  };
}

/**
 * Applies an inspected transfer as one referentially consistent snapshot.
 * ChatGPT and legacy chat-only backups never clear workspace records, even
 * when "replace" is selected. A v2 CheapLCL workspace backup replaces both
 * chats and workspace records.
 */
export function applyDataTransferImport(
  currentConversations: Conversation[],
  currentWorkspace: WorkspaceData,
  preview: DataTransferPreview,
  mode: ImportMode,
): AppliedDataTransfer {
  const importedWorkspace = preview.workspace
    ? parseWorkspaceData(preview.workspace)
    : null;

  if (!importedWorkspace) {
    return {
      conversations: applyConversationImport(
        currentConversations,
        preview.conversations,
        mode,
      ),
      workspace: parseWorkspaceData(currentWorkspace),
      importedWorkspace: false,
    };
  }

  const prepared = workspaceWithImportedData(
    currentWorkspace,
    importedWorkspace,
    mode,
  );
  const conversations = copyImportedConversations(
    currentConversations,
    preview.conversations,
    mode,
    prepared.projectIds,
    prepared.allowedProjectIds,
    prepared.customGptIds,
    prepared.allowedCustomGptIds,
  );
  const usedRunIds = new Set(prepared.base.runs.map(({ id }) => id));
  const remappedRuns = importedWorkspace.runs.map((run) => {
    const taskId = prepared.taskIds.get(run.taskId);
    const conversationId = run.conversationId
      ? conversations.conversationIds.get(run.conversationId)
      : undefined;
    const copy = {
      ...run,
      id: uniqueId(run.id, usedRunIds),
      taskId: taskId ?? run.taskId,
    };
    if (conversationId) copy.conversationId = conversationId;
    else delete copy.conversationId;
    return copy;
  });

  return {
    conversations: conversations.conversations,
    workspace: parseWorkspaceData({
      ...prepared.workspace,
      runs: [...prepared.workspace.runs, ...remappedRuns],
    }),
    importedWorkspace: true,
  };
}

function readUint32(view: DataView, offset: number) {
  if (offset < 0 || offset + 4 > view.byteLength) {
    throw new DataTransferError("The ZIP directory is corrupt.");
  }
  return view.getUint32(offset, true);
}

function readUint16(view: DataView, offset: number) {
  if (offset < 0 || offset + 2 > view.byteLength) {
    throw new DataTransferError("The ZIP directory is corrupt.");
  }
  return view.getUint16(offset, true);
}

function endOfCentralDirectory(view: DataView) {
  const minimumOffset = Math.max(0, view.byteLength - 65_557);
  for (let offset = view.byteLength - 22; offset >= minimumOffset; offset -= 1) {
    if (readUint32(view, offset) === 0x06054b50) return offset;
  }
  throw new DataTransferError("The selected file is not a supported ZIP archive.");
}

async function inflateDeflateRaw(bytes: Uint8Array) {
  if (typeof DecompressionStream === "undefined") {
    throw new DataTransferError(ZIP_EXTRACTION_HELP);
  }
  const maxExpandedBytes =
    bytes.byteLength > 0
      ? Math.min(
          MAX_ZIP_ENTRY_BYTES,
          bytes.byteLength * MAX_ZIP_COMPRESSION_RATIO,
        )
      : 0;
  try {
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    const stream = new Blob([copy.buffer]).stream().pipeThrough(
      new DecompressionStream("deflate-raw"),
    );
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let expandedBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      expandedBytes += value.byteLength;
      if (
        expandedBytes > MAX_ZIP_ENTRY_BYTES ||
        expandedBytes > maxExpandedBytes
      ) {
        await reader.cancel().catch(() => undefined);
        throw new DataTransferError(
          "conversations.json expanded beyond the safe ZIP size or compression-ratio limit.",
        );
      }
      chunks.push(value);
    }
    const content = new Uint8Array(expandedBytes);
    let offset = 0;
    for (const chunk of chunks) {
      content.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return content;
  } catch (error) {
    if (error instanceof DataTransferError) throw error;
    throw new DataTransferError(ZIP_EXTRACTION_HELP);
  }
}

export async function extractConversationsJsonFromZip(buffer: ArrayBuffer) {
  if (buffer.byteLength > MAX_TRANSFER_FILE_BYTES) {
    throw new DataTransferError(
      "The ZIP is too large to import safely in this browser.",
    );
  }
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const endOffset = endOfCentralDirectory(view);
  const entryCount = readUint16(view, endOffset + 10);
  let centralOffset = readUint32(view, endOffset + 16);
  if (entryCount === 0xffff || centralOffset === 0xffffffff) {
    throw new DataTransferError(
      `ZIP64 archives are not supported. ${ZIP_EXTRACTION_HELP}`,
    );
  }
  const decoder = new TextDecoder("utf-8");

  for (let entryIndex = 0; entryIndex < entryCount; entryIndex += 1) {
    if (readUint32(view, centralOffset) !== 0x02014b50) {
      throw new DataTransferError("The ZIP central directory is corrupt.");
    }
    const flags = readUint16(view, centralOffset + 8);
    const method = readUint16(view, centralOffset + 10);
    const compressedSize = readUint32(view, centralOffset + 20);
    const uncompressedSize = readUint32(view, centralOffset + 24);
    const fileNameLength = readUint16(view, centralOffset + 28);
    const extraLength = readUint16(view, centralOffset + 30);
    const commentLength = readUint16(view, centralOffset + 32);
    const localHeaderOffset = readUint32(view, centralOffset + 42);
    const fileNameStart = centralOffset + 46;
    const fileNameEnd = fileNameStart + fileNameLength;
    if (fileNameEnd > bytes.length) {
      throw new DataTransferError("The ZIP filename entry is corrupt.");
    }
    const fileName = decoder
      .decode(bytes.subarray(fileNameStart, fileNameEnd))
      .replaceAll("\\", "/");
    const isConversationsJson =
      fileName.toLocaleLowerCase() === "conversations.json" ||
      fileName.toLocaleLowerCase().endsWith("/conversations.json");

    if (isConversationsJson) {
      if ((flags & 0x1) !== 0) {
        throw new DataTransferError(
          `Encrypted ZIP archives are not supported. ${ZIP_EXTRACTION_HELP}`,
        );
      }
      if (
        compressedSize > MAX_TRANSFER_FILE_BYTES ||
        uncompressedSize > MAX_ZIP_ENTRY_BYTES ||
        (compressedSize > 0 &&
          uncompressedSize / compressedSize > MAX_ZIP_COMPRESSION_RATIO)
      ) {
        throw new DataTransferError(
          "conversations.json is too large or too highly compressed to import safely.",
        );
      }
      if (readUint32(view, localHeaderOffset) !== 0x04034b50) {
        throw new DataTransferError("The ZIP local header is corrupt.");
      }
      const localNameLength = readUint16(view, localHeaderOffset + 26);
      const localExtraLength = readUint16(view, localHeaderOffset + 28);
      const dataStart =
        localHeaderOffset + 30 + localNameLength + localExtraLength;
      const dataEnd = dataStart + compressedSize;
      if (dataStart < 0 || dataEnd > bytes.length) {
        throw new DataTransferError("The ZIP file data is corrupt.");
      }
      const compressed = bytes.slice(dataStart, dataEnd);
      const content =
        method === 0
          ? compressed
          : method === 8
            ? await inflateDeflateRaw(compressed)
            : null;
      if (!content) {
        throw new DataTransferError(
          `This ZIP compression method is unsupported. ${ZIP_EXTRACTION_HELP}`,
        );
      }
      if (content.byteLength > MAX_ZIP_ENTRY_BYTES) {
        throw new DataTransferError(
          "conversations.json is too large to import safely in this browser.",
        );
      }
      if (
        compressedSize > 0 &&
        content.byteLength / compressedSize > MAX_ZIP_COMPRESSION_RATIO
      ) {
        throw new DataTransferError(
          "conversations.json expanded beyond the safe ZIP compression-ratio limit.",
        );
      }
      if (uncompressedSize !== 0 && content.byteLength !== uncompressedSize) {
        throw new DataTransferError("The ZIP entry size does not match its header.");
      }
      try {
        return new TextDecoder("utf-8", { fatal: true }).decode(content);
      } catch {
        throw new DataTransferError(
          "conversations.json is not valid UTF-8 text.",
        );
      }
    }

    centralOffset =
      fileNameEnd + extraLength + commentLength;
  }

  throw new DataTransferError(
    `The ZIP does not contain conversations.json. ${ZIP_EXTRACTION_HELP}`,
  );
}

export async function inspectConversationTransferFile(
  file: Blob & { name?: string },
) {
  if (file.size > MAX_TRANSFER_FILE_BYTES) {
    throw new DataTransferError(
      "The selected export is too large to import safely in this browser.",
    );
  }
  const fileName = file.name?.toLocaleLowerCase() ?? "";
  const buffer = await file.arrayBuffer();
  const signature =
    buffer.byteLength >= 4 ? new DataView(buffer).getUint32(0, true) : 0;
  const isZip =
    fileName.endsWith(".zip") ||
    signature === 0x04034b50 ||
    signature === 0x06054b50;
  const jsonText = isZip
    ? await extractConversationsJsonFromZip(buffer)
    : new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText) as unknown;
  } catch {
    throw new DataTransferError(
      "The selected conversations file is not valid JSON.",
    );
  }
  return previewConversationTransfer(parsed);
}
