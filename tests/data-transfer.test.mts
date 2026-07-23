import assert from "node:assert/strict";
import test from "node:test";
import { deflateRawSync } from "node:zlib";
import {
  applyDataTransferImport,
  applyConversationImport,
  createCheapGPTExportBlob,
  createCheapGPTWorkspaceExportBlob,
  extractConversationsJsonFromZip,
  inspectConversationTransferFile,
  MAX_TRANSFER_FILE_BYTES,
  MAX_CHATGPT_GRAPH_DEPTH,
  MAX_ZIP_ENTRY_BYTES,
  parseChatGPTConversations,
  previewConversationTransfer,
  serializeCheapGPTConversations,
  serializeCheapGPTWorkspace,
} from "../app/lib/data-transfer.ts";
import type { Conversation } from "../app/lib/types.ts";
import {
  emptyWorkspaceData,
  type WorkspaceData,
} from "../app/lib/workspace-types.ts";
import { parseWorkspaceData } from "../app/lib/workspace-storage.ts";

function localConversation(
  id: string,
  messageCount = 1,
  updatedAt = 2_000,
): Conversation {
  return {
    id,
    title: `Conversation ${id}`,
    model: "qwen:latest",
    createdAt: 1_000,
    updatedAt,
    messages: Array.from({ length: messageCount }, (_, index) => ({
      id: `${id}-message-${index}`,
      role: index % 2 ? ("assistant" as const) : ("user" as const),
      content: `Message ${index}`,
      createdAt: 1_000 + index,
      status: "complete" as const,
    })),
  };
}

function workspaceFixture(prefix = "backup"): WorkspaceData {
  return {
    version: 1,
    projects: [
      {
        id: `${prefix}-project`,
        name: "Research",
        description: "Workspace project",
        instructions: "Use the attached notes.",
        createdAt: 1_000,
        updatedAt: 2_000,
      },
    ],
    assets: [
      {
        id: `${prefix}-folder`,
        name: "Sources",
        kind: "folder",
        mimeType: "",
        size: 0,
        projectId: `${prefix}-project`,
        createdAt: 1_000,
        updatedAt: 2_000,
      },
      {
        id: `${prefix}-asset`,
        name: "notes.md",
        kind: "document",
        mimeType: "text/markdown",
        size: 5,
        content: "Notes",
        projectId: `${prefix}-project`,
        parentId: `${prefix}-folder`,
        createdAt: 1_000,
        updatedAt: 2_000,
      },
    ],
    tasks: [
      {
        id: `${prefix}-task`,
        title: "Daily summary",
        prompt: "Summarize the project.",
        schedule: { kind: "daily", at: "09:00", timeZone: "UTC" },
        enabled: true,
        projectId: `${prefix}-project`,
        createdAt: 1_000,
        updatedAt: 2_000,
        nextRunAt: 3_000,
      },
    ],
    runs: [
      {
        id: `${prefix}-run`,
        taskId: `${prefix}-task`,
        scheduledFor: 2_500,
        status: "succeeded",
        conversationId: `${prefix}-chat`,
        createdAt: 2_500,
        updatedAt: 2_600,
      },
    ],
    pluginStates: {
      "local-library": "enabled",
      "backup-only": "disabled",
    },
    customGpts: [
      {
        id: `${prefix}-gpt`,
        name: "Researcher",
        description: "Research assistant",
        instructions: "Cite sources.",
        conversationStarters: ["Summarize my notes"],
        enabled: true,
        createdAt: 1_000,
        updatedAt: 2_000,
      },
    ],
  };
}

function chatGPTFixture() {
  return [
    {
      id: "source-chat",
      title: "Visible branch",
      create_time: 10,
      update_time: 20,
      current_node: "assistant-visible",
      mapping: {
        root: {
          id: "root",
          parent: null,
          children: ["user-visible"],
          message: {
            id: "system-message",
            author: { role: "system" },
            create_time: 10,
            content: { parts: ["Hidden system prompt"] },
          },
        },
        "user-visible": {
          id: "user-visible",
          parent: "root",
          children: ["hidden-node"],
          message: {
            id: "duplicate-message-id",
            author: { role: "user" },
            create_time: 11,
            content: {
              parts: [
                "Hello",
                { content_type: "multimodal_text", text: "from an image" },
                {
                  content_type: "image_asset_pointer",
                  asset_pointer: "file-service://secret",
                },
              ],
            },
          },
        },
        "hidden-node": {
          id: "hidden-node",
          parent: "user-visible",
          children: ["assistant-visible", "assistant-alternate"],
          message: {
            id: "hidden-message",
            author: { role: "assistant" },
            create_time: 12,
            metadata: { is_visually_hidden_from_conversation: true },
            content: { parts: ["Do not import me"] },
          },
        },
        "assistant-visible": {
          id: "assistant-visible",
          parent: "hidden-node",
          children: [],
          message: {
            id: "assistant-message",
            author: { role: "assistant" },
            create_time: 13.25,
            content: {
              parts: [
                {
                  content_type: "multimodal_text",
                  parts: [{ text: "Visible answer" }, { caption: "Chart" }],
                },
              ],
            },
          },
        },
        "assistant-alternate": {
          id: "assistant-alternate",
          parent: "hidden-node",
          children: [],
          message: {
            id: "alternate-message",
            author: { role: "assistant" },
            create_time: 19,
            content: { parts: ["Alternate branch"] },
          },
        },
      },
    },
    {
      id: "second-chat",
      title: "Duplicate message source id",
      create_time: 30,
      update_time: 31,
      current_node: "second-message",
      mapping: {
        "second-message": {
          id: "second-message",
          parent: null,
          children: [],
          message: {
            id: "duplicate-message-id",
            author: { role: "user" },
            create_time: 30,
            content: { parts: ["Second chat"] },
          },
        },
      },
    },
  ];
}

function storedZip(fileName: string, text: string) {
  const fileNameBytes = Buffer.from(fileName);
  const content = Buffer.from(text);
  const local = Buffer.alloc(30 + fileNameBytes.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0, 6);
  local.writeUInt16LE(0, 8);
  local.writeUInt32LE(0, 14);
  local.writeUInt32LE(content.length, 18);
  local.writeUInt32LE(content.length, 22);
  local.writeUInt16LE(fileNameBytes.length, 26);
  local.writeUInt16LE(0, 28);
  fileNameBytes.copy(local, 30);

  const centralOffset = local.length + content.length;
  const central = Buffer.alloc(46 + fileNameBytes.length);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0, 8);
  central.writeUInt16LE(0, 10);
  central.writeUInt32LE(0, 16);
  central.writeUInt32LE(content.length, 20);
  central.writeUInt32LE(content.length, 24);
  central.writeUInt16LE(fileNameBytes.length, 28);
  central.writeUInt16LE(0, 30);
  central.writeUInt16LE(0, 32);
  central.writeUInt16LE(0, 34);
  central.writeUInt16LE(0, 36);
  central.writeUInt32LE(0, 38);
  central.writeUInt32LE(0, 42);
  fileNameBytes.copy(central, 46);

  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(centralOffset, 16);
  end.writeUInt16LE(0, 20);
  const zip = Buffer.concat([local, content, central, end]);
  return zip.buffer.slice(
    zip.byteOffset,
    zip.byteOffset + zip.byteLength,
  ) as ArrayBuffer;
}

function deflatedZipWithDeclaredSize(
  fileName: string,
  content: Buffer,
  declaredSize: number,
) {
  const fileNameBytes = Buffer.from(fileName);
  const compressed = deflateRawSync(content);
  const local = Buffer.alloc(30 + fileNameBytes.length);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0, 6);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(0, 14);
  local.writeUInt32LE(compressed.length, 18);
  local.writeUInt32LE(declaredSize, 22);
  local.writeUInt16LE(fileNameBytes.length, 26);
  fileNameBytes.copy(local, 30);

  const centralOffset = local.length + compressed.length;
  const central = Buffer.alloc(46 + fileNameBytes.length);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(20, 4);
  central.writeUInt16LE(20, 6);
  central.writeUInt16LE(0, 8);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(0, 16);
  central.writeUInt32LE(compressed.length, 20);
  central.writeUInt32LE(declaredSize, 24);
  central.writeUInt16LE(fileNameBytes.length, 28);
  central.writeUInt32LE(0, 42);
  fileNameBytes.copy(central, 46);

  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(centralOffset, 16);
  const zip = Buffer.concat([local, compressed, central, end]);
  return zip.buffer.slice(
    zip.byteOffset,
    zip.byteOffset + zip.byteLength,
  ) as ArrayBuffer;
}

test("maps only the visible ChatGPT branch in tree order", () => {
  const conversations = parseChatGPTConversations(chatGPTFixture());
  assert.equal(conversations.length, 2);
  assert.deepEqual(
    conversations[0]?.messages.map(({ role, content, createdAt, status }) => ({
      role,
      content,
      createdAt,
      status,
    })),
    [
      {
        role: "user",
        content: "Hello\nfrom an image",
        createdAt: 11_000,
        status: "complete",
      },
      {
        role: "assistant",
        content: "Visible answer\nChart",
        createdAt: 13_250,
        status: "complete",
      },
    ],
  );
  assert.equal(
    conversations[0]?.messages.some((message) =>
      message.content.includes("Alternate"),
    ),
    false,
  );
  assert.equal(conversations[0]?.createdAt, 10_000);
  assert.equal(conversations[0]?.updatedAt, 20_000);
  assert.notEqual(
    conversations[0]?.messages[0]?.id,
    conversations[1]?.messages[0]?.id,
  );
});

test("falls back to the latest leaf when current_node is unavailable", () => {
  const fixture = chatGPTFixture()[0]!;
  const withoutCurrent = { ...fixture, current_node: "missing" };
  const [conversation] = parseChatGPTConversations([withoutCurrent]);
  assert.equal(
    conversation?.messages.at(-1)?.content,
    "Alternate branch",
  );
});

test("CheapGPT export round-trips without the legacy conversation/message caps", async () => {
  const conversations = Array.from({ length: 101 }, (_, index) =>
    localConversation(
      `chat-${index}`,
      index === 0 ? 501 : 1,
      10_000 + index,
    ),
  );
  conversations[0] = {
    ...conversations[0]!,
    projectId: "project-one",
    source: "scheduled",
  };
  const serialized = serializeCheapGPTConversations(conversations, 123);
  const preview = previewConversationTransfer(JSON.parse(serialized));
  assert.equal(preview.source, "cheapgpt");
  assert.equal(preview.conversationCount, 101);
  assert.equal(preview.messageCount, 601);
  assert.equal(preview.conversations[0]?.messages.length, 501);
  assert.equal(preview.conversations[0]?.projectId, undefined);
  assert.equal(preview.conversations[0]?.source, "scheduled");
  assert.match(preview.lossWarnings.join(" "), /project or custom GPT link/i);

  const blob = createCheapGPTExportBlob(conversations, 123);
  assert.equal(blob.type, "application/json;charset=utf-8");
  assert.equal((await blob.text()).includes('"exportedAt": 123'), true);
});

test("versioned workspace backups include every local workspace surface", async () => {
  const workspace = workspaceFixture();
  const conversation = {
    ...localConversation("backup-chat"),
    projectId: "backup-project",
  };
  const unsafeWorkspace = {
    ...workspace,
    oauthToken: "workspace-secret-must-not-export",
  } as WorkspaceData;
  const unsafeConversation = {
    ...conversation,
    accessToken: "conversation-secret-must-not-export",
  } as Conversation;
  const serialized = serializeCheapGPTWorkspace(
    [unsafeConversation],
    unsafeWorkspace,
    456,
  );
  assert.equal(serialized.includes("secret-must-not-export"), false);
  const parsed = JSON.parse(serialized) as {
    format: string;
    version: number;
    exportedAt: number;
  };
  assert.deepEqual(
    {
      format: parsed.format,
      version: parsed.version,
      exportedAt: parsed.exportedAt,
    },
    {
      format: "cheapgpt-workspace",
      version: 2,
      exportedAt: 456,
    },
  );

  const preview = previewConversationTransfer(JSON.parse(serialized));
  assert.equal(preview.source, "cheapgpt");
  assert.equal(preview.includesWorkspace, true);
  assert.equal(preview.conversationCount, 1);
  assert.equal(preview.projectCount, 1);
  assert.equal(preview.libraryItemCount, 2);
  assert.equal(preview.scheduledTaskCount, 1);
  assert.equal(preview.scheduledRunCount, 1);
  assert.equal(preview.pluginStateCount, 2);
  assert.equal(preview.customGptCount, 1);
  assert.deepEqual(preview.workspace, parseWorkspaceData(workspace));

  const blob = createCheapGPTWorkspaceExportBlob(
    [conversation],
    workspace,
    456,
  );
  assert.equal(blob.type, "application/json;charset=utf-8");
  assert.equal((await blob.text()).includes('"customGpts"'), true);
});

test("legacy CheapGPT chat backups remain importable without clearing workspace", () => {
  const legacy = JSON.parse(
    serializeCheapGPTConversations([localConversation("legacy")], 123),
  );
  const preview = previewConversationTransfer(legacy);
  assert.equal(preview.includesWorkspace, false);
  assert.equal(preview.workspace, null);
  assert.match(preview.warnings[0] ?? "", /chat-only CheapGPT export/i);

  const currentWorkspace = workspaceFixture("current");
  const result = applyDataTransferImport(
    [localConversation("current-chat")],
    currentWorkspace,
    preview,
    "replace",
  );
  assert.equal(result.importedWorkspace, false);
  assert.deepEqual(result.workspace, parseWorkspaceData(currentWorkspace));
  assert.deepEqual(
    result.conversations.map(({ id }) => id),
    ["legacy"],
  );
});

test("chat-only imports cannot retain project or custom GPT relations", () => {
  const linked = {
    ...localConversation("linked"),
    projectId: "current-project",
    customGptId: "current-gpt",
  };
  const preview = previewConversationTransfer(
    JSON.parse(serializeCheapGPTConversations([linked], 123)),
  );
  assert.equal(preview.conversations[0]?.projectId, undefined);
  assert.equal(preview.conversations[0]?.customGptId, undefined);
  assert.match(preview.lossWarnings.join(" "), /cannot attach themselves/i);
});

test("workspace preview reports records and references removed by sanitization", () => {
  const workspace = workspaceFixture();
  const rawWorkspace = {
    ...workspace,
    projects: [...workspace.projects, { id: "", name: "Broken" }],
    assets: workspace.assets.map((asset) =>
      asset.id === "backup-asset"
        ? { ...asset, projectId: "missing-project", parentId: "missing-folder" }
        : asset,
    ),
    pluginStates: {
      ...workspace.pluginStates,
      invalid: "connected",
    },
  };
  const preview = previewConversationTransfer({
    format: "cheapgpt-workspace",
    version: 2,
    exportedAt: 1,
    conversations: [localConversation("backup-chat")],
    workspace: rawWorkspace,
  });
  assert.equal(preview.includesWorkspace, true);
  assert.ok(preview.lossWarnings.length >= 3);
  assert.match(preview.lossWarnings.join(" "), /project record/i);
  assert.match(preview.lossWarnings.join(" "), /missing project reference/i);
  assert.match(preview.lossWarnings.join(" "), /invalid plugin state/i);
});

test("workspace merge remaps cross-record IDs while retaining current plugin choices", () => {
  const currentWorkspace = workspaceFixture("same");
  const incomingWorkspace = workspaceFixture("same");
  incomingWorkspace.pluginStates = {
    "local-library": "disabled",
    "incoming-only": "enabled",
  };
  const currentConversation = {
    ...localConversation("same-chat", 1, 100),
    projectId: "same-project",
    customGptId: "same-gpt",
  };
  const incomingConversation = {
    ...localConversation("same-chat", 1, 300),
    projectId: "same-project",
    customGptId: "same-gpt",
  };
  const preview = previewConversationTransfer(
    JSON.parse(
      serializeCheapGPTWorkspace(
        [incomingConversation],
        incomingWorkspace,
        789,
      ),
    ),
  );

  const result = applyDataTransferImport(
    [currentConversation],
    currentWorkspace,
    preview,
    "merge",
  );
  assert.equal(result.importedWorkspace, true);
  assert.equal(result.workspace.projects.length, 2);
  assert.equal(result.workspace.assets.length, 4);
  assert.equal(result.workspace.tasks.length, 2);
  assert.equal(result.workspace.runs.length, 2);
  assert.equal(result.workspace.customGpts.length, 2);
  assert.equal(result.conversations.length, 2);

  const importedProject = result.workspace.projects.find(
    ({ id }) => id !== "same-project",
  );
  const importedConversation = result.conversations.find(
    ({ id }) => id !== "same-chat",
  );
  const importedTask = result.workspace.tasks.find(
    ({ id }) => id !== "same-task",
  );
  const importedFolder = result.workspace.assets.find(
    ({ id, kind }) => id !== "same-folder" && kind === "folder",
  );
  const importedAsset = result.workspace.assets.find(
    ({ id, kind }) => id !== "same-asset" && kind === "document",
  );
  const importedRun = result.workspace.runs.find(
    ({ id }) => id !== "same-run",
  );

  assert.ok(importedProject);
  assert.ok(importedConversation);
  assert.ok(importedTask);
  assert.ok(importedFolder);
  assert.ok(importedAsset);
  assert.ok(importedRun);
  assert.equal(importedConversation.projectId, importedProject.id);
  assert.equal(
    importedConversation.customGptId,
    result.workspace.customGpts.find(({ id }) => id !== "same-gpt")?.id,
  );
  assert.equal(importedTask.projectId, importedProject.id);
  assert.equal(importedFolder.projectId, importedProject.id);
  assert.equal(importedAsset.projectId, importedProject.id);
  assert.equal(importedAsset.parentId, importedFolder.id);
  assert.equal(importedRun.taskId, importedTask.id);
  assert.equal(importedRun.conversationId, importedConversation.id);
  assert.equal(result.workspace.pluginStates["local-library"], "enabled");
  assert.equal(result.workspace.pluginStates["incoming-only"], "enabled");
});

test("workspace replace swaps the complete sanitized workspace snapshot", () => {
  const incomingWorkspace = workspaceFixture("incoming");
  const incomingConversation = {
    ...localConversation("incoming-chat"),
    projectId: "incoming-project",
  };
  const preview = previewConversationTransfer(
    JSON.parse(
      serializeCheapGPTWorkspace(
        [incomingConversation],
        incomingWorkspace,
        789,
      ),
    ),
  );
  const result = applyDataTransferImport(
    [localConversation("current-chat")],
    workspaceFixture("current"),
    preview,
    "replace",
  );
  assert.deepEqual(result.workspace, parseWorkspaceData(incomingWorkspace));
  assert.deepEqual(
    result.conversations.map(({ id }) => id),
    ["incoming-chat"],
  );
  assert.equal(result.conversations[0]?.projectId, "incoming-project");
});

test("unsupported CheapGPT backup versions fail explicitly", () => {
  assert.throws(
    () =>
      previewConversationTransfer({
        format: "cheapgpt-workspace",
        version: 999,
        conversations: [],
        workspace: emptyWorkspaceData(),
      }),
    /version 999 is not supported/i,
  );
});

test("merge and replace preserve all records and make collisions unique", () => {
  const current = [localConversation("same", 1, 100)];
  const incoming = [
    localConversation("same", 2, 300),
    localConversation("new", 1, 200),
  ];
  const merged = applyConversationImport(current, incoming, "merge");
  assert.equal(merged.length, 3);
  assert.equal(new Set(merged.map(({ id }) => id)).size, 3);
  assert.equal(
    new Set(
      merged.flatMap((conversation) =>
        conversation.messages.map(({ id }) => id),
      ),
    ).size,
    4,
  );
  assert.deepEqual(
    merged.map(({ updatedAt }) => updatedAt),
    [300, 200, 100],
  );

  const replaced = applyConversationImport(current, incoming, "replace");
  assert.equal(replaced.length, 2);
  assert.equal(replaced.some(({ id }) => id === "same-2"), false);
});

test("extracts a nested conversations.json from a stored ZIP", async () => {
  const json = JSON.stringify(chatGPTFixture());
  const zip = storedZip("chatgpt-export/conversations.json", json);
  assert.equal(await extractConversationsJsonFromZip(zip), json);

  const file = Object.assign(new Blob([zip]), { name: "chatgpt-export.zip" });
  const preview = await inspectConversationTransferFile(file);
  assert.equal(preview.source, "chatgpt");
  assert.equal(preview.conversationCount, 2);
});

test("gives explicit extraction guidance for a ZIP without conversations.json", async () => {
  const zip = storedZip("chat.html", "<html></html>");
  await assert.rejects(
    extractConversationsJsonFromZip(zip),
    /extract conversations\.json/i,
  );
});

test("rejects oversized transfer files and suspicious ZIP expansion before reading", async () => {
  const oversized = {
    name: "conversations.json",
    size: MAX_TRANSFER_FILE_BYTES + 1,
    arrayBuffer: async () => {
      throw new Error("must not read oversized input");
    },
  } as unknown as Blob & { name: string };
  await assert.rejects(
    inspectConversationTransferFile(oversized),
    /too large to import safely/i,
  );

  const zip = storedZip("conversations.json", "[]");
  const view = new DataView(zip);
  const endOffset = zip.byteLength - 22;
  const centralOffset = view.getUint32(endOffset + 16, true);
  view.setUint32(centralOffset + 24, MAX_ZIP_ENTRY_BYTES + 1, true);
  await assert.rejects(
    extractConversationsJsonFromZip(zip),
    /too large or too highly compressed/i,
  );
});

test("bounds actual streamed ZIP expansion even when the header lies", async () => {
  const highlyCompressible = Buffer.alloc(1024 * 1024, 0x20);
  const zip = deflatedZipWithDeclaredSize(
    "conversations.json",
    highlyCompressible,
    2,
  );
  await assert.rejects(
    extractConversationsJsonFromZip(zip),
    /expanded beyond the safe ZIP/i,
  );
});

test("rejects ChatGPT graphs beyond the iterative depth budget", () => {
  const mapping: Record<string, unknown> = {};
  for (let index = 0; index <= MAX_CHATGPT_GRAPH_DEPTH; index += 1) {
    const id = `node-${index}`;
    mapping[id] = {
      id,
      parent: index === 0 ? null : `node-${index - 1}`,
      children:
        index === MAX_CHATGPT_GRAPH_DEPTH ? [] : [`node-${index + 1}`],
      message: null,
    };
  }
  assert.throws(
    () =>
      parseChatGPTConversations([
        {
          id: "too-deep",
          current_node: `node-${MAX_CHATGPT_GRAPH_DEPTH}`,
          mapping,
        },
      ]),
    /safe graph depth limit/i,
  );
});

test("rejects invalid JSON with an actionable error", async () => {
  const file = Object.assign(new Blob(["not-json"]), {
    name: "conversations.json",
  });
  await assert.rejects(
    inspectConversationTransferFile(file),
    /not valid JSON/,
  );
});
