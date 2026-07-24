import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("custom GPT surface exposes real CRUD, search, enabled state, and starters", async () => {
  const viewSource = await readProjectFile("app/components/GPTsView.tsx");
  for (const fragment of [
    "Search GPTs",
    "Create GPT",
    "Edit GPT",
    "Delete GPT?",
    "System instructions",
    "Conversation starters",
    "onAddCustomGpt",
    "onUpdateCustomGpt",
    "onDeleteCustomGpt",
    "onToggleCustomGpt",
    "onUseCustomGpt",
  ]) {
    assert.match(viewSource, new RegExp(fragment.replace(/[?]/g, "\\?")));
  }
});

test("custom GPT dialogs and menus retain keyboard and modal semantics", async () => {
  const viewSource = await readProjectFile("app/components/GPTsView.tsx");
  for (const fragment of [
    'role="menu"',
    'role="menuitem"',
    'aria-haspopup="menu"',
    'role={dialog.type === "delete" ? "alertdialog" : "dialog"}',
    'aria-modal="true"',
    'event.key === "Escape"',
    'event.key === "ArrowDown"',
    'event.key === "ArrowUp"',
    'event.key === "Home"',
    'event.key === "End"',
  ]) {
    assert.ok(viewSource.includes(fragment), `missing ${fragment}`);
  }
});

test("using a custom GPT starts a chat and injects its system instructions", async () => {
  const appSource = await readProjectFile("app/CheapLCLApp.tsx");
  assert.ok(appSource.includes("<GPTsView"));
  assert.ok(appSource.includes("startCustomGptChat"));
  assert.ok(appSource.includes("customGptId: pendingCustomGptId"));
  assert.ok(appSource.includes("Custom GPT system instructions:"));
  assert.ok(
    appSource.includes("candidate.id === conversation.customGptId,"),
  );
  assert.ok(
    appSource.indexOf("Custom GPT system instructions:") <
      appSource.indexOf("Project file:"),
    "custom GPT instructions must survive context truncation before project files",
  );
});

test("custom GPT cards and dialogs have responsive and reduced-motion styles", async () => {
  const styleSource = await readProjectFile("app/styles/custom-gpts.css");
  assert.ok(styleSource.includes(".gpts-grid"));
  assert.ok(styleSource.includes(".workspace-dialog--gpt"));
  assert.ok(styleSource.includes("@media (max-width: 760px)"));
  assert.ok(styleSource.includes("@media (prefers-reduced-motion: reduce)"));
});
