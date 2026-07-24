# Release checklist

- [ ] `ollama list` and the model picker contain the same full names.
- [ ] All five intelligence levels resolve to an installed model or a documented
      fallback, and direct model override works.
- [ ] A real local response streams and can be stopped.
- [ ] No reasoning disclosure or hidden thought text is visible.
- [ ] New chat, select, rename, delete, regenerate, copy, and feedback work.
- [ ] Search finds both conversation titles and visible message text.
- [ ] Reloading restores conversations, preferences, projects, library assets,
      scheduled tasks, run history, sites, and plugin/skill state.
- [ ] Daily and weekly token activity exposes exact values on pointer hover and
      keyboard focus.
- [ ] Library and Images upload, search, preview, download, rename, and delete
      local assets; nested-folder deletion is confirmed.
- [ ] Projects create, edit, delete, open chats, attach files, apply instructions,
      and respect project-only memory.
- [ ] Scheduled tasks create, edit, toggle, delete, run now, create conversations,
      and record success/failure history while CheapLCL is open.
- [ ] Every listed plugin opens a working local feature; local skills install
      and enable correctly. No unavailable connector cards are shown.
- [ ] Sites create, edit, search, sandbox-preview, download, and delete local
      HTML.
- [ ] CheapLCL JSON export round-trips. ChatGPT JSON and ZIP imports clearly
      disclose that only the visible text path is expected to transfer.
- [ ] Desktop and mobile layouts match the measured geometry.
- [ ] Dialog focus traps, Escape handling, reduced motion, and keyboard
      navigation are verified.
- [ ] Type checks, unit tests, lint, build, and contract tests pass.
- [ ] Every intended new source, style, test, and documentation file is staged;
      generated output and local state remain ignored.
- [ ] The pushed remote SHA matches the verified local SHA.
