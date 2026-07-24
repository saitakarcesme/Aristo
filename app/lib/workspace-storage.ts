import {
  emptyWorkspaceData,
  type BuiltinPluginStatus,
  type CustomGPT,
  type LibraryAsset,
  type Project,
  type ScheduledRun,
  type ScheduledRunStatus,
  type ScheduledTask,
  type TaskSchedule,
  type WeeklyDay,
  type WorkspaceData,
} from "./workspace-types.ts";
import {
  normalizeLibraryMimeType,
  sanitizeLibraryAssetDataUrl,
} from "./library-asset-security.ts";

export const WORKSPACE_DATABASE_NAME = "cheaplcl-workspace";
const PREVIOUS_WORKSPACE_DATABASE_NAME =
  `${["cheap", "gpt"].join("")}-workspace`;
export const WORKSPACE_DATABASE_VERSION = 1;
export const WORKSPACE_OBJECT_STORE = "state";
export const WORKSPACE_STATE_KEY = "workspace";
export const WORKSPACE_FALLBACK_KEY = "cheaplcl.workspace.v1";
const PREVIOUS_WORKSPACE_FALLBACK_KEY =
  `${["cheap", "gpt"].join("")}.workspace.v1`;

export type WorkspaceStorageLike = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem"
>;

export type WorkspaceStorageOptions = {
  indexedDB?: IDBFactory | null;
  fallbackStorage?: WorkspaceStorageLike | null;
};

class IndexedDbUnavailableError extends Error {
  constructor(message = "IndexedDB is unavailable.") {
    super(message);
    this.name = "IndexedDbUnavailableError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function optionalString(value: unknown) {
  return nonEmptyString(value) ? value : undefined;
}

function timestamp(value: unknown) {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
    ? value
    : undefined;
}

function finiteSize(value: unknown) {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0
    ? value
    : undefined;
}

function cleanProject(value: unknown): Project | null {
  if (!isRecord(value)) return null;
  const createdAt = timestamp(value.createdAt);
  const updatedAt = timestamp(value.updatedAt);
  if (
    !nonEmptyString(value.id) ||
    !nonEmptyString(value.name) ||
    typeof value.description !== "string" ||
    typeof value.instructions !== "string" ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return null;
  }
  return {
    id: value.id,
    name: value.name,
    description: value.description,
    instructions: value.instructions,
    createdAt,
    updatedAt,
    ...(value.memoryMode === "project-only"
      ? { memoryMode: "project-only" as const }
      : {}),
    ...(typeof value.shared === "boolean" ? { shared: value.shared } : {}),
    ...(optionalString(value.ownerName)
      ? { ownerName: String(value.ownerName) }
      : {}),
  };
}

function cleanAsset(value: unknown): LibraryAsset | null {
  if (!isRecord(value)) return null;
  const createdAt = timestamp(value.createdAt);
  const updatedAt = timestamp(value.updatedAt);
  const size = finiteSize(value.size);
  if (
    !nonEmptyString(value.id) ||
    !nonEmptyString(value.name) ||
    (value.kind !== "image" &&
      value.kind !== "document" &&
      value.kind !== "folder") ||
    typeof value.mimeType !== "string" ||
    size === undefined ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return null;
  }
  const kind = value.kind;
  const mimeType =
    kind === "folder"
      ? "application/x-directory"
      : normalizeLibraryMimeType(value.mimeType);
  const content =
    kind === "document" && typeof value.content === "string"
      ? value.content
      : undefined;
  const dataUrl =
    content === undefined
      ? sanitizeLibraryAssetDataUrl({
          kind,
          mimeType,
          size,
          dataUrl: value.dataUrl,
        })
      : undefined;
  return {
    id: value.id,
    name: value.name,
    kind,
    mimeType,
    size: kind === "folder" ? 0 : size,
    createdAt,
    updatedAt,
    ...(optionalString(value.projectId)
      ? { projectId: String(value.projectId) }
      : {}),
    ...(optionalString(value.parentId)
      ? { parentId: String(value.parentId) }
      : {}),
    ...(content === undefined ? {} : { content }),
    ...(dataUrl === undefined ? {} : { dataUrl }),
  };
}

function cleanSchedule(value: unknown): TaskSchedule | null {
  if (
    !isRecord(value) ||
    !nonEmptyString(value.at) ||
    !nonEmptyString(value.timeZone)
  ) {
    return null;
  }
  if (value.kind === "once" && nonEmptyString(value.date)) {
    return {
      kind: "once",
      date: value.date,
      at: value.at,
      timeZone: value.timeZone,
    };
  }
  if (value.kind === "daily") {
    return {
      kind: "daily",
      at: value.at,
      timeZone: value.timeZone,
    };
  }
  if (
    value.kind === "weekly" &&
    Number.isInteger(value.day) &&
    Number(value.day) >= 0 &&
    Number(value.day) <= 6
  ) {
    return {
      kind: "weekly",
      day: Number(value.day) as WeeklyDay,
      at: value.at,
      timeZone: value.timeZone,
    };
  }
  return null;
}

function cleanTask(value: unknown): ScheduledTask | null {
  if (!isRecord(value)) return null;
  const schedule = cleanSchedule(value.schedule);
  const createdAt = timestamp(value.createdAt);
  const updatedAt = timestamp(value.updatedAt);
  if (
    !nonEmptyString(value.id) ||
    !nonEmptyString(value.title) ||
    typeof value.prompt !== "string" ||
    !schedule ||
    typeof value.enabled !== "boolean" ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return null;
  }
  const nextRunAt = timestamp(value.nextRunAt);
  const lastRunAt = timestamp(value.lastRunAt);
  return {
    id: value.id,
    title: value.title,
    prompt: value.prompt,
    schedule,
    enabled: value.enabled,
    createdAt,
    updatedAt,
    ...(optionalString(value.model) ? { model: String(value.model) } : {}),
    ...(optionalString(value.projectId)
      ? { projectId: String(value.projectId) }
      : {}),
    ...(nextRunAt === undefined ? {} : { nextRunAt }),
    ...(lastRunAt === undefined ? {} : { lastRunAt }),
  };
}

function isRunStatus(value: unknown): value is ScheduledRunStatus {
  return (
    value === "queued" ||
    value === "running" ||
    value === "succeeded" ||
    value === "failed" ||
    value === "cancelled"
  );
}

function cleanRun(value: unknown): ScheduledRun | null {
  if (!isRecord(value)) return null;
  const scheduledFor = timestamp(value.scheduledFor);
  const createdAt = timestamp(value.createdAt);
  const updatedAt = timestamp(value.updatedAt);
  if (
    !nonEmptyString(value.id) ||
    !nonEmptyString(value.taskId) ||
    scheduledFor === undefined ||
    !isRunStatus(value.status) ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return null;
  }
  const startedAt = timestamp(value.startedAt);
  const finishedAt = timestamp(value.finishedAt);
  return {
    id: value.id,
    taskId: value.taskId,
    scheduledFor,
    status: value.status,
    createdAt,
    updatedAt,
    ...(startedAt === undefined ? {} : { startedAt }),
    ...(finishedAt === undefined ? {} : { finishedAt }),
    ...(optionalString(value.conversationId)
      ? { conversationId: String(value.conversationId) }
      : {}),
    ...(typeof value.error === "string" ? { error: value.error } : {}),
  };
}

function cleanCustomGPT(value: unknown): CustomGPT | null {
  if (!isRecord(value)) return null;
  const createdAt = timestamp(value.createdAt);
  const updatedAt = timestamp(value.updatedAt);
  if (
    !nonEmptyString(value.id) ||
    !nonEmptyString(value.name) ||
    typeof value.description !== "string" ||
    typeof value.instructions !== "string" ||
    typeof value.enabled !== "boolean" ||
    createdAt === undefined ||
    updatedAt === undefined
  ) {
    return null;
  }
  const conversationStarters = Array.isArray(value.conversationStarters)
    ? value.conversationStarters
        .filter(nonEmptyString)
        .map((starter) => starter.trim())
        .slice(0, 8)
    : [];
  return {
    id: value.id,
    name: value.name,
    description: value.description,
    instructions: value.instructions,
    conversationStarters,
    enabled: value.enabled,
    createdAt,
    updatedAt,
  };
}

function uniqueById<T extends { id: string }>(values: T[]) {
  const seen = new Set<string>();
  return values.filter((value) => {
    if (seen.has(value.id)) return false;
    seen.add(value.id);
    return true;
  });
}

function cleanArray<T>(
  value: unknown,
  cleaner: (item: unknown) => T | null,
) {
  if (!Array.isArray(value)) return [] as T[];
  return value.flatMap((item) => {
    const clean = cleaner(item);
    return clean === null ? [] : [clean];
  });
}

function cleanPluginStates(value: unknown) {
  const states: Record<string, BuiltinPluginStatus> = {};
  if (!isRecord(value)) return states;
  for (const [pluginId, status] of Object.entries(value)) {
    if (
      pluginId &&
      pluginId !== "__proto__" &&
      pluginId !== "constructor" &&
      pluginId !== "prototype" &&
      (status === "enabled" ||
        status === "disabled" ||
        status === "uninstalled")
    ) {
      states[pluginId] = status;
    }
  }
  return states;
}

export function parseWorkspaceData(value: unknown): WorkspaceData {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      return emptyWorkspaceData();
    }
  }
  if (!isRecord(parsed) || parsed.version !== 1) {
    return emptyWorkspaceData();
  }

  const projects = uniqueById(cleanArray(parsed.projects, cleanProject));
  const projectIds = new Set(projects.map((project) => project.id));
  const projectCleanAssets = uniqueById(cleanArray(parsed.assets, cleanAsset)).map(
    (asset) => {
      if (!asset.projectId || projectIds.has(asset.projectId)) return asset;
      const clean = { ...asset };
      delete clean.projectId;
      return clean;
    },
  );
  const folderIds = new Set(
    projectCleanAssets
      .filter((asset) => asset.kind === "folder")
      .map((asset) => asset.id),
  );
  const assets = projectCleanAssets.map((asset) => {
    if (
      !asset.parentId ||
      (folderIds.has(asset.parentId) && asset.parentId !== asset.id)
    ) {
      return asset;
    }
    const clean = { ...asset };
    delete clean.parentId;
    return clean;
  });
  const tasks = uniqueById(cleanArray(parsed.tasks, cleanTask)).map((task) => {
    if (!task.projectId || projectIds.has(task.projectId)) return task;
    const clean = { ...task };
    delete clean.projectId;
    return clean;
  });
  const taskIds = new Set(tasks.map((task) => task.id));
  const seenRunOccurrences = new Set<string>();
  const runs = uniqueById(cleanArray(parsed.runs, cleanRun)).filter((run) => {
    const occurrence = `${run.taskId}\u0000${run.scheduledFor}`;
    if (!taskIds.has(run.taskId) || seenRunOccurrences.has(occurrence)) {
      return false;
    }
    seenRunOccurrences.add(occurrence);
    return true;
  });
  const customGpts = uniqueById(
    cleanArray(parsed.customGpts, cleanCustomGPT),
  );

  return {
    version: 1,
    projects,
    assets,
    tasks,
    runs,
    pluginStates: cleanPluginStates(parsed.pluginStates),
    customGpts,
  };
}

function defaultIndexedDb() {
  return typeof indexedDB === "undefined" ? null : indexedDB;
}

function defaultFallbackStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function resolveIndexedDb(options: WorkspaceStorageOptions) {
  return options.indexedDB === undefined
    ? defaultIndexedDb()
    : options.indexedDB;
}

function resolveFallbackStorage(options: WorkspaceStorageOptions) {
  return options.fallbackStorage === undefined
    ? defaultFallbackStorage()
    : options.fallbackStorage;
}

function openWorkspaceDatabase(
  factory: IDBFactory | null,
  databaseName = WORKSPACE_DATABASE_NAME,
) {
  if (!factory) {
    return Promise.reject(new IndexedDbUnavailableError());
  }
  return new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(
        databaseName,
        WORKSPACE_DATABASE_VERSION,
      );
    } catch {
      reject(new IndexedDbUnavailableError());
      return;
    }
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(WORKSPACE_OBJECT_STORE)) {
        database.createObjectStore(WORKSPACE_OBJECT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(
        new IndexedDbUnavailableError(
          request.error?.message ?? "IndexedDB could not be opened.",
        ),
      );
    request.onblocked = () =>
      reject(new IndexedDbUnavailableError("IndexedDB opening was blocked."));
  });
}

async function loadFromIndexedDb(
  factory: IDBFactory | null,
  databaseName = WORKSPACE_DATABASE_NAME,
) {
  const database = await openWorkspaceDatabase(factory, databaseName);
  try {
    return await new Promise<WorkspaceData | null>((resolve, reject) => {
      let request: IDBRequest<unknown>;
      try {
        const transaction = database.transaction(
          WORKSPACE_OBJECT_STORE,
          "readonly",
        );
        request = transaction.objectStore(WORKSPACE_OBJECT_STORE).get(
          WORKSPACE_STATE_KEY,
        );
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Workspace read aborted."));
      } catch (error) {
        reject(error);
        return;
      }
      request.onsuccess = () =>
        resolve(
          request.result === undefined
            ? null
            : parseWorkspaceData(request.result),
        );
      request.onerror = () =>
        reject(request.error ?? new Error("Workspace could not be read."));
    });
  } finally {
    database.close();
  }
}

async function saveToIndexedDb(
  factory: IDBFactory | null,
  data: WorkspaceData,
) {
  const database = await openWorkspaceDatabase(factory);
  try {
    await new Promise<void>((resolve, reject) => {
      try {
        const transaction = database.transaction(
          WORKSPACE_OBJECT_STORE,
          "readwrite",
        );
        transaction.objectStore(WORKSPACE_OBJECT_STORE).put(
          data,
          WORKSPACE_STATE_KEY,
        );
        transaction.oncomplete = () => resolve();
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Workspace write aborted."));
        transaction.onerror = () =>
          reject(transaction.error ?? new Error("Workspace could not be saved."));
      } catch (error) {
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

async function clearIndexedDb(factory: IDBFactory | null) {
  const database = await openWorkspaceDatabase(factory);
  try {
    await new Promise<void>((resolve, reject) => {
      try {
        const transaction = database.transaction(
          WORKSPACE_OBJECT_STORE,
          "readwrite",
        );
        transaction.objectStore(WORKSPACE_OBJECT_STORE).delete(
          WORKSPACE_STATE_KEY,
        );
        transaction.oncomplete = () => resolve();
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Workspace clear aborted."));
        transaction.onerror = () =>
          reject(
            transaction.error ?? new Error("Workspace could not be cleared."),
          );
      } catch (error) {
        reject(error);
      }
    });
  } finally {
    database.close();
  }
}

function loadFallback(
  storage: WorkspaceStorageLike | null,
  key = WORKSPACE_FALLBACK_KEY,
) {
  if (!storage) return null;
  try {
    const value = storage.getItem(key);
    if (value === null) return null;
    const parsed = JSON.parse(value) as unknown;
    if (!isRecord(parsed) || parsed.version !== 1) return null;
    return parseWorkspaceData(parsed);
  } catch {
    return null;
  }
}

function saveFallback(
  storage: WorkspaceStorageLike | null,
  data: WorkspaceData,
) {
  if (!storage) {
    throw new Error("No persistent workspace storage is available.");
  }
  storage.setItem(WORKSPACE_FALLBACK_KEY, JSON.stringify(data));
}

export async function loadWorkspaceData(
  options: WorkspaceStorageOptions = {},
) {
  const factory = resolveIndexedDb(options);
  const fallbackStorage = resolveFallbackStorage(options);
  const fallback = loadFallback(fallbackStorage);
  const previousFallback = loadFallback(
    fallbackStorage,
    PREVIOUS_WORKSPACE_FALLBACK_KEY,
  );
  try {
    const indexed = await loadFromIndexedDb(factory);
    if (!indexed) {
      const previousIndexed = await loadFromIndexedDb(
        factory,
        PREVIOUS_WORKSPACE_DATABASE_NAME,
      );
      if (previousIndexed) {
        await saveToIndexedDb(factory, previousIndexed);
        return previousIndexed;
      }
    }
    if (!indexed && fallback) {
      await saveToIndexedDb(factory, fallback);
      try {
        fallbackStorage?.removeItem(WORKSPACE_FALLBACK_KEY);
      } catch {
        // The IndexedDB copy is durable even if stale fallback cleanup fails.
      }
      return fallback;
    }
    if (!indexed && previousFallback) {
      await saveToIndexedDb(factory, previousFallback);
      try {
        fallbackStorage?.removeItem(PREVIOUS_WORKSPACE_FALLBACK_KEY);
      } catch {
        // The new IndexedDB copy is durable even if cleanup is blocked.
      }
      return previousFallback;
    }
    return indexed ?? emptyWorkspaceData();
  } catch (error) {
    if (!(error instanceof IndexedDbUnavailableError)) throw error;
    if (!fallback && previousFallback) {
      try {
        saveFallback(fallbackStorage, previousFallback);
        fallbackStorage?.removeItem(PREVIOUS_WORKSPACE_FALLBACK_KEY);
      } catch {
        // Returning the valid prior data is preferable to hiding it.
      }
    }
    return fallback ?? previousFallback ?? emptyWorkspaceData();
  }
}

export async function saveWorkspaceData(
  value: WorkspaceData,
  options: WorkspaceStorageOptions = {},
) {
  const data = parseWorkspaceData(value);
  const factory = resolveIndexedDb(options);
  const fallbackStorage = resolveFallbackStorage(options);
  try {
    await saveToIndexedDb(factory, data);
    try {
      fallbackStorage?.removeItem(WORKSPACE_FALLBACK_KEY);
    } catch {
      // IndexedDB is authoritative after a successful write.
    }
  } catch (error) {
    if (!(error instanceof IndexedDbUnavailableError)) throw error;
    saveFallback(fallbackStorage, data);
  }
}

export async function clearWorkspaceData(
  options: WorkspaceStorageOptions = {},
) {
  const factory = resolveIndexedDb(options);
  const storage = resolveFallbackStorage(options);
  try {
    await clearIndexedDb(factory);
  } catch (error) {
    if (!(error instanceof IndexedDbUnavailableError)) throw error;
  }
  try {
    storage?.removeItem(WORKSPACE_FALLBACK_KEY);
    storage?.removeItem(PREVIOUS_WORKSPACE_FALLBACK_KEY);
  } catch {
    return;
  }
}
