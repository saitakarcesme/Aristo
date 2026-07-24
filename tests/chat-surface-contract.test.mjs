import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("active chat header exposes real share, rename, and delete actions", async () => {
  const [header, app, share, css] = await Promise.all([
    readProjectFile("app/components/Header.tsx"),
    readProjectFile("app/CheapLCLApp.tsx"),
    readProjectFile("app/lib/share.ts"),
    readProjectFile("app/styles/header.css"),
  ]);

  assert.match(header, /aria-label="Share chat"/);
  assert.match(header, /aria-label="More chat actions"/);
  assert.match(header, /role="menuitem"[\s\S]*Rename/);
  assert.match(header, /role="menuitem"[\s\S]*Delete/);
  assert.match(header, /<RenameDialog/);
  assert.match(header, /<ConfirmDialog/);
  assert.match(app, /conversation=\{activeView === "chat" \? activeConversation : null\}/);
  assert.match(app, /onDeleteConversation=\{deleteConversation\}/);
  assert.match(share, /navigator\.share/);
  assert.match(share, /navigator\.clipboard\?\.writeText/);
  assert.match(css, /\.desktop-chat-actions/);
  assert.match(css, /\.header-chat-menu/);
});

test("assistant responses expose share and an accessible menu of real local actions", async () => {
  const [actions, turn, share, css] = await Promise.all([
    readProjectFile("app/components/MessageActions.tsx"),
    readProjectFile("app/components/MessageTurn.tsx"),
    readProjectFile("app/lib/share.ts"),
    readProjectFile("app/styles/messages.css"),
  ]);

  for (const label of [
    "Share response",
    "More response actions",
    "Copy as Markdown",
    "Download response",
    "Copy link",
  ]) {
    assert.ok(actions.includes(label), `${label} must be available`);
  }
  assert.match(actions, /aria-haspopup="menu"/);
  assert.match(actions, /event\.key === "Escape"/);
  assert.match(actions, /event\.key === "Home"/);
  assert.match(actions, /event\.key === "End"/);
  assert.match(actions, /event\.key !== "ArrowDown"/);
  assert.match(turn, /id=\{`message-\$\{message\.id\}`\}/);
  assert.match(share, /new Blob\(\[content\]/);
  assert.match(share, /URL\.revokeObjectURL/);
  assert.match(css, /\.message-actions-menu/);
});

test("empty chat starters write real prompts into and focus the composer", async () => {
  const [emptyState, chatView, composer, css] = await Promise.all([
    readProjectFile("app/components/EmptyState.tsx"),
    readProjectFile("app/components/ChatView.tsx"),
    readProjectFile("app/components/Composer.tsx"),
    readProjectFile("app/styles/home.css"),
  ]);

  for (const label of [
    "Create an image",
    "Write or edit",
    "Look something up",
  ]) {
    assert.ok(emptyState.includes(label), `${label} starter must be visible`);
  }
  assert.match(emptyState, /onStarterSelect\(starter\.prompt\)/);
  assert.match(chatView, /onPromptChange\(starterPrompt\)/);
  assert.match(chatView, /setComposerFocusRequest/);
  assert.match(chatView, /prompt\.length === 0 && attachments\.length === 0/);
  assert.match(chatView, /showStarterActions=\{showStarterActions\}/);
  assert.match(emptyState, /\{showStarterActions && \(/);
  assert.match(composer, /textarea\.focus\(\)/);
  assert.match(composer, /textarea\.setSelectionRange/);
  assert.doesNotMatch(
    composer,
    /Boolean\(selectedModel\)\s*&&\s*!generating/,
  );
  assert.match(css, /\.starter-actions/);
});
