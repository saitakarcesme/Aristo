# Architecture

CheapGPT keeps the application intentionally small and local.

```text
Browser UI
├─ signed-in shell and responsive sidebar
├─ local conversation controller
├─ streaming frame decoder
└─ localStorage persistence
        │
        ▼
/api/ollama
├─ GET  /api/tags discovery
├─ POST /api/chat streaming proxy
└─ reasoning-content filter
        │
        ▼
Local Ollama daemon
```

The server route exists to avoid browser CORS configuration and to keep local
backend details out of the UI. The browser stores only conversations, the
selected model name, the active chat, and the sidebar preference.

The UI is split by responsibility: `components` renders the product, `hooks`
connect browser capabilities, and `lib` contains testable domain logic. The
root `CheapGPTApp` coordinates generation tokens so an old or cancelled stream
cannot overwrite a newer reply.
