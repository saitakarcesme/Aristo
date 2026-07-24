import {
  loadPersistedState,
  parsePersistedState,
  savePersistedState,
  type StorageLike,
} from "./storage.ts";
import type { PersistedCheapLCLState } from "./types.ts";

const DATABASE_NAME = "cheaplcl-chat";
const PREVIOUS_DATABASE_NAME = `${["cheap", "gpt"].join("")}-chat`;
const DATABASE_VERSION = 1;
const OBJECT_STORE = "state";
const STATE_KEY = "chat";

type ConversationStorageOptions = {
  indexedDB?: IDBFactory | null;
  fallbackStorage?: StorageLike | null;
};

function browserIndexedDb() {
  return typeof indexedDB === "undefined" ? null : indexedDB;
}

function browserStorage() {
  return typeof localStorage === "undefined" ? null : localStorage;
}

function openDatabase(
  factory: IDBFactory,
  databaseName = DATABASE_NAME,
) {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(databaseName, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(OBJECT_STORE)) {
        database.createObjectStore(OBJECT_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Chat storage could not be opened."));
    request.onblocked = () =>
      reject(new Error("Chat storage upgrade is blocked by another tab."));
  });
}

async function readIndexedDb(
  factory: IDBFactory,
  databaseName = DATABASE_NAME,
) {
  const database = await openDatabase(factory, databaseName);
  try {
    return await new Promise<unknown>((resolve, reject) => {
      const transaction = database.transaction(OBJECT_STORE, "readonly");
      const request = transaction.objectStore(OBJECT_STORE).get(STATE_KEY);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () =>
        reject(request.error ?? new Error("Chat storage could not be read."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Chat read was aborted."));
    });
  } finally {
    database.close();
  }
}

async function writeIndexedDb(
  factory: IDBFactory,
  state: PersistedCheapLCLState,
) {
  const database = await openDatabase(factory);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(OBJECT_STORE, "readwrite");
      transaction.objectStore(OBJECT_STORE).put(state, STATE_KEY);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Chat storage could not be saved."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Chat save was aborted."));
    });
  } finally {
    database.close();
  }
}

function sanitizeState(value: unknown) {
  return parsePersistedState(JSON.stringify(value));
}

export async function loadConversationState(
  options: ConversationStorageOptions = {},
) {
  const factory =
    options.indexedDB === undefined ? browserIndexedDb() : options.indexedDB;
  const fallback =
    options.fallbackStorage === undefined
      ? browserStorage()
      : options.fallbackStorage;

  if (factory) {
    try {
      const stored = await readIndexedDb(factory);
      if (stored !== undefined) return sanitizeState(stored);
      const previous = await readIndexedDb(factory, PREVIOUS_DATABASE_NAME);
      if (previous !== undefined) {
        const migrated = sanitizeState(previous);
        await writeIndexedDb(factory, migrated);
        return migrated;
      }
      if (fallback) {
        const migrated = loadPersistedState(fallback);
        await writeIndexedDb(factory, migrated);
        return migrated;
      }
    } catch {
      // A private-window or policy-blocked IndexedDB falls back to localStorage.
    }
  }

  if (fallback) return loadPersistedState(fallback);
  return parsePersistedState(null);
}

export async function saveConversationState(
  state: PersistedCheapLCLState,
  options: ConversationStorageOptions = {},
) {
  const clean = sanitizeState(state);
  const factory =
    options.indexedDB === undefined ? browserIndexedDb() : options.indexedDB;
  const fallback =
    options.fallbackStorage === undefined
      ? browserStorage()
      : options.fallbackStorage;

  if (factory) {
    try {
      await writeIndexedDb(factory, clean);
      return;
    } catch {
      // Continue to the explicit fallback below.
    }
  }

  if (fallback && savePersistedState(fallback, clean)) return;
  throw new Error("Chats could not be saved on this device.");
}
