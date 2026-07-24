import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import {
  normalizeChatSearchValue,
  searchConversations,
} from "../app/lib/chat-search.ts";
import type { Conversation } from "../app/lib/types.ts";

const conversations: Conversation[] = [
  {
    id: "chat-istanbul",
    title: "Çağrı Notları",
    model: "local",
    createdAt: 1,
    updatedAt: 2,
    messages: [
      {
        id: "message-1",
        role: "user",
        content: "İstanbul'daki proje toplantısını yarın yapalım.",
        createdAt: 1,
        status: "complete",
      },
    ],
  },
  {
    id: "chat-model",
    title: "Model seçimi",
    model: "local",
    createdAt: 3,
    updatedAt: 4,
    messages: [
      {
        id: "message-2",
        role: "assistant",
        content: "RTX 3090 için uygun seçenekler bunlar.",
        createdAt: 3,
        status: "complete",
      },
    ],
  },
];

test("chat search is case and diacritic insensitive", () => {
  assert.equal(normalizeChatSearchValue("  ÇAĞRI  "), "cagri");
  assert.deepEqual(
    searchConversations(conversations, "cagri").map(
      (result) => result.conversation.id,
    ),
    ["chat-istanbul"],
  );
  assert.deepEqual(
    searchConversations(conversations, "ISTANBUL").map(
      (result) => result.conversation.id,
    ),
    ["chat-istanbul"],
  );
});

test("chat search includes visible message content and a useful snippet", () => {
  const [result] = searchConversations(conversations, "3090");
  assert.equal(result?.conversation.id, "chat-model");
  assert.match(result?.snippet ?? "", /^CheapLCL: .*RTX 3090/);
  assert.deepEqual(
    searchConversations(conversations, "").map(
      (result) => result.conversation.id,
    ),
    ["chat-istanbul", "chat-model"],
  );
});

test("search dialog keeps the measured modal geometry and keyboard behavior", async () => {
  const [dialog, sidebar, styles] = await Promise.all([
    readFile(
      new URL("../app/components/SearchDialog.tsx", import.meta.url),
      "utf8",
    ),
    readFile(new URL("../app/components/Sidebar.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/styles/dialogs.css", import.meta.url), "utf8"),
  ]);

  assert.match(dialog, /createPortal/);
  assert.match(dialog, /useFocusTrap/);
  assert.match(dialog, /event\.key === "ArrowDown"/);
  assert.match(dialog, /event\.key === "ArrowUp"/);
  assert.match(dialog, /event\.key === "Enter"/);
  assert.match(dialog, /placeholder="Search\.\.\."/);
  assert.doesNotMatch(sidebar, /className="sidebar-search"/);
  assert.doesNotMatch(sidebar, /No matching chats/);
  assert.match(styles, /width:\s*720px/);
  assert.match(styles, /height:\s*462px/);
  assert.match(styles, /max-width:\s*calc\(100vw - 32px\)/);
  assert.match(styles, /max-height:\s*calc\(100svh - 32px\)/);
  assert.match(styles, /transform:\s*translateY\(-24px\)/);
  assert.match(styles, /background:\s*#212121/);
  assert.match(styles, /border-radius:\s*16px/);
  assert.match(styles, /height:\s*48px/);
  assert.match(styles, /background-color 150ms ease/);
}
);
