import assert from "node:assert/strict";
import test from "node:test";
import { parseWorkspaceData } from "../app/lib/workspace-storage.ts";
import {
  createCustomGPT,
  deleteCustomGPT,
  emptyWorkspaceData,
  toggleCustomGPT,
  updateCustomGPT,
} from "../app/lib/workspace-types.ts";

const researchGPT = {
  id: "gpt-research",
  name: "Research partner",
  description: "Challenges assumptions.",
  instructions: "Cite uncertainty and ask one useful follow-up question.",
  conversationStarters: ["Review this argument", "Summarize this paper"],
  enabled: true,
};

test("custom GPT helpers create, update, toggle, and delete persistent records", () => {
  const empty = emptyWorkspaceData();
  const created = createCustomGPT(empty, researchGPT, 100);

  assert.equal(empty.customGpts.length, 0);
  assert.deepEqual(created.customGpts[0], {
    ...researchGPT,
    createdAt: 100,
    updatedAt: 100,
  });
  assert.equal(createCustomGPT(created, researchGPT, 101), created);

  const updated = updateCustomGPT(
    created,
    researchGPT.id,
    {
      name: "Evidence reviewer",
      conversationStarters: ["Audit these claims"],
    },
    200,
  );
  assert.equal(updated.customGpts[0]?.name, "Evidence reviewer");
  assert.deepEqual(updated.customGpts[0]?.conversationStarters, [
    "Audit these claims",
  ]);
  assert.equal(updated.customGpts[0]?.updatedAt, 200);

  const toggled = toggleCustomGPT(updated, researchGPT.id, 300);
  assert.equal(toggled.customGpts[0]?.enabled, false);
  assert.equal(toggled.customGpts[0]?.updatedAt, 300);

  const deleted = deleteCustomGPT(toggled, researchGPT.id);
  assert.deepEqual(deleted.customGpts, []);
});

test("workspace parser migrates old v1 records and sanitizes custom GPTs", () => {
  const migrated = parseWorkspaceData({
    version: 1,
    projects: [],
    assets: [],
    tasks: [],
    runs: [],
    pluginStates: {},
  });
  assert.deepEqual(migrated.customGpts, []);

  const parsed = parseWorkspaceData({
    version: 1,
    projects: [],
    assets: [],
    tasks: [],
    runs: [],
    pluginStates: {},
    customGpts: [
      {
        ...researchGPT,
        createdAt: 10,
        updatedAt: 20,
        conversationStarters: [
          " First prompt ",
          "",
          42,
          ...Array.from({ length: 9 }, (_, index) => `Prompt ${index}`),
        ],
        accessToken: "must-not-survive",
      },
      {
        ...researchGPT,
        name: "Duplicate",
        createdAt: 30,
        updatedAt: 40,
      },
      {
        id: "gpt-broken",
        name: "",
        description: "",
        instructions: "",
        enabled: true,
        createdAt: 1,
        updatedAt: 1,
      },
    ],
  });

  assert.equal(parsed.customGpts.length, 1);
  assert.equal(parsed.customGpts[0]?.conversationStarters.length, 8);
  assert.equal(parsed.customGpts[0]?.conversationStarters[0], "First prompt");
  assert.equal(JSON.stringify(parsed).includes("must-not-survive"), false);
});
