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
- New chat as the only primary navigation action
- Device-local chat history, rename, and delete
- Complete dynamic Ollama model picker
- Streaming text generation with stop and regenerate
- Text-file attachments and browser speech input when available
- Defensive suppression of hidden model reasoning
- Responsive desktop and mobile layouts

Images, plugins, deep research, plans, settings, and other placeholder surfaces
are intentionally not part of this release.

## Quality checks

```bash
npm run lint
npm run test
```

The test command runs strict type checks, unit tests, a production build, and
source/bundle contract tests. See [docs/testing.md](docs/testing.md) for the
complete validation story.

## Privacy

Chats stay in browser storage on the current device. Model discovery and
generation requests are proxied only to the local Ollama service. CheapGPT does
not include analytics, accounts, cloud storage, or a remote model provider.
