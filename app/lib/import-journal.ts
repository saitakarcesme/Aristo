import {
  saveConversationState,
} from "./conversation-storage.ts";
import { parsePersistedState } from "./storage.ts";
import type { PersistedCheapLCLState } from "./types.ts";
import {
  parseWorkspaceData,
  saveWorkspaceData,
} from "./workspace-storage.ts";
import type { WorkspaceData } from "./workspace-types.ts";

export const IMPORT_JOURNAL_DATABASE_NAME = "cheaplcl-import-journal";
export const IMPORT_JOURNAL_DATABASE_VERSION = 1;
export const IMPORT_JOURNAL_OBJECT_STORE = "journal";
export const IMPORT_JOURNAL_KEY = "pending-import";
export const IMPORT_JOURNAL_FALLBACK_KEY = "cheaplcl.import-journal.v1";

export type DataImportJournalSnapshot = {
  version: 1;
  createdAt: number;
  conversations: PersistedCheapLCLState;
  workspace: WorkspaceData;
};

export type DataImportJournalAdapter = {
  read: () => Promise<DataImportJournalSnapshot | null>;
  write: (snapshot: DataImportJournalSnapshot) => Promise<void>;
  clear: () => Promise<void>;
};

type CrashSafeDataImportOptions = {
  previousConversations: PersistedCheapLCLState;
  previousWorkspace: WorkspaceData;
  applyNextWorkspace: () => Promise<void>;
  applyNextConversations: () => Promise<void>;
  restorePreviousWorkspace: () => Promise<void>;
  restorePreviousConversations: () => Promise<void>;
  journal?: DataImportJournalAdapter;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function cleanSnapshot(value: unknown): DataImportJournalSnapshot | null {
  if (
    !isRecord(value) ||
    value.version !== 1 ||
    typeof value.createdAt !== "number" ||
    !Number.isFinite(value.createdAt) ||
    !isRecord(value.conversations) ||
    !isRecord(value.workspace)
  ) {
    return null;
  }
  return {
    version: 1,
    createdAt: Math.max(0, Math.round(value.createdAt)),
    conversations: parsePersistedState(
      JSON.stringify(value.conversations),
    ),
    workspace: parseWorkspaceData(value.workspace),
  };
}

function openJournalDatabase(factory: IDBFactory) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest;
    try {
      request = factory.open(
        IMPORT_JOURNAL_DATABASE_NAME,
        IMPORT_JOURNAL_DATABASE_VERSION,
      );
    } catch (error) {
      reject(error);
      return;
    }
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(IMPORT_JOURNAL_OBJECT_STORE)) {
        database.createObjectStore(IMPORT_JOURNAL_OBJECT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Import journal could not be opened."));
    request.onblocked = () =>
      reject(new Error("Import journal opening was blocked."));
  });
}

async function readIndexedJournal(factory: IDBFactory) {
  const database = await openJournalDatabase(factory);
  try {
    return await new Promise<DataImportJournalSnapshot | null>(
      (resolve, reject) => {
        const transaction = database.transaction(
          IMPORT_JOURNAL_OBJECT_STORE,
          "readonly",
        );
        const request = transaction
          .objectStore(IMPORT_JOURNAL_OBJECT_STORE)
          .get(IMPORT_JOURNAL_KEY);
        request.onsuccess = () => resolve(cleanSnapshot(request.result));
        request.onerror = () =>
          reject(request.error ?? new Error("Import journal could not be read."));
        transaction.onabort = () =>
          reject(transaction.error ?? new Error("Import journal read aborted."));
      },
    );
  } finally {
    database.close();
  }
}

async function writeIndexedJournal(
  factory: IDBFactory,
  snapshot: DataImportJournalSnapshot,
) {
  const database = await openJournalDatabase(factory);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        IMPORT_JOURNAL_OBJECT_STORE,
        "readwrite",
      );
      transaction
        .objectStore(IMPORT_JOURNAL_OBJECT_STORE)
        .put(snapshot, IMPORT_JOURNAL_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(
          transaction.error ?? new Error("Import journal could not be saved."),
        );
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Import journal save aborted."));
    });
  } finally {
    database.close();
  }
}

async function clearIndexedJournal(factory: IDBFactory) {
  const database = await openJournalDatabase(factory);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(
        IMPORT_JOURNAL_OBJECT_STORE,
        "readwrite",
      );
      transaction
        .objectStore(IMPORT_JOURNAL_OBJECT_STORE)
        .delete(IMPORT_JOURNAL_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(
          transaction.error ?? new Error("Import journal could not be cleared."),
        );
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Import journal clear aborted."));
    });
  } finally {
    database.close();
  }
}

function browserFallbackStorage() {
  if (typeof localStorage === "undefined") return null;
  try {
    return localStorage;
  } catch {
    return null;
  }
}

function browserJournalAdapter(): DataImportJournalAdapter {
  const factory =
    typeof indexedDB === "undefined" ? null : indexedDB;
  const fallback = browserFallbackStorage();
  return {
    async read() {
      if (factory) {
        try {
          const indexed = await readIndexedJournal(factory);
          if (indexed) return indexed;
        } catch {
          // Try the fallback marker below.
        }
      }
      if (!fallback) return null;
      try {
        return cleanSnapshot(
          JSON.parse(fallback.getItem(IMPORT_JOURNAL_FALLBACK_KEY) ?? "null"),
        );
      } catch {
        return null;
      }
    },
    async write(snapshot) {
      if (factory) {
        try {
          await writeIndexedJournal(factory, snapshot);
          try {
            fallback?.removeItem(IMPORT_JOURNAL_FALLBACK_KEY);
          } catch {
            // The IndexedDB journal is already durable.
          }
          return;
        } catch {
          // A durable fallback is attempted before any user data is changed.
        }
      }
      if (!fallback) {
        throw new Error("No durable import journal is available.");
      }
      try {
        fallback.setItem(
          IMPORT_JOURNAL_FALLBACK_KEY,
          JSON.stringify(snapshot),
        );
      } catch {
        throw new Error(
          "A recovery backup could not be saved. No local data was changed.",
        );
      }
    },
    async clear() {
      const failures: unknown[] = [];
      if (factory) {
        try {
          await clearIndexedJournal(factory);
        } catch (error) {
          failures.push(error);
        }
      }
      if (fallback) {
        try {
          fallback.removeItem(IMPORT_JOURNAL_FALLBACK_KEY);
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length) {
        throw new Error("Import journal could not be cleared.");
      }
    },
  };
}

function snapshotOf(
  conversations: PersistedCheapLCLState,
  workspace: WorkspaceData,
): DataImportJournalSnapshot {
  return {
    version: 1,
    createdAt: Date.now(),
    conversations: parsePersistedState(JSON.stringify(conversations)),
    workspace: parseWorkspaceData(workspace),
  };
}

async function restoreBoth(
  restoreWorkspace: () => Promise<void>,
  restoreConversations: () => Promise<void>,
) {
  const results = await Promise.allSettled([
    restoreWorkspace(),
    restoreConversations(),
  ]);
  const failure = results.find(
    (result): result is PromiseRejectedResult =>
      result.status === "rejected",
  );
  if (failure) throw failure.reason;
}

/**
 * Protects a cross-database import with a durable before-image. If either
 * write fails, both previous snapshots are restored before the marker is
 * cleared. A crash leaves the marker intact for hydration-time recovery.
 */
export async function runCrashSafeDataImport({
  previousConversations,
  previousWorkspace,
  applyNextWorkspace,
  applyNextConversations,
  restorePreviousWorkspace,
  restorePreviousConversations,
  journal = browserJournalAdapter(),
}: CrashSafeDataImportOptions) {
  await journal.write(
    snapshotOf(previousConversations, previousWorkspace),
  );
  try {
    await applyNextWorkspace();
    await applyNextConversations();
    await journal.clear();
  } catch (error) {
    try {
      await restoreBoth(
        restorePreviousWorkspace,
        restorePreviousConversations,
      );
      await journal.clear();
    } catch (rollbackError) {
      throw new Error(
        "The import did not finish and automatic rollback could not be completed. Keep this tab closed and reopen CheapLCL to recover the previous snapshot.",
        { cause: rollbackError },
      );
    }
    throw error;
  }
}

export async function recoverDataImport(
  journal: DataImportJournalAdapter = browserJournalAdapter(),
  restoreWorkspace: (workspace: WorkspaceData) => Promise<void> =
    saveWorkspaceData,
  restoreConversations: (
    state: PersistedCheapLCLState,
  ) => Promise<void> = saveConversationState,
) {
  const pending = await journal.read();
  if (!pending) return false;
  await restoreBoth(
    () => restoreWorkspace(pending.workspace),
    () => restoreConversations(pending.conversations),
  );
  await journal.clear();
  return true;
}

let hydrationRecovery: Promise<boolean> | null = null;

export function recoverInterruptedDataImport() {
  hydrationRecovery ??= recoverDataImport();
  return hydrationRecovery;
}
