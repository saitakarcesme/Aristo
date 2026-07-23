# Testing

CheapGPT has four verification layers.

1. `npm run typecheck` validates strict TypeScript contracts.
2. `npm run test:unit` covers storage, attachments, titles, conversation
   updates, streaming frame decoding, and reasoning suppression.
3. `npm run build` compiles all pages and the Ollama route.
4. `npm run test:contracts` checks branding, forbidden surfaces, measured CSS
   tokens, routing, persistence, and the production client bundle.

Before publishing, also run `npm run lint`, open the app at desktop and mobile
sizes, verify every `ollama list` model appears, send a real prompt, stop a
stream, regenerate it, reload the page, and confirm the chat remains.

The browser audit should verify that “Reasoning”, guest login prompts, settings,
plans, images, plugins, and deep-research navigation are not visible.
