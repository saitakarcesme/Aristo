import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFile } from "./helpers/source-tree.mjs";

test("assistant waiting state uses one pulsing white point", async () => {
  const [component, styles] = await Promise.all([
    readProjectFile("app/components/LoadingDots.tsx"),
    readProjectFile("app/styles/messages.css"),
  ]);

  assert.match(component, /thinking-pulse/);
  assert.equal((component.match(/<span/g) ?? []).length, 2);
  assert.match(styles, /width:\s*14px/);
  assert.match(styles, /height:\s*14px/);
  assert.match(styles, /background:\s*#ffffff/i);
  assert.match(styles, /@keyframes thinking-pulse/);
});
