# Data model

`Conversation` owns its model name, timestamps, title, and ordered messages.
`ChatMessage` stores a role, visible content, status, timestamp, optional text
attachments, and optional local feedback.

The persisted envelope is versioned:

```ts
type PersistedCheapGPTState = {
  version: 1;
  activeConversationId: string | null;
  conversations: Conversation[];
  preferences: {
    selectedModel: string;
    sidebarCollapsed: boolean;
  };
};
```

Hydration discards malformed records, caps conversations and messages, and
converts interrupted `streaming` messages to `stopped`. Hidden model reasoning
is never part of this model and therefore never reaches browser storage.
