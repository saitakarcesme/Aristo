"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createId } from "../lib/id";
import { recoverInterruptedDataImport } from "../lib/import-journal";
import {
  loadWorkspaceData,
  parseWorkspaceData,
  saveWorkspaceData,
} from "../lib/workspace-storage";
import {
  createCustomGPT as createCustomGPTValue,
  createLibraryAsset as createLibraryAssetValue,
  createProject as createProjectValue,
  createScheduledRun as createScheduledRunValue,
  createScheduledTask as createScheduledTaskValue,
  deleteCustomGPT as deleteCustomGPTValue,
  deleteLibraryAsset as deleteLibraryAssetValue,
  deleteProject as deleteProjectValue,
  deleteScheduledRun as deleteScheduledRunValue,
  deleteScheduledTask as deleteScheduledTaskValue,
  emptyWorkspaceData,
  reconcileInterruptedRuns,
  selectDueTasks,
  setBuiltinPluginStatus as setBuiltinPluginStatusValue,
  toggleCustomGPT as toggleCustomGPTValue,
  toggleBuiltinPlugin as toggleBuiltinPluginValue,
  toggleScheduledTask as toggleScheduledTaskValue,
  updateCustomGPT as updateCustomGPTValue,
  updateLibraryAsset as updateLibraryAssetValue,
  updateProject as updateProjectValue,
  updateScheduledRun as updateScheduledRunValue,
  updateScheduledTask as updateScheduledTaskValue,
  type BuiltinPluginStatus,
  type CustomGPTChanges,
  type LibraryAssetChanges,
  type NewCustomGPT,
  type NewLibraryAsset,
  type NewProject,
  type NewScheduledRun,
  type NewScheduledTask,
  type ProjectChanges,
  type ScheduledRunChanges,
  type ScheduledTaskChanges,
  type WorkspaceData,
} from "../lib/workspace-types";

const SAVE_DEBOUNCE_MS = 250;
const WORKSPACE_CHANNEL_NAME = "cheaplcl-workspace-v1";

type CreateProjectInput = Omit<NewProject, "id">;
type CreateLibraryAssetInput = Omit<NewLibraryAsset, "id">;
type CreateScheduledTaskInput = Omit<NewScheduledTask, "id">;
type CreateScheduledRunInput = Omit<NewScheduledRun, "id">;
type CreateCustomGPTInput = Omit<NewCustomGPT, "id">;

export function useLocalWorkspace() {
  const [workspace, setWorkspace] = useState<WorkspaceData>(
    emptyWorkspaceData,
  );
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState("");
  const latestWorkspaceRef = useRef(workspace);
  const hydratedRef = useRef(false);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const remoteWorkspaceRef = useRef<WorkspaceData | null>(null);

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(WORKSPACE_CHANNEL_NAME);
    channelRef.current = channel;
    channel.onmessage = (event: MessageEvent<unknown>) => {
      if (
        !event.data ||
        typeof event.data !== "object" ||
        Array.isArray(event.data) ||
        (event.data as { version?: unknown }).version !== 1
      ) {
        return;
      }
      const next = parseWorkspaceData(event.data);
      remoteWorkspaceRef.current = next;
      latestWorkspaceRef.current = next;
      setWorkspace(next);
    };
    return () => {
      channel.close();
      if (channelRef.current === channel) channelRef.current = null;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void recoverInterruptedDataImport()
      .then(() => loadWorkspaceData())
      .then((restored) => {
        if (cancelled) return;
        const reconciled = reconcileInterruptedRuns(restored);
        latestWorkspaceRef.current = reconciled;
        setWorkspace(reconciled);
        hydratedRef.current = true;
        setHydrated(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        hydratedRef.current = true;
        setStorageError(
          error instanceof Error
            ? error.message
            : "The local workspace could not be loaded.",
        );
        setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    latestWorkspaceRef.current = workspace;
    if (!hydrated) return;
    if (remoteWorkspaceRef.current === workspace) {
      remoteWorkspaceRef.current = null;
      return;
    }
    const timer = window.setTimeout(() => {
      void saveWorkspaceData(workspace)
        .then(() => {
          setStorageError("");
          channelRef.current?.postMessage(workspace);
        })
        .catch((error: unknown) =>
          setStorageError(
            error instanceof Error
              ? error.message
              : "The local workspace could not be saved.",
          ),
        );
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [hydrated, workspace]);

  useEffect(
    () => () => {
      if (hydratedRef.current) {
        void saveWorkspaceData(latestWorkspaceRef.current).catch(
          () => undefined,
        );
      }
    },
    [],
  );

  const mutate = useCallback(
    (updater: (current: WorkspaceData) => WorkspaceData) => {
      setWorkspace((current) => {
        const next = updater(current);
        latestWorkspaceRef.current = next;
        return next;
      });
    },
    [],
  );

  const addProject = useCallback(
    (input: CreateProjectInput) => {
      const id = createId("project");
      const now = Date.now();
      mutate((current) =>
        createProjectValue(current, { ...input, id }, now),
      );
      return id;
    },
    [mutate],
  );

  const updateProject = useCallback(
    (projectId: string, changes: ProjectChanges) => {
      const now = Date.now();
      mutate((current) =>
        updateProjectValue(current, projectId, changes, now),
      );
    },
    [mutate],
  );

  const deleteProject = useCallback(
    (projectId: string) =>
      mutate((current) => deleteProjectValue(current, projectId)),
    [mutate],
  );

  const addAsset = useCallback(
    (input: CreateLibraryAssetInput) => {
      const id = createId("asset");
      const now = Date.now();
      mutate((current) =>
        createLibraryAssetValue(current, { ...input, id }, now),
      );
      return id;
    },
    [mutate],
  );

  const updateAsset = useCallback(
    (assetId: string, changes: LibraryAssetChanges) => {
      const now = Date.now();
      mutate((current) =>
        updateLibraryAssetValue(current, assetId, changes, now),
      );
    },
    [mutate],
  );

  const deleteAsset = useCallback(
    (assetId: string) =>
      mutate((current) => deleteLibraryAssetValue(current, assetId)),
    [mutate],
  );

  const addTask = useCallback(
    (input: CreateScheduledTaskInput) => {
      const id = createId("task");
      const now = Date.now();
      mutate((current) =>
        createScheduledTaskValue(current, { ...input, id }, now),
      );
      return id;
    },
    [mutate],
  );

  const updateTask = useCallback(
    (taskId: string, changes: ScheduledTaskChanges) => {
      const now = Date.now();
      mutate((current) =>
        updateScheduledTaskValue(current, taskId, changes, now),
      );
    },
    [mutate],
  );

  const toggleTask = useCallback(
    (taskId: string) => {
      const now = Date.now();
      mutate((current) => toggleScheduledTaskValue(current, taskId, now));
    },
    [mutate],
  );

  const deleteTask = useCallback(
    (taskId: string) =>
      mutate((current) => deleteScheduledTaskValue(current, taskId)),
    [mutate],
  );

  const addRun = useCallback(
    (input: CreateScheduledRunInput) => {
      const id = createId("run");
      const now = Date.now();
      mutate((current) =>
        createScheduledRunValue(current, { ...input, id }, now),
      );
      return id;
    },
    [mutate],
  );

  const updateRun = useCallback(
    (runId: string, changes: ScheduledRunChanges) => {
      const now = Date.now();
      mutate((current) =>
        updateScheduledRunValue(current, runId, changes, now),
      );
    },
    [mutate],
  );

  const deleteRun = useCallback(
    (runId: string) =>
      mutate((current) => deleteScheduledRunValue(current, runId)),
    [mutate],
  );

  const setPluginStatus = useCallback(
    (pluginId: string, status: BuiltinPluginStatus) =>
      mutate((current) =>
        setBuiltinPluginStatusValue(current, pluginId, status),
      ),
    [mutate],
  );

  const togglePlugin = useCallback(
    (pluginId: string) =>
      mutate((current) => toggleBuiltinPluginValue(current, pluginId)),
    [mutate],
  );

  const addCustomGpt = useCallback(
    (input: CreateCustomGPTInput) => {
      const id = createId("gpt");
      const now = Date.now();
      mutate((current) =>
        createCustomGPTValue(current, { ...input, id }, now),
      );
      return id;
    },
    [mutate],
  );

  const updateCustomGpt = useCallback(
    (customGptId: string, changes: CustomGPTChanges) => {
      const now = Date.now();
      mutate((current) =>
        updateCustomGPTValue(current, customGptId, changes, now),
      );
    },
    [mutate],
  );

  const toggleCustomGpt = useCallback(
    (customGptId: string) => {
      const now = Date.now();
      mutate((current) =>
        toggleCustomGPTValue(current, customGptId, now),
      );
    },
    [mutate],
  );

  const deleteCustomGpt = useCallback(
    (customGptId: string) =>
      mutate((current) => deleteCustomGPTValue(current, customGptId)),
    [mutate],
  );

  const getDueTasks = useCallback(
    (now = Date.now()) => selectDueTasks(latestWorkspaceRef.current, now),
    [],
  );

  const persistNow = useCallback(async () => {
    try {
      await saveWorkspaceData(latestWorkspaceRef.current);
      setStorageError("");
      return true;
    } catch (error) {
      setStorageError(
        error instanceof Error
          ? error.message
          : "The local workspace could not be saved.",
      );
      return false;
    }
  }, []);

  const importWorkspace = useCallback(async (value: WorkspaceData) => {
    const next = parseWorkspaceData(value);
    const previous = latestWorkspaceRef.current;
    latestWorkspaceRef.current = next;
    setWorkspace(next);
    try {
      await saveWorkspaceData(next);
      setStorageError("");
      channelRef.current?.postMessage(next);
    } catch (error) {
      latestWorkspaceRef.current = previous;
      setWorkspace(previous);
      const message =
        error instanceof Error
          ? error.message
          : "The imported workspace could not be saved.";
      setStorageError(message);
      throw error;
    }
  }, []);

  const projects = useMemo(() => workspace.projects, [workspace.projects]);
  const assets = useMemo(() => workspace.assets, [workspace.assets]);
  const tasks = useMemo(() => workspace.tasks, [workspace.tasks]);
  const runs = useMemo(() => workspace.runs, [workspace.runs]);
  const customGpts = useMemo(
    () => workspace.customGpts,
    [workspace.customGpts],
  );

  return {
    workspace,
    projects,
    assets,
    tasks,
    runs,
    customGpts,
    pluginStates: workspace.pluginStates,
    hydrated,
    storageError,
    addProject,
    updateProject,
    deleteProject,
    addAsset,
    updateAsset,
    deleteAsset,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    addRun,
    updateRun,
    deleteRun,
    setPluginStatus,
    togglePlugin,
    addCustomGpt,
    updateCustomGpt,
    toggleCustomGpt,
    deleteCustomGpt,
    getDueTasks,
    persistNow,
    importWorkspace,
  };
}
