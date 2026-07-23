# Architecture

CheapGPT keeps generation and durable product data local while separating chat
state from workspace state.

```text
Browser UI
├─ chat, search, profile, Library, Projects, Scheduled, Plugins, GPTs, and Sites
├─ local conversation controller and streaming frame decoder
├─ client-side ChatGPT/CheapGPT import and export
├─ IndexedDB: cheapgpt-chat
│   └─ conversations, active chat, model/intelligence, sidebar preference
├─ IndexedDB: cheapgpt-workspace
│   └─ projects, assets, tasks, runs, plugin/skill state
├─ localStorage compatibility fallback and legacy migration
└─ open-tab coordination
    ├─ BroadcastChannel for workspace updates
    └─ Web Locks for scheduled-run claiming when supported
        │
        ▼
/api/ollama
├─ proxies GET /api/tags model discovery
├─ proxies POST /api/chat streaming generation
├─ adds project, file, and enabled-skill context
└─ suppresses explicit and tagged reasoning content
        │
        ▼
Local Ollama daemon
```

The server route exists to avoid browser CORS configuration and to keep local
backend details out of the UI. The browser sends the selected model’s backend
identifier, visible conversation history, and bounded contextual instructions
to this same-origin route.

Scheduled tasks are a browser feature. An open CheapGPT tab scans for due work
at a short interval and uses Web Locks, where available, to reduce duplicate
execution across tabs. Workspace updates are broadcast to other open tabs.
Closing every CheapGPT tab stops scheduled execution; there is no background
daemon in this release.

Conversation and workspace databases fall back to localStorage when IndexedDB
is blocked or unavailable. A successful IndexedDB workspace write removes its
stale fallback copy. Import/export parsing also occurs in the browser.

The UI is split by responsibility: `components` renders the product, `hooks`
connect browser capabilities, and `lib` contains testable domain logic. The
root `CheapGPTApp` coordinates generation tokens so an old or cancelled stream
cannot overwrite a newer reply.
