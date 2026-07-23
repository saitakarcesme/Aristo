import assert from "node:assert/strict";
import test from "node:test";
import {
  computeNextRun,
  createLibraryAsset,
  createProject,
  createScheduledRun,
  createScheduledTask,
  deleteLibraryAsset,
  deleteProject,
  deleteScheduledTask,
  emptyWorkspaceData,
  reconcileInterruptedRuns,
  selectDueTasks,
  toggleBuiltinPlugin,
  toggleScheduledTask,
  updateLibraryAsset,
  updateProject,
  updateScheduledRun,
  updateScheduledTask,
} from "../app/lib/workspace-types.ts";

test("computes once, daily, and weekly schedules in their declared time zone", () => {
  const morning = Date.parse("2026-07-23T08:00:00.000Z");
  const nine = Date.parse("2026-07-23T09:00:00.000Z");

  assert.equal(
    computeNextRun(
      {
        kind: "once",
        date: "2026-07-23",
        at: "09:00",
        timeZone: "UTC",
      },
      morning,
    ),
    nine,
  );
  assert.equal(
    computeNextRun(
      {
        kind: "once",
        date: "2026-07-23",
        at: "09:00",
        timeZone: "UTC",
      },
      nine,
    ),
    undefined,
  );
  assert.equal(
    computeNextRun(
      { kind: "daily", at: "09:00", timeZone: "UTC" },
      Date.parse("2026-07-23T10:00:00.000Z"),
    ),
    Date.parse("2026-07-24T09:00:00.000Z"),
  );
  assert.equal(
    computeNextRun(
      { kind: "weekly", day: 1, at: "09:00", timeZone: "UTC" },
      morning,
    ),
    Date.parse("2026-07-27T09:00:00.000Z"),
  );
});

test("handles spring gaps and fall overlaps without duplicating a daily run", () => {
  const springRun = computeNextRun(
    {
      kind: "daily",
      at: "02:30",
      timeZone: "America/New_York",
    },
    Date.parse("2026-03-07T12:00:00.000Z"),
  );
  assert.equal(springRun, Date.parse("2026-03-08T07:00:00.000Z"));

  const firstFallOccurrence = Date.parse("2026-11-01T05:30:00.000Z");
  assert.equal(
    computeNextRun(
      {
        kind: "daily",
        at: "01:30",
        timeZone: "America/New_York",
      },
      firstFallOccurrence,
    ),
    Date.parse("2026-11-02T06:30:00.000Z"),
  );
});

test("rejects malformed wall times, dates, and time zones", () => {
  assert.equal(
    computeNextRun(
      { kind: "daily", at: "25:00", timeZone: "UTC" },
      Date.now(),
    ),
    undefined,
  );
  assert.equal(
    computeNextRun(
      {
        kind: "once",
        date: "2026-02-30",
        at: "09:00",
        timeZone: "UTC",
      },
      Date.now(),
    ),
    undefined,
  );
  assert.equal(
    computeNextRun(
      { kind: "daily", at: "09:00", timeZone: "Not/A_Zone" },
      Date.now(),
    ),
    undefined,
  );
});

test("project and library helpers are immutable and idempotent", () => {
  const empty = emptyWorkspaceData();
  const withProject = createProject(
    empty,
    {
      id: "project-one",
      name: "Research",
      description: "Local research",
      instructions: "Cite sources.",
    },
    100,
  );
  const duplicate = createProject(
    withProject,
    {
      id: "project-one",
      name: "Duplicate",
      description: "",
      instructions: "",
    },
    200,
  );
  assert.equal(duplicate, withProject);
  assert.equal(empty.projects.length, 0);

  const renamed = updateProject(
    withProject,
    "project-one",
    { name: "Deep research" },
    300,
  );
  assert.equal(withProject.projects[0]?.name, "Research");
  assert.deepEqual(renamed.projects[0], {
    id: "project-one",
    name: "Deep research",
    description: "Local research",
    instructions: "Cite sources.",
    createdAt: 100,
    updatedAt: 300,
  });

  const withAsset = createLibraryAsset(
    renamed,
    {
      id: "asset-one",
      name: "notes.md",
      kind: "document",
      mimeType: "text/markdown",
      size: 12,
      content: "# Notes",
    },
    400,
  );
  const changedAsset = updateLibraryAsset(
    withAsset,
    "asset-one",
    { name: "research.md", size: 20 },
    500,
  );
  assert.equal(changedAsset.assets[0]?.name, "research.md");
  assert.equal(changedAsset.assets[0]?.updatedAt, 500);
  assert.equal(deleteLibraryAsset(changedAsset, "asset-one").assets.length, 0);
});

test("deleting a project detaches its scheduled tasks", () => {
  const now = Date.parse("2026-07-23T08:00:00.000Z");
  let workspace = createProject(
    emptyWorkspaceData(),
    {
      id: "project-one",
      name: "Research",
      description: "",
      instructions: "",
    },
    now,
  );
  workspace = createScheduledTask(
    workspace,
    {
      id: "task-one",
      title: "Daily summary",
      prompt: "Summarize.",
      schedule: { kind: "daily", at: "09:00", timeZone: "UTC" },
      enabled: true,
      projectId: "project-one",
    },
    now,
  );

  const deleted = deleteProject(workspace, "project-one");
  assert.equal(deleted.projects.length, 0);
  assert.equal(deleted.tasks[0]?.projectId, undefined);
});

test("task CRUD recalculates schedules and toggles enabled state", () => {
  const now = Date.parse("2026-07-23T08:00:00.000Z");
  const created = createScheduledTask(
    emptyWorkspaceData(),
    {
      id: "task-one",
      title: "Summary",
      prompt: "Summarize.",
      schedule: { kind: "daily", at: "09:00", timeZone: "UTC" },
      enabled: true,
    },
    now,
  );
  assert.equal(
    created.tasks[0]?.nextRunAt,
    Date.parse("2026-07-23T09:00:00.000Z"),
  );

  const rescheduled = updateScheduledTask(
    created,
    "task-one",
    { schedule: { kind: "daily", at: "10:00", timeZone: "UTC" } },
    now,
  );
  assert.equal(
    rescheduled.tasks[0]?.nextRunAt,
    Date.parse("2026-07-23T10:00:00.000Z"),
  );

  const disabled = toggleScheduledTask(rescheduled, "task-one", now);
  assert.equal(disabled.tasks[0]?.enabled, false);
  assert.equal(disabled.tasks[0]?.nextRunAt, undefined);

  const enabled = toggleScheduledTask(disabled, "task-one", now);
  assert.equal(enabled.tasks[0]?.enabled, true);
  assert.equal(
    enabled.tasks[0]?.nextRunAt,
    Date.parse("2026-07-23T10:00:00.000Z"),
  );
});

test("due selection and run creation are ordered and idempotent", () => {
  const start = Date.parse("2026-07-23T08:00:00.000Z");
  const scheduledFor = Date.parse("2026-07-23T09:00:00.000Z");
  let workspace = createScheduledTask(
    emptyWorkspaceData(),
    {
      id: "task-daily",
      title: "Daily",
      prompt: "Run daily.",
      schedule: { kind: "daily", at: "09:00", timeZone: "UTC" },
      enabled: true,
    },
    start,
  );
  workspace = createScheduledTask(
    workspace,
    {
      id: "task-once",
      title: "Once",
      prompt: "Run once.",
      schedule: {
        kind: "once",
        date: "2026-07-23",
        at: "09:00",
        timeZone: "UTC",
      },
      enabled: true,
    },
    start,
  );

  assert.deepEqual(
    selectDueTasks(workspace, scheduledFor).map((task) => task.id),
    ["task-daily", "task-once"],
  );

  const claimed = createScheduledRun(
    workspace,
    {
      id: "run-one",
      taskId: "task-daily",
      scheduledFor,
    },
    scheduledFor + 1,
  );
  assert.equal(claimed.runs.length, 1);
  assert.equal(
    claimed.tasks.find((task) => task.id === "task-daily")?.nextRunAt,
    Date.parse("2026-07-24T09:00:00.000Z"),
  );
  assert.deepEqual(
    selectDueTasks(claimed, scheduledFor).map((task) => task.id),
    ["task-once"],
  );

  const duplicate = createScheduledRun(
    claimed,
    {
      id: "run-duplicate",
      taskId: "task-daily",
      scheduledFor,
    },
    scheduledFor + 2,
  );
  assert.equal(duplicate, claimed);

  const completed = updateScheduledRun(
    claimed,
    "run-one",
    { status: "succeeded", finishedAt: scheduledFor + 10 },
    scheduledFor + 10,
  );
  assert.equal(completed.runs[0]?.status, "succeeded");

  const onceClaimed = createScheduledRun(
    completed,
    {
      id: "run-once",
      taskId: "task-once",
      scheduledFor,
    },
    scheduledFor + 20,
  );
  const onceTask = onceClaimed.tasks.find((task) => task.id === "task-once");
  assert.equal(onceTask?.enabled, false);
  assert.equal(onceTask?.nextRunAt, undefined);

  const deleted = deleteScheduledTask(onceClaimed, "task-daily");
  assert.equal(
    deleted.runs.some((run) => run.taskId === "task-daily"),
    false,
  );
});

test("a late recurring run skips missed occurrences instead of replaying a backlog", () => {
  const createdAt = Date.parse("2026-06-01T08:00:00.000Z");
  const scheduledFor = Date.parse("2026-06-01T09:00:00.000Z");
  const claimedAt = Date.parse("2026-07-23T12:00:00.000Z");
  const workspace = createScheduledTask(
    emptyWorkspaceData(),
    {
      id: "late-daily",
      title: "Daily",
      prompt: "Run once per current day.",
      schedule: { kind: "daily", at: "09:00", timeZone: "UTC" },
      enabled: true,
    },
    createdAt,
  );

  const claimed = createScheduledRun(
    workspace,
    {
      id: "late-run",
      taskId: "late-daily",
      scheduledFor,
    },
    claimedAt,
  );

  assert.equal(
    claimed.tasks[0]?.nextRunAt,
    Date.parse("2026-07-24T09:00:00.000Z"),
  );
  assert.deepEqual(selectDueTasks(claimed, claimedAt), []);
});

test("stale interrupted runs are reconciled without changing fresh work", () => {
  const now = Date.parse("2026-07-23T12:00:00.000Z");
  const workspace = {
    ...emptyWorkspaceData(),
    runs: [
      {
        id: "stale",
        taskId: "task",
        scheduledFor: now - 60 * 60 * 1_000,
        status: "running" as const,
        createdAt: now - 60 * 60 * 1_000,
        updatedAt: now - 60 * 60 * 1_000,
        startedAt: now - 60 * 60 * 1_000,
      },
      {
        id: "fresh",
        taskId: "task",
        scheduledFor: now,
        status: "running" as const,
        createdAt: now - 1_000,
        updatedAt: now - 1_000,
        startedAt: now - 1_000,
      },
    ],
  };
  const reconciled = reconcileInterruptedRuns(workspace, now);
  assert.equal(reconciled.runs[0]?.status, "cancelled");
  assert.equal(reconciled.runs[0]?.finishedAt, now);
  assert.match(reconciled.runs[0]?.error ?? "", /session ended/i);
  assert.equal(reconciled.runs[1]?.status, "running");
});

test("builtin plugin state toggles without mutating the workspace", () => {
  const empty = emptyWorkspaceData();
  const enabled = toggleBuiltinPlugin(empty, "local-files");
  assert.equal(empty.pluginStates["local-files"], undefined);
  assert.equal(enabled.pluginStates["local-files"], "enabled");
  assert.equal(
    toggleBuiltinPlugin(enabled, "local-files").pluginStates["local-files"],
    "disabled",
  );
});
