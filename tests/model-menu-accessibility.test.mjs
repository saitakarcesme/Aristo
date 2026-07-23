import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("model menus expose roving keyboard navigation and focus return", async () => {
  const [selector, menu] = await Promise.all([
    readProjectFile("app/components/ModelSelector.tsx"),
    readProjectFile("app/components/ModelMenu.tsx"),
  ]);

  assert.match(selector, /aria-haspopup="menu"/);
  assert.match(selector, /closeMenuAndRestoreFocus/);
  assert.match(selector, /triggerRef\.current\?\.focus/);
  assert.match(menu, /role="menuitemradio"/);
  assert.match(menu, /tabIndex=/);

  for (const key of [
    "ArrowDown",
    "ArrowUp",
    "Home",
    "End",
    "Enter",
    "ArrowRight",
    "ArrowLeft",
    "Escape",
  ]) {
    assert.match(menu, new RegExp(`event\\.key === "${key}"`));
  }

  assert.match(menu, /primaryItemRefs\.current\[modelRowIndex\]\?\.focus/);
});
