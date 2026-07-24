# Data model

Conversation and workspace data are versioned separately. The authoritative
definitions live in `app/lib/types.ts` and `app/lib/workspace-types.ts`; the
following is a compact representation.

```ts
type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  status: "complete" | "streaming" | "stopped" | "error";
  attachments?: TextAttachment[];
  feedback?: "up" | "down" | null;
  error?: string;
  completedAt?: number;
  usage?: {
    promptTokens: number;
    outputTokens: number;
    totalTokens: number;
    totalDurationNs: number;
    model: string;
  };
};

type Conversation = {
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
```

The conversation envelope is:

```ts
type PersistedCheapLCLState = {
  version: 1;
  activeConversationId: string | null;
  conversations: Conversation[];
  preferences: {
    intelligenceLevel: "instant" | "medium" | "high" | "extra-high" | "pro";
    modelOverride: string;
    sidebarCollapsed: boolean;
  };
};
```

Workspace persistence uses a second envelope:

```ts
type WorkspaceData = {
  version: 1;
  projects: Project[];
  assets: LibraryAsset[];
  tasks: ScheduledTask[];
  runs: ScheduledRun[];
  pluginStates: Record<string, "enabled" | "disabled" | "uninstalled">;
  customGpts: CustomGPT[];
};
```

Projects carry name, description, instructions, timestamps, and optional
project-only memory. Library assets represent images, documents, folders,
project files, notes, and local HTML sites. Scheduled tasks contain a once,
daily, or weekly schedule, time zone, optional model/project, enabled state, and
next/last run timestamps. Scheduled runs record their status, timing,
conversation, and any error. Custom GPT records contain a name, description,
system instructions, conversation starters, enabled state, and timestamps.

Hydration discards malformed records and
converts interrupted `streaming` messages to `stopped`. Hidden model reasoning
is never part of this model and therefore never reaches browser storage.
Workspace hydration removes broken references, deduplicates run occurrences,
and reconciles stale interrupted runs.

Portable full backups use the `cheaplcl-workspace` format at version 2. They
contain sanitized conversations plus the complete version-1 workspace
envelope. Imports continue to accept the older `cheaplcl-conversations`
version-1 format. Merge imports remap colliding IDs together with their
cross-record references; replace imports clear workspace data only when the
selected file is a full workspace backup.
