export type ChatRole = "user" | "assistant";

export type MessageStatus = "complete" | "streaming" | "stopped" | "error";

export type MessageFeedback = "up" | "down" | null;

export type IntelligenceLevel =
  | "instant"
  | "medium"
  | "high"
  | "extra-high"
  | "pro";

export type TextAttachment = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  content: string;
};

export type MessageTokenUsage = {
  promptTokens: number;
  outputTokens: number;
  totalTokens: number;
  totalDurationNs: number;
  model: string;
};

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: number;
  status: MessageStatus;
  attachments?: TextAttachment[];
  feedback?: MessageFeedback;
  error?: string;
  completedAt?: number;
  usage?: MessageTokenUsage;
};

export type Conversation = {
  id: string;
  title: string;
  model: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  projectId?: string;
  customGptId?: string;
  source?: "local" | "chatgpt-import" | "scheduled";
};

export type OllamaModelDetails = {
  format?: string;
  family?: string;
  families?: string[];
  parameter_size?: string;
  quantization_level?: string;
};

export type OllamaModel = {
  id: string;
  name: string;
  model: string;
  modifiedAt?: string;
  size?: number;
  digest?: string;
  details?: OllamaModelDetails;
  backendId: string;
  backendLabel: string;
};

export type OllamaBackendHealth = {
  id: string;
  label: string;
  connected: boolean;
  latencyMs: number | null;
  modelCount: number;
  error?: string;
};

export type ModelsResponse = {
  connected: boolean;
  models: OllamaModel[];
  backends: OllamaBackendHealth[];
};

export type StreamContentFrame = {
  type: "content";
  content: string;
};

export type StreamDoneFrame = {
  type: "done";
  done: true;
  model: string;
  promptTokens: number;
  outputTokens: number;
  totalDuration: number;
};

export type StreamErrorFrame = {
  type: "error";
  error: string;
};

export type OllamaStreamFrame =
  | StreamContentFrame
  | StreamDoneFrame
  | StreamErrorFrame;

export type CheapLCLPreferences = {
  intelligenceLevel: IntelligenceLevel;
  modelOverride: string;
  sidebarCollapsed: boolean;
};

export type PersistedCheapLCLState = {
  version: 1;
  activeConversationId: string | null;
  conversations: Conversation[];
  preferences: CheapLCLPreferences;
};
