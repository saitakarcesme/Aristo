# Privacy model

Aristo is designed for a single local user.

- Conversation history is stored in the browser under `aristo.chat.v1`.
- Model requests are sent to the same-origin Aristo route and then to the local
  Ollama daemon.
- There is no analytics SDK, account system, telemetry endpoint, remote
  database, or cloud model fallback.
- Text attachments are read in the browser and included only in the local model
  request for the current conversation.
- Clearing site data removes the local history.

This design does not make the computer itself a security boundary. Anyone with
access to the browser profile may be able to read its local storage. Sensitive
deployments should use operating-system account protection and encrypted disks.
