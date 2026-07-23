# Ollama integration

The browser calls the same-origin `GET /api/ollama` route. That route requests
`GET /api/tags` from the configured local Ollama backend every time the picker
refreshes. The full `name` field is used as the label and request model; tags
such as `:latest` are never removed. The default backend is the
`127.0.0.1:11434` service used by a normal local `ollama list` command.

The intelligence menu maps its five levels to:

| Intelligence | Preferred model |
|---|---|
| Instant | `aya-expanse:8b` |
| Medium | `ministral-3:14b` |
| High | `gpt-oss:20b` |
| Extra High | `qwen3.5:27b` |
| Pro | `qwen3.6:27b` |

If a preferred model is missing, CheapGPT walks the nearby tier mappings and
then falls back to the first discovered model. Choosing a specific model in the
full Ollama list sets a direct override.

The browser posts generation to same-origin `POST /api/ollama`; the route
forwards a streaming `POST /api/chat` request to Ollama. The application sends
the bounded visible user/assistant transcript, text attachments, applicable
project description/instructions/text files, and enabled skill instructions.
Scheduled tasks use the same generation path while CheapGPT is open. An
AbortController stops the upstream request when the user presses stop or opens
a new chat.

If the model emits a `thinking` field, CheapGPT ignores it. If the model embeds
reasoning inside `<think>` or `<thinking>` tags, a stateful filter removes the
block even when tags are split across network chunks.

The RTX 3090 helper installs the full recommended 20-model set:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\pull-rtx3090-models.ps1
```

Troubleshooting:

1. Confirm `ollama list` works in a terminal.
2. Confirm the Ollama service listens on port `11434`.
3. Open the model picker and choose **Refresh models**.
4. If a model was removed, select another installed model.
