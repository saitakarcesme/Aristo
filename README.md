# CheapGPT

CheapGPT is a private, local-first chat application with a familiar signed-in
conversation interface. It discovers every model returned by your local Ollama
installation, preserves each full model name, and streams replies through a
same-origin server route.

## Requirements

- Windows, macOS, or Linux
- Node.js 22.13 or newer
- [Ollama](https://ollama.com/) running on `127.0.0.1:11434`
- At least one installed model (`ollama list`)

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by the development server. The default is usually
`http://localhost:3000`.

To install the recommended RTX 3090 model set:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\pull-rtx3090-models.ps1
```

## Product scope

- Signed-in CheapGPT shell without login or upgrade prompts
- Device-local chat history with search, rename, delete, feedback, and
  regeneration
- Five intelligence levels with automatic local-model selection, plus a picker
  for choosing any installed Ollama model directly
- Streaming text generation with stop and regenerate
- Text-file attachments and browser speech input when available
- Defensive suppression of hidden model reasoning
- Token-usage profile with daily and weekly activity inspection
- Local Library and Images views with folders, notes, uploads, previews,
  downloads, rename, and delete
- Projects with chats, files, custom instructions, and project-only memory
- Once, daily, and weekly Scheduled tasks with model/project selection and run
  history
- Built-in Plugins plus persistent custom GPTs with instructions and starters
- Local HTML Sites with create, edit, sandboxed preview, download, and delete
- Versioned full-workspace CheapGPT backup plus ChatGPT JSON/ZIP chat import
- Responsive desktop and mobile layouts

Scheduled tasks are executed by the browser while CheapGPT is open; this
release does not install an operating-system background service. The Plugins
catalog contains only tools that actually run on this device. Third-party
connectors are not shown because CheapGPT does not ship provider OAuth
credentials or an authorization backend.

ChatGPT import focuses on the visible text conversation path. Files, images,
voice data, tool output, citations, canvases, and alternate branches may not be
copied from an export.

CheapGPT backups contain conversations, Library/Images/Sites assets, projects,
Scheduled tasks and run history, plugin states, and custom GPTs. Older
chat-only CheapGPT exports remain importable.

## Quality checks

```bash
npm run lint
npm run test
```

The test command runs strict type checks, unit tests, a production build, and
source/bundle contract tests. See [docs/testing.md](docs/testing.md) for the
complete validation story.

## Privacy

Chats and workspace data stay in browser IndexedDB on the current device, with
localStorage used only as a compatibility fallback and migration source. Model
discovery and generation requests are proxied only to the local Ollama service.
CheapGPT does not include remote analytics, accounts, cloud storage, or a
remote model provider.

For exact wordmark metrics, the interface currently loads OpenAI Sans at
runtime from `cdn.openai.com`; the rest of the application uses the local
system font stack. See [docs/privacy.md](docs/privacy.md) for storage, import,
connector, and network details.
