import assert from "node:assert/strict";
import test from "node:test";
import {
  conversationUrl,
  markdownFilename,
  sharedClipboardText,
} from "../app/lib/share.ts";

test("conversationUrl creates a local encoded chat URL with an optional response anchor", () => {
  assert.equal(
    conversationUrl("http://localhost:3002", "chat id", "message-1"),
    "http://localhost:3002/c/chat%20id#message-message-1",
  );
  assert.equal(
    conversationUrl("http://localhost:3002", "chat id"),
    "http://localhost:3002/c/chat%20id",
  );
});

test("sharedClipboardText includes response content and its local URL", () => {
  assert.equal(
    sharedClipboardText("  **Hello**  ", "http://localhost:3002/c/one"),
    "**Hello**\n\nhttp://localhost:3002/c/one",
  );
  assert.equal(
    sharedClipboardText("", "http://localhost:3002/c/one"),
    "http://localhost:3002/c/one",
  );
});

test("markdownFilename creates a safe useful response filename", () => {
  assert.equal(
    markdownFilename('  My: "unsafe" / response?  '),
    "my-unsafe-response.md",
  );
  assert.equal(markdownFilename(""), "cheapgpt-response.md");
});
