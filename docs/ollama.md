# Ollama integration

CheapGPT discovers models from `GET /api/tags` every time the picker refreshes.
The full `name` field is used as the label and request model; tags such as
`:latest` are never removed. The route connects to the same default
`127.0.0.1:11434` service used by a normal local `ollama list` command, so a
second daemon does not leak unrelated models into the picker.

Generation uses `POST /api/chat` with streaming enabled. The application sends
the visible user and assistant transcript plus text attachment context. An
AbortController stops the upstream request when the user presses stop or opens
a new chat.

If the model emits a `thinking` field, CheapGPT ignores it. If the model embeds
reasoning inside `<think>` or `<thinking>` tags, a stateful filter removes the
block even when tags are split across network chunks.

Troubleshooting:

1. Confirm `ollama list` works in a terminal.
2. Confirm the Ollama service listens on port `11434`.
3. Open the model picker and choose **Refresh models**.
4. If a model was removed, select another installed model.
