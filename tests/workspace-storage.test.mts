import assert from "node:assert/strict";
import test from "node:test";
import {
  clearWorkspaceData,
  loadWorkspaceData,
  parseWorkspaceData,
  saveWorkspaceData,
  WORKSPACE_FALLBACK_KEY,
  type WorkspaceStorageLike,
} from "../app/lib/workspace-storage.ts";
import {
  createProject,
  emptyWorkspaceData,
} from "../app/lib/workspace-types.ts";

function memoryStorage() {
  const values = new Map<string, string>();
  const storage: WorkspaceStorageLike = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, value),
    removeItem: (key) => void values.delete(key),
  };
  return { storage, values };
}

test("returns an empty workspace for malformed or unsupported envelopes", () => {
  assert.deepEqual(parseWorkspaceData("{broken"), emptyWorkspaceData());
  assert.deepEqual(parseWorkspaceData(null), emptyWorkspaceData());
  assert.deepEqual(
    parseWorkspaceData({ version: 2, projects: [] }),
    emptyWorkspaceData(),
  );
});

test("sanitizes corrupt records, references, duplicates, and plugin states", () => {
  const parsed = parseWorkspaceData({
    version: 1,
    secret: "must-not-survive",
    projects: [
      {
        id: "project-one",
        name: "Research",
        description: "",
        instructions: "",
        createdAt: 1,
        updatedAt: 2,
        oauthToken: "must-not-survive",
      },
      {
        id: "project-one",
        name: "Duplicate",
        description: "",
        instructions: "",
        createdAt: 3,
        updatedAt: 4,
      },
      { id: "", name: "Broken" },
    ],
    assets: [
      {
        id: "asset-one",
        name: "notes.md",
        kind: "document",
        mimeType: "text/markdown",
        size: 5,
        content: "Notes",
        createdAt: 1,
        updatedAt: 1,
        refreshToken: "must-not-survive",
      },
      {
        id: "asset-broken",
        name: "bad",
        kind: "binary",
        mimeType: "",
        size: -1,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    tasks: [
      {
        id: "task-one",
        title: "Summary",
        prompt: "Summarize",
        schedule: { kind: "daily", at: "09:00", timeZone: "UTC" },
        enabled: true,
        projectId: "missing-project",
        createdAt: 1,
        updatedAt: 1,
        nextRunAt: 10,
        accessToken: "must-not-survive",
      },
      {
        id: "task-broken",
        title: "Broken",
        prompt: "",
        schedule: { kind: "monthly", at: "09:00", timeZone: "UTC" },
        enabled: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    runs: [
      {
        id: "run-one",
        taskId: "task-one",
        scheduledFor: 10,
        status: "succeeded",
        createdAt: 11,
        updatedAt: 12,
      },
      {
        id: "run-duplicate-occurrence",
        taskId: "task-one",
        scheduledFor: 10,
        status: "failed",
        createdAt: 13,
        updatedAt: 14,
      },
      {
        id: "run-orphan",
        taskId: "missing-task",
        scheduledFor: 20,
        status: "queued",
        createdAt: 20,
        updatedAt: 20,
      },
    ],
    pluginStates: {
      files: "enabled",
      weather: "disabled",
      broken: "connected",
      constructor: "enabled",
    },
  });

  assert.equal(parsed.projects.length, 1);
  assert.equal(parsed.assets.length, 1);
  assert.equal(parsed.tasks.length, 1);
  assert.equal(parsed.tasks[0]?.projectId, undefined);
  assert.equal(parsed.runs.length, 1);
  assert.deepEqual(parsed.pluginStates, {
    files: "enabled",
    weather: "disabled",
  });
  assert.equal(JSON.stringify(parsed).includes("must-not-survive"), false);
});

test("keeps only canonical, kind-matched safe asset data URLs", () => {
  const asset = (
    id: string,
    changes: Record<string, unknown>,
  ) => ({
    id,
    name: `${id}.bin`,
    kind: "document",
    mimeType: "application/pdf",
    size: 1,
    createdAt: 1,
    updatedAt: 1,
    ...changes,
  });
  const parsed = parseWorkspaceData({
    version: 1,
    projects: [],
    assets: [
      asset("safe-image", {
        kind: "image",
        mimeType: "IMAGE/PNG",
        dataUrl: "data:image/png;base64,AA==",
      }),
      asset("safe-pdf", {
        dataUrl: "data:application/pdf;base64,AA==",
      }),
      asset("javascript", {
        dataUrl: "javascript:alert(document.domain)",
      }),
      asset("remote", {
        dataUrl: "https://attacker.invalid/payload.pdf",
      }),
      asset("blob", {
        dataUrl: "blob:http://localhost/attacker-controlled",
      }),
      asset("svg", {
        kind: "image",
        mimeType: "image/svg+xml",
        dataUrl:
          "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
        size: 30,
      }),
      asset("kind-mismatch", {
        kind: "image",
        mimeType: "application/pdf",
        dataUrl: "data:application/pdf;base64,AA==",
      }),
      asset("mime-mismatch", {
        mimeType: "application/pdf",
        dataUrl: "data:application/octet-stream;base64,AA==",
      }),
      asset("size-mismatch", {
        size: 2,
        dataUrl: "data:application/pdf;base64,AA==",
      }),
    ],
    tasks: [],
    runs: [],
    pluginStates: {},
    customGpts: [],
  });
  const assets = new Map(parsed.assets.map((item) => [item.id, item]));

  assert.equal(
    assets.get("safe-image")?.dataUrl,
    "data:image/png;base64,AA==",
  );
  assert.equal(
    assets.get("safe-pdf")?.dataUrl,
    "data:application/pdf;base64,AA==",
  );
  for (const id of [
    "javascript",
    "remote",
    "blob",
    "svg",
    "kind-mismatch",
    "mime-mismatch",
    "size-mismatch",
  ]) {
    assert.equal(assets.get(id)?.dataUrl, undefined, id);
  }
});

test("round-trips through localStorage only when IndexedDB is unavailable", async () => {
  const { storage, values } = memoryStorage();
  const workspace = createProject(
    emptyWorkspaceData(),
    {
      id: "project-one",
      name: "Research",
      description: "Local",
      instructions: "Be concise.",
    },
    100,
  );

  await saveWorkspaceData(workspace, {
    indexedDB: null,
    fallbackStorage: storage,
  });
  assert.ok(values.has(WORKSPACE_FALLBACK_KEY));
  assert.deepEqual(
    await loadWorkspaceData({
      indexedDB: null,
      fallbackStorage: storage,
    }),
    workspace,
  );

  await clearWorkspaceData({
    indexedDB: null,
    fallbackStorage: storage,
  });
  assert.equal(values.has(WORKSPACE_FALLBACK_KEY), false);
});

test("fallback persistence strips fields outside the workspace schema", async () => {
  const { storage, values } = memoryStorage();
  const unsafe = {
    ...emptyWorkspaceData(),
    accessToken: "top-secret",
    projects: [
      {
        id: "project-one",
        name: "Research",
        description: "",
        instructions: "",
        createdAt: 1,
        updatedAt: 1,
        secret: "project-secret",
      },
    ],
  };

  await saveWorkspaceData(unsafe, {
    indexedDB: null,
    fallbackStorage: storage,
  });
  const serialized = values.get(WORKSPACE_FALLBACK_KEY) ?? "";
  assert.equal(serialized.includes("top-secret"), false);
  assert.equal(serialized.includes("project-secret"), false);
});

test("a corrupt fallback payload never prevents hydration", async () => {
  const { storage, values } = memoryStorage();
  values.set(WORKSPACE_FALLBACK_KEY, "not-json");
  assert.deepEqual(
    await loadWorkspaceData({
      indexedDB: null,
      fallbackStorage: storage,
    }),
    emptyWorkspaceData(),
  );
});

test("saving fails explicitly when neither persistence backend is available", async () => {
  await assert.rejects(
    saveWorkspaceData(emptyWorkspaceData(), {
      indexedDB: null,
      fallbackStorage: null,
    }),
    /No persistent workspace storage/,
  );
});
