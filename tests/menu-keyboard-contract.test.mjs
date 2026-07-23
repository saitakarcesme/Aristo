import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

const MENU_KEYS = ["ArrowDown", "ArrowUp", "Home", "End", "Escape", "Tab"];

test("conversation action menu implements the complete keyboard contract", async () => {
  const source = await readProjectFile(
    "app/components/ConversationItem.tsx",
  );

  for (const key of MENU_KEYS) {
    assert.match(source, new RegExp(`event\\.key[^\\n]*"${key}"`));
  }
  assert.match(source, /aria-haspopup="menu"/);
  assert.match(source, /initialMenuFocusRef/);
  assert.match(source, /menuButtonRef\.current\.focus\(\)/);
  assert.match(source, /event\.composedPath\(\)\.includes\(wrapper\)/);
});

test("library New menu implements roving focus and safe dismissal", async () => {
  const source = await readProjectFile("app/components/LibraryView.tsx");

  for (const key of MENU_KEYS) {
    assert.match(source, new RegExp(`event\\.key[^\\n]*"${key}"`));
  }
  assert.match(source, /aria-haspopup="menu"/);
  assert.match(source, /initialNewMenuFocusRef/);
  assert.match(source, /newMenuButtonRef\.current\.focus\(\)/);
  assert.match(source, /event\.composedPath\(\)\.includes\(menu\)/);
  assert.match(source, /type="file"\s+tabIndex=\{-1\}/);
});
