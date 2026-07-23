"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { CHEAPGPT_STORAGE_VERSION, DEFAULT_PREFERENCES } from "../lib/constants";
import { sortConversations, upsertConversation } from "../lib/conversation";
import {
  emptyPersistedState,
  loadPersistedState,
  savePersistedState,
} from "../lib/storage";
import type {
  CheapGPTPreferences,
  Conversation,
  IntelligenceLevel,
  PersistedCheapGPTState,
} from "../lib/types";

export type AppView = "chat" | "profile";

function conversationIdFromPath(pathname: string) {
  const match = pathname.match(/^\/c\/([^/?#]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

function viewFromPath(pathname: string): AppView {
  return pathname === "/profile" ? "profile" : "chat";
}

export function useLocalConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );
  const [preferences, setPreferences] =
    useState<CheapGPTPreferences>(DEFAULT_PREFERENCES);
  const [activeView, setActiveView] = useState<AppView>("chat");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const restored =
      typeof window === "undefined"
        ? emptyPersistedState()
        : loadPersistedState(window.localStorage);
    const routeId =
      typeof window === "undefined"
        ? null
        : conversationIdFromPath(window.location.pathname);
    const routeView =
      typeof window === "undefined"
        ? "chat"
        : viewFromPath(window.location.pathname);
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      setConversations(sortConversations(restored.conversations));
      setPreferences(restored.preferences);
      setActiveView(routeView);
      setActiveConversationId(
        routeView === "chat" &&
          routeId &&
          restored.conversations.some(
            (conversation) => conversation.id === routeId,
          )
          ? routeId
          : restored.activeConversationId,
      );
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const state: PersistedCheapGPTState = {
      version: CHEAPGPT_STORAGE_VERSION,
      activeConversationId,
      conversations,
      preferences,
    };
    savePersistedState(window.localStorage, state);
  }, [activeConversationId, conversations, hydrated, preferences]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      const nextView = viewFromPath(window.location.pathname);
      const routeId = conversationIdFromPath(window.location.pathname);
      setActiveView(nextView);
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
    setActiveConversationId(conversationId);
  }, []);

  const openProfile = useCallback(() => {
    if (typeof window !== "undefined" && window.location.pathname !== "/profile") {
      window.history.pushState({}, "", "/profile");
    }
    setActiveView("profile");
  }, []);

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
      if (activeConversationId === conversationId) navigate(null);
    },
    [activeConversationId, navigate],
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

  return {
    conversations,
    activeConversation,
    activeConversationId,
    activeView,
    preferences,
    hydrated,
    addConversation,
    updateConversation,
    deleteConversation,
    newChat,
    selectConversation,
    openProfile,
    setIntelligenceLevel,
    setModelOverride,
    setSidebarCollapsed,
  };
}
