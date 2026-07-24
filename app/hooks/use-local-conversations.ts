"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHEAPLCL_STORAGE_VERSION, DEFAULT_PREFERENCES } from "../lib/constants";
import {
  loadConversationState,
  saveConversationState,
} from "../lib/conversation-storage";
import { sortConversations, upsertConversation } from "../lib/conversation";
import { recoverInterruptedDataImport } from "../lib/import-journal";
import type {
  CheapLCLPreferences,
  Conversation,
  IntelligenceLevel,
  PersistedCheapLCLState,
} from "../lib/types";
import type { AppSection } from "../lib/workspace-types";

export type AppView = Exclude<AppSection, "more">;

function conversationIdFromPath(pathname: string) {
  const match = pathname.match(/^\/c\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function viewFromPath(pathname: string): AppView {
  if (pathname === "/profile") return "profile";
  if (pathname === "/library") return "library";
  if (pathname === "/images") return "images";
  if (pathname === "/projects" || pathname.startsWith("/projects/")) {
    return "projects";
  }
  if (pathname === "/sites") return "sites";
  if (pathname === "/scheduled") return "scheduled";
  if (pathname === "/plugins") return "plugins";
  if (pathname === "/gpts") return "gpts";
  return "chat";
}

function projectIdFromPath(pathname: string) {
  const match = pathname.match(/^\/projects\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function pathForView(view: AppView, projectId?: string | null) {
  if (view === "chat") return "/";
  if (view === "projects" && projectId) {
    return `/projects/${encodeURIComponent(projectId)}`;
  }
  return `/${view}`;
}

export function useLocalConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );
  const [preferences, setPreferences] =
    useState<CheapLCLPreferences>(DEFAULT_PREFERENCES);
  const [activeView, setActiveView] = useState<AppView>("chat");
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [storageError, setStorageError] = useState("");
  const latestStateRef = useRef<PersistedCheapLCLState>({
    version: CHEAPLCL_STORAGE_VERSION,
    activeConversationId: null,
    conversations: [],
    preferences: DEFAULT_PREFERENCES,
  });

  useEffect(() => {
    const routeId =
      typeof window === "undefined"
        ? null
        : conversationIdFromPath(window.location.pathname);
    const routeView =
      typeof window === "undefined"
        ? "chat"
        : viewFromPath(window.location.pathname);
    let cancelled = false;
    void recoverInterruptedDataImport()
      .then(() => loadConversationState())
      .then((restored) => {
        if (cancelled) return;
        const restoredConversations = sortConversations(restored.conversations);
        const restoredActiveId =
          routeView === "chat" &&
          routeId &&
          restoredConversations.some(
            (conversation) => conversation.id === routeId,
          )
            ? routeId
            : restored.activeConversationId;
        setConversations(restoredConversations);
        setPreferences(restored.preferences);
        setActiveView(routeView);
        setActiveProjectId(
          routeView === "projects"
            ? projectIdFromPath(window.location.pathname)
            : null,
        );
        setActiveConversationId(restoredActiveId);
        latestStateRef.current = {
          version: CHEAPLCL_STORAGE_VERSION,
          activeConversationId: restoredActiveId,
          conversations: restoredConversations,
          preferences: restored.preferences,
        };
        setHydrated(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStorageError(
          error instanceof Error ? error.message : "Chats could not be loaded.",
        );
        setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const state: PersistedCheapLCLState = {
      version: CHEAPLCL_STORAGE_VERSION,
      activeConversationId,
      conversations,
      preferences,
    };
    latestStateRef.current = state;
    const timer = window.setTimeout(() => {
      void saveConversationState(state)
        .then(() => setStorageError(""))
        .catch((error: unknown) =>
          setStorageError(
            error instanceof Error ? error.message : "Chats could not be saved.",
          ),
        );
    }, 250);
    return () => window.clearTimeout(timer);
  }, [activeConversationId, conversations, hydrated, preferences]);

  useEffect(
    () => () => {
      if (hydrated) {
        void saveConversationState(latestStateRef.current).catch(
          () => undefined,
        );
      }
    },
    [hydrated],
  );

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      const nextView = viewFromPath(window.location.pathname);
      const routeId = conversationIdFromPath(window.location.pathname);
      setActiveView(nextView);
      setActiveProjectId(
        nextView === "projects"
          ? projectIdFromPath(window.location.pathname)
          : null,
      );
      if (nextView === "chat") {
        setActiveConversationId(
          routeId &&
            conversations.some((conversation) => conversation.id === routeId)
            ? routeId
            : null,
        );
      }
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [conversations]);

  const navigate = useCallback((conversationId: string | null) => {
    if (typeof window !== "undefined") {
      const nextPath = conversationId
        ? `/c/${encodeURIComponent(conversationId)}`
        : "/";
      if (window.location.pathname !== nextPath) {
        window.history.pushState({}, "", nextPath);
      }
    }
    setActiveView("chat");
    setActiveProjectId(null);
    setActiveConversationId(conversationId);
  }, []);

  const openView = useCallback(
    (view: AppView, options?: { projectId?: string | null }) => {
      const projectId =
        view === "projects" ? (options?.projectId ?? null) : null;
      const nextPath = pathForView(view, projectId);
      if (
        typeof window !== "undefined" &&
        window.location.pathname !== nextPath
      ) {
        window.history.pushState({}, "", nextPath);
      }
      setActiveConversationId(view === "chat" ? null : activeConversationId);
      setActiveProjectId(projectId);
      setActiveView(view);
    },
    [activeConversationId],
  );

  const openProfile = useCallback(() => {
    openView("profile");
  }, [openView]);

  const openProject = useCallback(
    (projectId: string) => {
      openView("projects", { projectId });
    },
    [openView],
  );

  const closeProject = useCallback(() => {
    if (activeView !== "projects" || activeProjectId === null) return;
    const nextPath = pathForView("projects");
    if (
      typeof window !== "undefined" &&
      window.location.pathname !== nextPath
    ) {
      window.history.pushState({}, "", nextPath);
    }
    setActiveProjectId(null);
  }, [activeProjectId, activeView]);

  const addConversation = useCallback((conversation: Conversation) => {
    setConversations((current) => upsertConversation(current, conversation));
  }, []);

  const updateConversation = useCallback(
    (
      conversationId: string,
      updater: (conversation: Conversation) => Conversation,
    ) => {
      setConversations((current) => {
        const existing = current.find(
          (conversation) => conversation.id === conversationId,
        );
        if (!existing) return current;
        return upsertConversation(current, updater(existing));
      });
    },
    [],
  );

  const deleteConversation = useCallback(
    (conversationId: string) => {
      setConversations((current) =>
        current.filter((conversation) => conversation.id !== conversationId),
      );
      if (activeConversationId === conversationId) {
        if (activeView === "chat") navigate(null);
        else setActiveConversationId(null);
      }
    },
    [activeConversationId, activeView, navigate],
  );

  const activeConversation = useMemo(
    () =>
      conversations.find(
        (conversation) => conversation.id === activeConversationId,
      ) ?? null,
    [activeConversationId, conversations],
  );

  const newChat = useCallback(() => navigate(null), [navigate]);
  const selectConversation = useCallback(
    (conversationId: string) => navigate(conversationId),
    [navigate],
  );
  const setIntelligenceLevel = useCallback(
    (intelligenceLevel: IntelligenceLevel) =>
      setPreferences((current) => ({
        ...current,
        intelligenceLevel,
        modelOverride: "",
      })),
    [],
  );
  const setModelOverride = useCallback(
    (modelOverride: string) =>
      setPreferences((current) => ({ ...current, modelOverride })),
    [],
  );
  const setSidebarCollapsed = useCallback(
    (sidebarCollapsed: boolean) =>
      setPreferences((current) => ({ ...current, sidebarCollapsed })),
    [],
  );

  const importConversations = useCallback(
    async (
      incoming: Conversation[],
      mode: "merge" | "replace" = "merge",
      restoredActiveConversationId?: string | null,
    ) => {
      const cleanIncoming = sortConversations(incoming);
      const previousState = latestStateRef.current;
      const nextConversations =
        mode === "replace"
          ? cleanIncoming
          : cleanIncoming.reduce(
              (merged, conversation) =>
                upsertConversation(merged, conversation),
              previousState.conversations,
            );
      const nextActiveConversationId =
        mode === "replace"
          ? restoredActiveConversationId ?? null
          : previousState.activeConversationId;
      const nextState: PersistedCheapLCLState = {
        ...previousState,
        activeConversationId: nextActiveConversationId,
        conversations: nextConversations,
      };

      latestStateRef.current = nextState;
      setConversations(nextConversations);
      setActiveConversationId(nextActiveConversationId);
      try {
        await saveConversationState(nextState);
        setStorageError("");
      } catch (error) {
        latestStateRef.current = previousState;
        setConversations(previousState.conversations);
        setActiveConversationId(previousState.activeConversationId);
        const message =
          error instanceof Error ? error.message : "Chats could not be saved.";
        setStorageError(message);
        throw new Error(message);
      }
    },
    [],
  );

  const persistNow = useCallback(async () => {
    try {
      await saveConversationState(latestStateRef.current);
      setStorageError("");
      return true;
    } catch (error) {
      setStorageError(
        error instanceof Error ? error.message : "Chats could not be saved.",
      );
      return false;
    }
  }, []);

  return {
    conversations,
    activeConversation,
    activeConversationId,
    activeView,
    activeProjectId,
    preferences,
    hydrated,
    storageError,
    addConversation,
    updateConversation,
    deleteConversation,
    newChat,
    selectConversation,
    openView,
    openProfile,
    openProject,
    closeProject,
    setIntelligenceLevel,
    setModelOverride,
    setSidebarCollapsed,
    importConversations,
    persistNow,
  };
}
