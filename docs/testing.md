# Testing

CheapGPT has four verification layers.

1. `npm run typecheck` validates strict TypeScript contracts.
2. `npm run test:unit` covers conversation and workspace storage, search,
   attachments, titles, token usage, scheduled recurrence and run claiming,
   data-transfer parsing, streaming frame decoding, and reasoning suppression.
3. `npm run build` compiles all pages and the Ollama route.
4. `npm run test:contracts` checks branding, measured CSS tokens, persistence,
   dialogs, profile interactions, Library, Projects, Scheduled, Plugins,
   Images, GPTs, Sites, data transfer, routing, and the production client
   bundle.

The complete automated gate is:

```bash
npm run lint
npm test
```

Before publishing, open the app at desktop and mobile sizes and verify these
real browser flows:

1. Confirm every `ollama list` model appears. Exercise each intelligence level,
   a direct model override, a real streamed prompt, stop, and regenerate.
2. Create several chats, search title and message text, rename and delete, then
   reload and confirm durable IndexedDB restoration.
3. Inspect daily and weekly profile activity with both hover and keyboard focus.
4. Exercise Library/Images asset CRUD, project CRUD and a real project-context
   reply, and Sites HTML CRUD/preview/download.
5. Create, edit, disable, re-enable, run, and delete a Scheduled task. Confirm
   its conversation and run history. Scheduled execution must be tested with
   CheapGPT open because there is no background operating-system service.
6. Open every listed plugin and install/enable local skills. Confirm the catalog
   contains no unavailable or simulated external connector.
7. Round-trip a full CheapGPT workspace backup in merge and replace modes.
   Confirm chats, Library/Sites assets, projects, schedules and run history,
   plugin state, and custom GPTs survive, including colliding cross-record IDs.
   Inspect older CheapGPT chat-only exports and ChatGPT JSON/ZIP imports; confirm
   chat-only replace leaves workspace data intact and the visible-text
   limitation is shown.
8. Verify dialog focus trapping, Escape behavior, sidebar collapse, reduced
   motion, and the measured hover/focus states.
