import assert from "node:assert/strict";
import test from "node:test";
import {
  recoverDataImport,
  runCrashSafeDataImport,
  type DataImportJournalAdapter,
  type DataImportJournalSnapshot,
} from "../app/lib/import-journal.ts";
import { DEFAULT_PREFERENCES } from "../app/lib/constants.ts";
import type { PersistedCheapLCLState } from "../app/lib/types.ts";
import {
  emptyWorkspaceData,
  type WorkspaceData,
} from "../app/lib/workspace-types.ts";

function conversationState(id: string): PersistedCheapLCLState {
  return {
    version: 1,
    activeConversationId: id,
    preferences: DEFAULT_PREFERENCES,
    conversations: [
      {
        id,
        title: id,
        model: "test",
        createdAt: 1,
        updatedAt: 1,
        messages: [],
      },
    ],
  };
}

function workspace(id: string): WorkspaceData {
  return {
    ...emptyWorkspaceData(),
    projects: [
      {
        id,
        name: id,
        description: "",
        instructions: "",
        createdAt: 1,
        updatedAt: 1,
      },
    ],
  };
}

function memoryJournal() {
  let value: DataImportJournalSnapshot | null = null;
  const adapter: DataImportJournalAdapter = {
    read: async () => value,
    write: async (snapshot) => {
      value = structuredClone(snapshot);
    },
    clear: async () => {
      value = null;
    },
  };
  return {
    adapter,
    current: () => value,
  };
}

test("cross-database import restores both snapshots when the second write fails", async () => {
  const previousConversations = conversationState("before-chat");
  const previousWorkspace = workspace("before-project");
  const journal = memoryJournal();
  const events: string[] = [];

  await assert.rejects(
    runCrashSafeDataImport({
      previousConversations,
      previousWorkspace,
      journal: journal.adapter,
      applyNextWorkspace: async () => void events.push("apply-workspace"),
      applyNextConversations: async () => {
        events.push("apply-conversations");
        throw new Error("chat write failed");
      },
      restorePreviousWorkspace: async () =>
        void events.push("restore-workspace"),
      restorePreviousConversations: async () =>
        void events.push("restore-conversations"),
    }),
    /chat write failed/,
  );

  assert.deepEqual(events.slice(0, 2), [
    "apply-workspace",
    "apply-conversations",
  ]);
  assert.equal(events.includes("restore-workspace"), true);
  assert.equal(events.includes("restore-conversations"), true);
  assert.equal(journal.current(), null);
});

test("a failed rollback keeps the before-image for next-start recovery", async () => {
  const previousConversations = conversationState("before-chat");
  const previousWorkspace = workspace("before-project");
  const journal = memoryJournal();

  await assert.rejects(
    runCrashSafeDataImport({
      previousConversations,
      previousWorkspace,
      journal: journal.adapter,
      applyNextWorkspace: async () => undefined,
      applyNextConversations: async () => {
        throw new Error("chat write failed");
      },
      restorePreviousWorkspace: async () => {
        throw new Error("workspace rollback failed");
      },
      restorePreviousConversations: async () => undefined,
    }),
    /reopen CheapLCL to recover/i,
  );
  assert.ok(journal.current());

  let restoredWorkspace: WorkspaceData | null = null;
  let restoredConversations: PersistedCheapLCLState | null = null;
  assert.equal(
    await recoverDataImport(
      journal.adapter,
      async (value) => {
        restoredWorkspace = value;
      },
      async (value) => {
        restoredConversations = value;
      },
    ),
    true,
  );
  assert.deepEqual(restoredWorkspace, previousWorkspace);
  assert.deepEqual(restoredConversations, previousConversations);
  assert.equal(journal.current(), null);
});

test("successful cross-database import clears the recovery marker last", async () => {
  const journal = memoryJournal();
  const events: string[] = [];
  await runCrashSafeDataImport({
    previousConversations: conversationState("before-chat"),
    previousWorkspace: workspace("before-project"),
    journal: {
      read: journal.adapter.read,
      write: async (snapshot) => {
        await journal.adapter.write(snapshot);
        events.push("journal-written");
      },
      clear: async () => {
        events.push("journal-cleared");
        await journal.adapter.clear();
      },
    },
    applyNextWorkspace: async () => void events.push("workspace-written"),
    applyNextConversations: async () =>
      void events.push("conversations-written"),
    restorePreviousWorkspace: async () => undefined,
    restorePreviousConversations: async () => undefined,
  });
  assert.deepEqual(events, [
    "journal-written",
    "workspace-written",
    "conversations-written",
    "journal-cleared",
  ]);
  assert.equal(journal.current(), null);
});
