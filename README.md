# Aristo

Aristo is a local-first research workspace powered by the models already installed in [Ollama](https://ollama.com). It pairs a calm, editorial interface with visible research checkpoints, long-running sessions, a searchable local archive, real device telemetry, and multi-format export.

![Aristo interface background](public/aristo-binary-portrait.png)

## What it includes

- Ollama model discovery from `ollama list` through the local API
- Eight research windows: Instant, 10 min, 1 hour, 2 hours, 6 hours, 10 hours, 24 hours, and Continuous
- Repeated refinement passes for bounded and continuous research sessions
- Pause, resume, stop, retry, regenerate, rename, delete, copy, and local autosave
- Visible activity checkpoints without exposing private model chain-of-thought
- Text, Markdown, CSV, JSON, HTML, and XML context attachments
- PDF, Markdown, TXT, DOCX, XLSX, and PPTX exports
- Archive search and status filters
- Real NVIDIA GPU telemetry through `nvidia-smi`, with a portable CPU/Apple processor fallback
- Token, streak, longest-session, and active-research dashboard views
- Collapsible desktop navigation, mobile drawer, keyboard shortcuts, and reduced-motion support

## Run locally

Requirements:

- Node.js 22.13 or newer
- [Ollama](https://ollama.com) running on `127.0.0.1:11434`
- At least one installed model (`ollama list`)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Useful checks:

```bash
npm run lint
npm run build
npm test
```

## How research sessions work

Instant research performs one local synthesis pass. Timed research keeps improving the saved draft until the selected window ends; Continuous keeps working until it is paused or stopped. Progress, completed passes, token counts, attachments, and the latest draft are saved in the browser so an interrupted tab can resume when Aristo and the same Ollama model are available again.

Aristo does not pretend that a local model has browsed the web. The model is instructed to separate established knowledge, synthesis, uncertainty, and claims that need current source verification. A live retrieval layer can be added later without changing the interface contract.

## Local data and privacy

- Research records and drafts stay in browser storage on the current device.
- Prompts and supported text attachments are sent only to the local Ollama server.
- GPU/processor metrics are read by the local development server and are not uploaded.
- Deleting a running research aborts its Ollama request before removing the local record.

## Project shape

- `app/AristoApp.tsx` — interactive research workspace
- `app/api/ollama/route.ts` — local Ollama discovery and generation bridge
- `app/globals.css` — editorial visual system and responsive behavior
- `vite.config.ts` — local hardware telemetry and vinext runtime
- `tests/rendered-html.test.mjs` — rendered product and starter-cleanup checks

The application uses Next.js App Router semantics through vinext and keeps the Cloudflare-compatible project shell supplied by Sites.
