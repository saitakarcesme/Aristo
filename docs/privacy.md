# Privacy model

CheapGPT is designed for a single local user.

- Conversation history is stored primarily in the browser’s `cheapgpt-chat`
  IndexedDB database.
- Projects, Library/Images files, local Sites HTML, Scheduled tasks and runs,
  plugin state, and custom GPT definitions are stored in the
  `cheapgpt-workspace` IndexedDB database.
- localStorage is a compatibility fallback when IndexedDB is unavailable and a
  migration source for older conversation data.
- Existing history from the pre-rename namespace is migrated once on first load.
- Model requests are sent to the same-origin CheapGPT route and then to the local
  Ollama daemon.
- There is no remote analytics SDK, account system, remote database, or cloud
  model fallback. The development server may expose a local-only
  `/api/system-metrics` endpoint for GPU/CPU status; those readings are not
  transmitted by CheapGPT.
- Text attachments and supported project text files are read in the browser and
  included only in requests to the selected local model.
- CheapGPT and ChatGPT import files are parsed in the browser. ChatGPT import is
  focused on the visible text path; files, images, voice data, tool output,
  citations, canvases, and alternate branches may not be transferred.
- A CheapGPT full-workspace export includes local chats, assets and their text
  or data URLs, projects, schedules and run history, plugin state, and custom
  GPT instructions. Treat that downloaded JSON as sensitive local data.
- Third-party connectors are not included in the local catalog. CheapGPT ships
  no provider OAuth credentials and stores no external account tokens.
- The CheapGPT wordmark currently requests OpenAI Sans from
  `https://cdn.openai.com/` at runtime. This reveals the normal network metadata
  of a font request to that host. The remaining UI uses the local system font
  stack.
- Clearing site data removes the local history.

This design does not make the computer itself a security boundary. Anyone with
access to the browser profile may be able to read its IndexedDB or localStorage
data. Sensitive deployments should use operating-system account protection and
encrypted disks.
