export type AppSection =
  | "chat"
  | "profile"
  | "library"
  | "images"
  | "projects"
  | "sites"
  | "scheduled"
  | "plugins"
  | "gpts"
  | "more";

export type Project = {
  id: string;
  name: string;
  description: string;
  instructions: string;
  createdAt: number;
  updatedAt: number;
  memoryMode?: "default" | "project-only";
  shared?: boolean;
  ownerName?: string;
};

export type LibraryAssetKind = "image" | "document" | "folder";

export type LibraryAsset = {
  id: string;
  name: string;
  kind: LibraryAssetKind;
  mimeType: string;
  size: number;
  createdAt: number;
  updatedAt: number;
  projectId?: string;
  parentId?: string;
  content?: string;
  dataUrl?: string;
};

export type OnceSchedule = {
  kind: "once";
  date: string;
  at: string;
  timeZone: string;
};

export type DailySchedule = {
  kind: "daily";
  at: string;
  timeZone: string;
};

export type WeeklyDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type WeeklySchedule = {
  kind: "weekly";
  day: WeeklyDay;
  at: string;
  timeZone: string;
};

export type TaskSchedule = OnceSchedule | DailySchedule | WeeklySchedule;

export type ScheduledTask = {
  id: string;
  title: string;
  prompt: string;
  schedule: TaskSchedule;
  enabled: boolean;
  model?: string;
  projectId?: string;
  createdAt: number;
  updatedAt: number;
  nextRunAt?: number;
  lastRunAt?: number;
};

export type ScheduledRunStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export type ScheduledRun = {
  id: string;
  taskId: string;
  scheduledFor: number;
  status: ScheduledRunStatus;
  createdAt: number;
  updatedAt: number;
  startedAt?: number;
  finishedAt?: number;
  conversationId?: string;
  error?: string;
};

export type BuiltinPluginStatus = "enabled" | "disabled" | "uninstalled";

export type BuiltinPlugin = {
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  status: BuiltinPluginStatus;
};

export type CustomGPT = {
  id: string;
  name: string;
  description: string;
  instructions: string;
  conversationStarters: string[];
  enabled: boolean;
  createdAt: number;
  updatedAt: number;
};

export type WorkspaceData = {
  version: 1;
  projects: Project[];
  assets: LibraryAsset[];
  tasks: ScheduledTask[];
  runs: ScheduledRun[];
  pluginStates: Record<string, BuiltinPluginStatus>;
  customGpts: CustomGPT[];
};

export type NewProject = Omit<Project, "createdAt" | "updatedAt">;
export type ProjectChanges = Partial<
  Pick<Project, "name" | "description" | "instructions" | "memoryMode">
>;

export type NewLibraryAsset = Omit<
  LibraryAsset,
  "createdAt" | "updatedAt"
>;
export type LibraryAssetChanges = Partial<
  Pick<
    LibraryAsset,
    "name" | "kind" | "mimeType" | "size" | "content" | "dataUrl"
    | "projectId" | "parentId"
  >
>;

export type NewScheduledTask = Omit<
  ScheduledTask,
  "createdAt" | "updatedAt" | "nextRunAt" | "lastRunAt"
>;
export type ScheduledTaskChanges = Partial<
  Pick<
    ScheduledTask,
    "title" | "prompt" | "schedule" | "enabled" | "model" | "projectId"
  >
>;

export type NewScheduledRun = Pick<
  ScheduledRun,
  "id" | "taskId" | "scheduledFor"
> &
  Partial<
    Pick<
      ScheduledRun,
      | "status"
      | "startedAt"
      | "finishedAt"
      | "conversationId"
      | "error"
    >
  >;
export type ScheduledRunChanges = Partial<
  Pick<
    ScheduledRun,
    | "status"
    | "startedAt"
    | "finishedAt"
    | "conversationId"
    | "error"
  >
>;

export type NewCustomGPT = Omit<CustomGPT, "createdAt" | "updatedAt">;
export type CustomGPTChanges = Partial<
  Pick<
    CustomGPT,
    "name" | "description" | "instructions" | "conversationStarters" | "enabled"
  >
>;

const DAY_IN_MS = 24 * 60 * 60 * 1_000;
const WALL_TIME_GAP_SEARCH_MINUTES = 180;
export const INTERRUPTED_RUN_TIMEOUT_MS = 30 * 60 * 1_000;

type CalendarDate = {
  year: number;
  month: number;
  day: number;
};

type ZonedDateTimeParts = CalendarDate & {
  hour: number;
  minute: number;
  second: number;
};

function asFiniteTimestamp(value: number | Date) {
  const timestamp = value instanceof Date ? value.getTime() : value;
  return Number.isFinite(timestamp) ? timestamp : null;
}

function parseDate(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const canonical = new Date(Date.UTC(year, month - 1, day));
  if (
    canonical.getUTCFullYear() !== year ||
    canonical.getUTCMonth() + 1 !== month ||
    canonical.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function parseTime(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

function formatterForTimeZone(timeZone: string) {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
  } catch {
    return null;
  }
}

function zonedParts(
  timestamp: number,
  formatter: Intl.DateTimeFormat,
): ZonedDateTimeParts | null {
  const values = new Map(
    formatter
      .formatToParts(new Date(timestamp))
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, Number(part.value)]),
  );
  const year = values.get("year");
  const month = values.get("month");
  const day = values.get("day");
  const hour = values.get("hour");
  const minute = values.get("minute");
  const second = values.get("second");
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    hour === undefined ||
    minute === undefined ||
    second === undefined
  ) {
    return null;
  }
  return { year, month, day, hour, minute, second };
}

function sameWallMinute(
  parts: ZonedDateTimeParts | null,
  date: CalendarDate,
  hour: number,
  minute: number,
) {
  return (
    parts?.year === date.year &&
    parts.month === date.month &&
    parts.day === date.day &&
    parts.hour === hour &&
    parts.minute === minute
  );
}

function timeZoneOffset(
  timestamp: number,
  formatter: Intl.DateTimeFormat,
) {
  const parts = zonedParts(timestamp, formatter);
  if (!parts) return null;
  const wallAsUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  const timestampAtSecond = Math.floor(timestamp / 1_000) * 1_000;
  return wallAsUtc - timestampAtSecond;
}

function exactWallTime(
  date: CalendarDate,
  hour: number,
  minute: number,
  formatter: Intl.DateTimeFormat,
) {
  const desiredAsUtc = Date.UTC(
    date.year,
    date.month - 1,
    date.day,
    hour,
    minute,
  );
  const offsets = new Set<number>();
  for (const sample of [
    desiredAsUtc - 36 * 60 * 60 * 1_000,
    desiredAsUtc,
    desiredAsUtc + 36 * 60 * 60 * 1_000,
  ]) {
    const offset = timeZoneOffset(sample, formatter);
    if (offset !== null) offsets.add(offset);
  }

  const candidates = [...offsets]
    .map((offset) => desiredAsUtc - offset)
    .filter((candidate) =>
      sameWallMinute(
        zonedParts(candidate, formatter),
        date,
        hour,
        minute,
      ),
    )
    .sort((left, right) => left - right);

  return candidates[0] ?? null;
}

function wallTimeToTimestamp(
  date: CalendarDate,
  hour: number,
  minute: number,
  formatter: Intl.DateTimeFormat,
) {
  const exact = exactWallTime(date, hour, minute, formatter);
  if (exact !== null) return exact;

  const requestedAsUtc = Date.UTC(
    date.year,
    date.month - 1,
    date.day,
    hour,
    minute,
  );
  for (
    let offsetMinutes = 1;
    offsetMinutes <= WALL_TIME_GAP_SEARCH_MINUTES;
    offsetMinutes += 1
  ) {
    const shifted = new Date(requestedAsUtc + offsetMinutes * 60_000);
    if (
      shifted.getUTCFullYear() !== date.year ||
      shifted.getUTCMonth() + 1 !== date.month ||
      shifted.getUTCDate() !== date.day
    ) {
      break;
    }
    const candidate = exactWallTime(
      date,
      shifted.getUTCHours(),
      shifted.getUTCMinutes(),
      formatter,
    );
    if (candidate !== null) return candidate;
  }

  return null;
}

function addCalendarDays(date: CalendarDate, days: number): CalendarDate {
  const shifted = new Date(
    Date.UTC(date.year, date.month - 1, date.day) + days * DAY_IN_MS,
  );
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

function weekday(date: CalendarDate) {
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).getUTCDay();
}

export function computeNextRun(
  schedule: TaskSchedule,
  after: number | Date = Date.now(),
): number | undefined {
  const afterTimestamp = asFiniteTimestamp(after);
  const time = parseTime(schedule.at);
  const formatter = formatterForTimeZone(schedule.timeZone);
  if (afterTimestamp === null || !time || !formatter) return undefined;

  if (schedule.kind === "once") {
    const date = parseDate(schedule.date);
    if (!date) return undefined;
    const candidate = wallTimeToTimestamp(
      date,
      time.hour,
      time.minute,
      formatter,
    );
    return candidate !== null && candidate > afterTimestamp
      ? candidate
      : undefined;
  }

  const current = zonedParts(afterTimestamp, formatter);
  if (!current) return undefined;
  const currentDate: CalendarDate = {
    year: current.year,
    month: current.month,
    day: current.day,
  };

  if (schedule.kind === "daily") {
    const today = wallTimeToTimestamp(
      currentDate,
      time.hour,
      time.minute,
      formatter,
    );
    if (today !== null && today > afterTimestamp) return today;
    const tomorrow = addCalendarDays(currentDate, 1);
    return (
      wallTimeToTimestamp(
        tomorrow,
        time.hour,
        time.minute,
        formatter,
      ) ?? undefined
    );
  }

  const daysUntilTarget = (schedule.day - weekday(currentDate) + 7) % 7;
  let targetDate = addCalendarDays(currentDate, daysUntilTarget);
  let candidate = wallTimeToTimestamp(
    targetDate,
    time.hour,
    time.minute,
    formatter,
  );
  if (
    candidate === null ||
    (daysUntilTarget === 0 && candidate <= afterTimestamp)
  ) {
    targetDate = addCalendarDays(targetDate, 7);
    candidate = wallTimeToTimestamp(
      targetDate,
      time.hour,
      time.minute,
      formatter,
    );
  }
  return candidate ?? undefined;
}

export function emptyWorkspaceData(): WorkspaceData {
  return {
    version: 1,
    projects: [],
    assets: [],
    tasks: [],
    runs: [],
    pluginStates: {},
    customGpts: [],
  };
}

export function reconcileInterruptedRuns(
  data: WorkspaceData,
  now = Date.now(),
  timeoutMs = INTERRUPTED_RUN_TIMEOUT_MS,
): WorkspaceData {
  let changed = false;
  const runs = data.runs.map((run) => {
    if (
      (run.status !== "queued" && run.status !== "running") ||
      (run.startedAt ?? run.createdAt) > now - timeoutMs
    ) {
      return run;
    }
    changed = true;
    return {
      ...run,
      status: "cancelled" as const,
      finishedAt: now,
      updatedAt: now,
      error: "The previous CheapGPT session ended before this run completed.",
    };
  });
  return changed ? { ...data, runs } : data;
}

export function createProject(
  data: WorkspaceData,
  project: NewProject,
  now: number,
): WorkspaceData {
  if (data.projects.some((item) => item.id === project.id)) return data;
  return {
    ...data,
    projects: [...data.projects, { ...project, createdAt: now, updatedAt: now }],
  };
}

export function updateProject(
  data: WorkspaceData,
  projectId: string,
  changes: ProjectChanges,
  now: number,
): WorkspaceData {
  if (!data.projects.some((project) => project.id === projectId)) return data;
  return {
    ...data,
    projects: data.projects.map((project) =>
      project.id === projectId
        ? { ...project, ...changes, updatedAt: now }
        : project,
    ),
  };
}

export function deleteProject(
  data: WorkspaceData,
  projectId: string,
): WorkspaceData {
  if (!data.projects.some((project) => project.id === projectId)) return data;
  return {
    ...data,
    projects: data.projects.filter((project) => project.id !== projectId),
    tasks: data.tasks.map((task) => {
      if (task.projectId !== projectId) return task;
      const nextTask = { ...task };
      delete nextTask.projectId;
      return nextTask;
    }),
    assets: data.assets.map((asset) => {
      if (asset.projectId !== projectId) return asset;
      const nextAsset = { ...asset };
      delete nextAsset.projectId;
      return nextAsset;
    }),
  };
}

export function createLibraryAsset(
  data: WorkspaceData,
  asset: NewLibraryAsset,
  now: number,
): WorkspaceData {
  if (data.assets.some((item) => item.id === asset.id)) return data;
  return {
    ...data,
    assets: [...data.assets, { ...asset, createdAt: now, updatedAt: now }],
  };
}

export function updateLibraryAsset(
  data: WorkspaceData,
  assetId: string,
  changes: LibraryAssetChanges,
  now: number,
): WorkspaceData {
  if (!data.assets.some((asset) => asset.id === assetId)) return data;
  return {
    ...data,
    assets: data.assets.map((asset) =>
      asset.id === assetId ? { ...asset, ...changes, updatedAt: now } : asset,
    ),
  };
}

export function deleteLibraryAsset(
  data: WorkspaceData,
  assetId: string,
): WorkspaceData {
  if (!data.assets.some((asset) => asset.id === assetId)) return data;
  const deletedIds = new Set([assetId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const asset of data.assets) {
      if (
        asset.parentId &&
        deletedIds.has(asset.parentId) &&
        !deletedIds.has(asset.id)
      ) {
        deletedIds.add(asset.id);
        changed = true;
      }
    }
  }
  return {
    ...data,
    assets: data.assets.filter((asset) => !deletedIds.has(asset.id)),
  };
}

export function createScheduledTask(
  data: WorkspaceData,
  task: NewScheduledTask,
  now: number,
): WorkspaceData {
  if (data.tasks.some((item) => item.id === task.id)) return data;
  const nextRunAt = task.enabled
    ? computeNextRun(task.schedule, now)
    : undefined;
  return {
    ...data,
    tasks: [
      ...data.tasks,
      {
        ...task,
        createdAt: now,
        updatedAt: now,
        ...(nextRunAt === undefined ? {} : { nextRunAt }),
      },
    ],
  };
}

export function updateScheduledTask(
  data: WorkspaceData,
  taskId: string,
  changes: ScheduledTaskChanges,
  now: number,
): WorkspaceData {
  if (!data.tasks.some((task) => task.id === taskId)) return data;
  return {
    ...data,
    tasks: data.tasks.map((task) => {
      if (task.id !== taskId) return task;
      const next = { ...task, ...changes, updatedAt: now };
      const scheduleChanged = changes.schedule !== undefined;
      const enabledChanged = changes.enabled !== undefined;
      if (!next.enabled) {
        delete next.nextRunAt;
      } else if (scheduleChanged || enabledChanged || next.nextRunAt === undefined) {
        next.nextRunAt = computeNextRun(next.schedule, now);
        if (next.nextRunAt === undefined) delete next.nextRunAt;
      }
      return next;
    }),
  };
}

export function toggleScheduledTask(
  data: WorkspaceData,
  taskId: string,
  now: number,
): WorkspaceData {
  const task = data.tasks.find((candidate) => candidate.id === taskId);
  if (!task) return data;
  return updateScheduledTask(data, taskId, { enabled: !task.enabled }, now);
}

export function deleteScheduledTask(
  data: WorkspaceData,
  taskId: string,
): WorkspaceData {
  if (!data.tasks.some((task) => task.id === taskId)) return data;
  return {
    ...data,
    tasks: data.tasks.filter((task) => task.id !== taskId),
    runs: data.runs.filter((run) => run.taskId !== taskId),
  };
}

export function selectDueTasks(data: WorkspaceData, now: number) {
  return data.tasks
    .filter(
      (task) =>
        task.enabled &&
        task.nextRunAt !== undefined &&
        task.nextRunAt <= now &&
        !data.runs.some(
          (run) =>
            run.taskId === task.id && run.scheduledFor === task.nextRunAt,
        ),
    )
    .sort(
      (left, right) =>
        (left.nextRunAt ?? Number.POSITIVE_INFINITY) -
        (right.nextRunAt ?? Number.POSITIVE_INFINITY),
    );
}

export function createScheduledRun(
  data: WorkspaceData,
  input: NewScheduledRun,
  now: number,
): WorkspaceData {
  const task = data.tasks.find((candidate) => candidate.id === input.taskId);
  if (!task) return data;
  if (
    data.runs.some(
      (run) =>
        run.taskId === input.taskId &&
        run.scheduledFor === input.scheduledFor,
    )
  ) {
    return data;
  }

  const run: ScheduledRun = {
    id: input.id,
    taskId: input.taskId,
    scheduledFor: input.scheduledFor,
    status: input.status ?? "queued",
    createdAt: now,
    updatedAt: now,
    ...(input.startedAt === undefined ? {} : { startedAt: input.startedAt }),
    ...(input.finishedAt === undefined ? {} : { finishedAt: input.finishedAt }),
    ...(input.conversationId === undefined
      ? {}
      : { conversationId: input.conversationId }),
    ...(input.error === undefined ? {} : { error: input.error }),
  };

  return {
    ...data,
    runs: [...data.runs, run],
    tasks: data.tasks.map((candidate) => {
      if (candidate.id !== task.id) return candidate;
      const nextTask = {
        ...candidate,
        updatedAt: now,
        lastRunAt: Math.max(candidate.lastRunAt ?? 0, input.scheduledFor),
      };
      if (candidate.nextRunAt === input.scheduledFor) {
        const nextRunAt = computeNextRun(
          candidate.schedule,
          Math.max(input.scheduledFor, now),
        );
        if (nextRunAt === undefined) {
          delete nextTask.nextRunAt;
        } else {
          nextTask.nextRunAt = nextRunAt;
        }
        if (candidate.schedule.kind === "once") nextTask.enabled = false;
      }
      return nextTask;
    }),
  };
}

export function updateScheduledRun(
  data: WorkspaceData,
  runId: string,
  changes: ScheduledRunChanges,
  now: number,
): WorkspaceData {
  if (!data.runs.some((run) => run.id === runId)) return data;
  return {
    ...data,
    runs: data.runs.map((run) =>
      run.id === runId ? { ...run, ...changes, updatedAt: now } : run,
    ),
  };
}

export function deleteScheduledRun(
  data: WorkspaceData,
  runId: string,
): WorkspaceData {
  if (!data.runs.some((run) => run.id === runId)) return data;
  return {
    ...data,
    runs: data.runs.filter((run) => run.id !== runId),
  };
}

export function setBuiltinPluginStatus(
  data: WorkspaceData,
  pluginId: string,
  status: BuiltinPluginStatus,
): WorkspaceData {
  return {
    ...data,
    pluginStates: { ...data.pluginStates, [pluginId]: status },
  };
}

export function toggleBuiltinPlugin(
  data: WorkspaceData,
  pluginId: string,
): WorkspaceData {
  return setBuiltinPluginStatus(
    data,
    pluginId,
    data.pluginStates[pluginId] === "enabled" ? "disabled" : "enabled",
  );
}

export function createCustomGPT(
  data: WorkspaceData,
  customGpt: NewCustomGPT,
  now: number,
): WorkspaceData {
  if (data.customGpts.some((item) => item.id === customGpt.id)) return data;
  return {
    ...data,
    customGpts: [
      ...data.customGpts,
      { ...customGpt, createdAt: now, updatedAt: now },
    ],
  };
}

export function updateCustomGPT(
  data: WorkspaceData,
  customGptId: string,
  changes: CustomGPTChanges,
  now: number,
): WorkspaceData {
  if (!data.customGpts.some((item) => item.id === customGptId)) return data;
  return {
    ...data,
    customGpts: data.customGpts.map((item) =>
      item.id === customGptId
        ? { ...item, ...changes, updatedAt: now }
        : item,
    ),
  };
}

export function toggleCustomGPT(
  data: WorkspaceData,
  customGptId: string,
  now: number,
): WorkspaceData {
  const customGpt = data.customGpts.find((item) => item.id === customGptId);
  if (!customGpt) return data;
  return updateCustomGPT(
    data,
    customGptId,
    { enabled: !customGpt.enabled },
    now,
  );
}

export function deleteCustomGPT(
  data: WorkspaceData,
  customGptId: string,
): WorkspaceData {
  if (!data.customGpts.some((item) => item.id === customGptId)) return data;
  return {
    ...data,
    customGpts: data.customGpts.filter((item) => item.id !== customGptId),
  };
}
