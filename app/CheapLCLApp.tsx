"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "./components/AppShell";
import { ChatView } from "./components/ChatView";
import { DataTransferDialog } from "./components/DataTransferDialog";
import { GPTsView } from "./components/GPTsView";
import { Header } from "./components/Header";
import { LibraryView } from "./components/LibraryView";
import { MobileOverlay } from "./components/MobileOverlay";
import { ProfileView } from "./components/ProfileView";
import { PluginsView } from "./components/PluginsView";
import { ProjectDetailView } from "./components/ProjectDetailView";
import { ProjectsView } from "./components/ProjectsView";
import { ScheduledView } from "./components/ScheduledView";
import { Sidebar } from "./components/Sidebar";
import { SitesView } from "./components/SitesView";
import { Toast } from "./components/Toast";
import { useHotkeys } from "./hooks/use-hotkeys";
import { useFocusTrap } from "./hooks/use-focus-trap";
import { useLocalConversations } from "./hooks/use-local-conversations";
import { useLocalWorkspace } from "./hooks/use-local-workspace";
import { useOllamaModels } from "./hooks/use-ollama-models";
import {
  attachmentsAsContext,
  readTextAttachments,
  validateAttachmentSelection,
} from "./lib/attachments";
import {
  appendMessage,
  createAssistantMessage,
  createConversation,
  createUserMessage,
  renameConversation,
  removeLastAssistantTurn,
  setMessageFeedback,
  updateMessage,
} from "./lib/conversation";
import { resolveIntelligenceModel } from "./lib/intelligence";
import { runCrashSafeDataImport } from "./lib/import-journal";
import { libraryAssetToTextAttachment } from "./lib/library-chat";
import { NdjsonFrameDecoder } from "./lib/ollama-stream";
import { fetchOllama } from "./lib/ollama-client.ts";
import {
  enabledSkillInstructions,
  resolvedPluginCatalog,
} from "./lib/plugin-catalog";
import { ReasoningStreamFilter } from "./lib/reasoning-filter";
import type {
  ChatMessage,
  Conversation,
  IntelligenceLevel,
  MessageFeedback,
  OllamaModel,
  TextAttachment,
} from "./lib/types";

const MAX_REQUEST_HISTORY_CHARACTERS = 72_000;

function requestMessages(conversation: Conversation) {
  const messages = conversation.messages.flatMap((message) => {
    if (!message.content && !message.attachments?.length) return [];
    return [
      {
        role: message.role,
        content:
          message.content + attachmentsAsContext(message.attachments ?? []),
      },
    ];
  });
  const selected: typeof messages = [];
  let remaining = MAX_REQUEST_HISTORY_CHARACTERS;
  for (let index = messages.length - 1; index >= 0 && remaining > 0; index -= 1) {
    const message = messages[index]!;
    let content = message.content;
    if (content.length > remaining) {
      const marker = "[Earlier content truncated]\n";
      content =
        remaining > marker.length
          ? `${marker}${content.slice(-(remaining - marker.length))}`
          : content.slice(-remaining);
    }
    selected.push({ ...message, content });
    remaining -= content.length;
  }
  return selected.reverse();
}

export default function CheapLCLApp() {
  const {
    conversations,
    activeConversation,
    activeConversationId,
    activeView,
    activeProjectId,
    preferences,
    storageError: conversationStorageError,
    addConversation,
    updateConversation: updateConversationState,
    deleteConversation,
    newChat,
    openView,
    openProject,
    closeProject,
    selectConversation,
    setIntelligenceLevel,
    setModelOverride,
    setSidebarCollapsed,
    importConversations,
  } = useLocalConversations();
  const {
    workspace,
    projects,
    assets,
    tasks,
    runs,
    customGpts,
    pluginStates,
    hydrated: workspaceHydrated,
    storageError: workspaceStorageError,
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
    setPluginStatus,
    addCustomGpt,
    updateCustomGpt,
    toggleCustomGpt,
    deleteCustomGpt,
    getDueTasks,
    importWorkspace,
  } = useLocalWorkspace();
  const {
    models,
    connected,
    loading: loadingModels,
    error: modelError,
    authoritative: modelsAuthoritative,
    refresh: refreshModels,
  } = useOllamaModels();
  const [prompt, setPrompt] = useState("");
  const [attachments, setAttachments] = useState<TextAttachment[]>([]);
  const [generating, setGenerating] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [dataTransferOpen, setDataTransferOpen] = useState(false);
  const [pendingProjectId, setPendingProjectId] = useState<string | null>(null);
  const [pendingCustomGptId, setPendingCustomGptId] = useState<string | null>(
    null,
  );
  const [runningTaskIds, setRunningTaskIds] = useState<string[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const generationTargetRef = useRef<{
    conversationId: string;
    assistantId: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mobileSidebarRef = useRef<HTMLElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
  const runningTasksRef = useRef(new Set<string>());

  const selectedModel = useMemo(
    () => {
      const override = models.find(
        (model) => model.name === preferences.modelOverride,
      );
      return (
        override ??
        resolveIntelligenceModel(models, preferences.intelligenceLevel)
      );
    },
    [models, preferences.intelligenceLevel, preferences.modelOverride],
  );
  const activeProject = useMemo(
    () =>
      projects.find((project) => project.id === activeProjectId) ?? null,
    [activeProjectId, projects],
  );
  const activeProjectAssets = useMemo(
    () =>
      activeProjectId
        ? assets.filter((asset) => asset.projectId === activeProjectId)
        : [],
    [activeProjectId, assets],
  );
  const activeProjectConversations = useMemo(
    () =>
      activeProjectId
        ? conversations.filter(
            (conversation) => conversation.projectId === activeProjectId,
          )
        : [],
    [activeProjectId, conversations],
  );
  const plugins = useMemo(
    () => resolvedPluginCatalog(pluginStates),
    [pluginStates],
  );
  const activeSkillInstructions = useMemo(
    () => enabledSkillInstructions(pluginStates),
    [pluginStates],
  );

  useEffect(() => {
    if (
      !loadingModels &&
      modelsAuthoritative &&
      preferences.modelOverride &&
      !models.some((model) => model.name === preferences.modelOverride)
    ) {
      setModelOverride("");
    }
  }, [
    loadingModels,
    models,
    modelsAuthoritative,
    preferences.modelOverride,
    setModelOverride,
  ]);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    },
    [],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(""), 2_600);
  }, []);

  useEffect(() => {
    const error = conversationStorageError || workspaceStorageError;
    if (!error) return;
    const timer = window.setTimeout(() => showToast(error), 0);
    return () => window.clearTimeout(timer);
  }, [conversationStorageError, showToast, workspaceStorageError]);

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed(!preferences.sidebarCollapsed);
  }, [preferences.sidebarCollapsed, setSidebarCollapsed]);

  const closeMobileSidebar = useCallback(() => {
    setMobileSidebarOpen(false);
  }, []);

  useFocusTrap({
    active: mobileSidebarOpen,
    containerRef: mobileSidebarRef,
    inertSelector: ".app-column",
    onEscape: closeMobileSidebar,
  });

  const markAssistant = useCallback(
    (
      conversationId: string,
      assistantId: string,
      updater: (message: ChatMessage) => ChatMessage,
    ) => {
      updateConversationState(conversationId, (conversation) =>
        updateMessage(conversation, assistantId, updater),
      );
    },
    [updateConversationState],
  );

  const haltGeneration = useCallback(() => {
    const target = generationTargetRef.current;
    if (!target && !abortRef.current) return;

    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    generationTargetRef.current = null;
    setGenerating(false);

    if (target) {
      markAssistant(target.conversationId, target.assistantId, (message) =>
        message.status === "streaming"
          ? { ...message, status: "stopped" }
          : message,
      );
    }
  }, [markAssistant]);

  const startNewChat = useCallback(() => {
    haltGeneration();
    setPrompt("");
    setAttachments([]);
    setPendingProjectId(null);
    setPendingCustomGptId(null);
    newChat();
  }, [haltGeneration, newChat]);

  const startProjectChat = useCallback(
    (projectId: string) => {
      haltGeneration();
      setPrompt("");
      setAttachments([]);
      setPendingProjectId(projectId);
      setPendingCustomGptId(null);
      newChat();
    },
    [haltGeneration, newChat],
  );

  const selectConversationSafely = useCallback(
    (conversationId: string) => {
      haltGeneration();
      setPendingProjectId(null);
      setPendingCustomGptId(null);
      selectConversation(conversationId);
    },
    [haltGeneration, selectConversation],
  );

  const navigateView = useCallback(
    (view: Parameters<typeof openView>[0]) => {
      if (view !== "chat") haltGeneration();
      setPendingProjectId(null);
      setPendingCustomGptId(null);
      openView(view);
    },
    [haltGeneration, openView],
  );

  const startCustomGptChat = useCallback(
    (customGptId: string, starter?: string) => {
      const customGpt = customGpts.find(
        (candidate) =>
          candidate.id === customGptId && candidate.enabled,
      );
      if (!customGpt) {
        showToast("Enable this GPT before starting a conversation.");
        return;
      }
      haltGeneration();
      setPrompt(starter ?? "");
      setAttachments([]);
      setPendingProjectId(null);
      setPendingCustomGptId(customGpt.id);
      newChat();
      showToast(`${customGpt.name} is ready.`);
    },
    [customGpts, haltGeneration, newChat, showToast],
  );

  const useLibraryAssetInChat = useCallback(
    (asset: (typeof assets)[number]) => {
      const result = libraryAssetToTextAttachment(asset, attachments);
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      setAttachments((current) => [...current, result.attachment]);
      navigateView("chat");
      showToast(`${asset.name} added to the chat.`);
    },
    [attachments, navigateView, showToast],
  );

  useHotkeys({
    onNewChat: startNewChat,
    onToggleSidebar: toggleSidebar,
  });

  const runGeneration = useCallback(
    async (
      conversation: Conversation,
      assistantId: string,
      model: OllamaModel,
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const generation = ++generationRef.current;
      generationTargetRef.current = {
        conversationId: conversation.id,
        assistantId,
      };
      setGenerating(true);
      const decoder = new NdjsonFrameDecoder();
      const visibleFilter = new ReasoningStreamFilter();
      let completed = false;
      let outcome: "succeeded" | "failed" | "stopped" = "stopped";

      try {
        const response = await fetchOllama({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: model.name,
            backendId: model.backendId,
            messages: requestMessages(conversation),
            context: (() => {
              const project = conversation.projectId
                ? projects.find(
                    (candidate) => candidate.id === conversation.projectId,
                  )
                : undefined;
              const priorityContext: string[] = [];
              const fileContext: string[] = [];
              const customGpt = conversation.customGptId
                ? customGpts.find(
                    (candidate) => candidate.id === conversation.customGptId,
                  )
                : undefined;
              if (customGpt) {
                priorityContext.push(
                  `You are using the custom GPT "${customGpt.name}".`,
                  customGpt.description
                    ? `Custom GPT description:\n${customGpt.description}`
                    : "",
                  `Custom GPT system instructions:\n${customGpt.instructions}`,
                );
              }
              if (project) {
                const projectFiles = assets.filter(
                  (asset) =>
                    asset.projectId === project.id && Boolean(asset.content),
                );
                priorityContext.push(
                  `You are working inside the CheapLCL project "${project.name}".`,
                  project.description
                    ? `Project description:\n${project.description}`
                    : "",
                  project.instructions
                    ? `Project instructions:\n${project.instructions}`
                    : "",
                );
                fileContext.push(
                  ...projectFiles.map(
                    (asset) =>
                      `Project file: ${asset.name}\n${asset.content ?? ""}`,
                  ),
                );
              }
              if (project?.memoryMode !== "project-only") {
                priorityContext.push(
                  ...activeSkillInstructions.map(
                    (instruction) => `Enabled skill:\n${instruction}`,
                  ),
                );
              }
              return [...priorityContext, ...fileContext]
                .filter(Boolean)
                .join("\n\n");
            })(),
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          const body = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(body.error || "The local model could not respond.");
        }

        const reader = response.body.getReader();
        const textDecoder = new TextDecoder();
        const applyFrames = (
          frames: ReturnType<NdjsonFrameDecoder["push"]>,
        ) => {
          for (const frame of frames) {
            if (generation !== generationRef.current) return;
            if (frame.type === "content") {
              const visible = visibleFilter.push(frame.content);
              if (visible) {
                markAssistant(conversation.id, assistantId, (message) => ({
                  ...message,
                  content: message.content + visible,
                }));
              }
            }
            if (frame.type === "done") {
              const tail = visibleFilter.flush();
              markAssistant(conversation.id, assistantId, (message) => ({
                ...message,
                content: message.content + tail,
                status: "complete",
                completedAt: Date.now(),
                usage: {
                  promptTokens: frame.promptTokens,
                  outputTokens: frame.outputTokens,
                  totalTokens: frame.promptTokens + frame.outputTokens,
                  totalDurationNs: frame.totalDuration,
                  model: frame.model,
                },
              }));
              completed = true;
              outcome = "succeeded";
            }
            if (frame.type === "error") {
              throw new Error(frame.error);
            }
          }
        };

        while (generation === generationRef.current) {
          const { done, value } = await reader.read();
          if (done) break;
          applyFrames(decoder.push(textDecoder.decode(value, { stream: true })));
        }
        applyFrames(decoder.push(textDecoder.decode()));
        applyFrames(decoder.flush());

        if (!completed && generation === generationRef.current) {
          const tail = visibleFilter.flush();
          markAssistant(conversation.id, assistantId, (message) => ({
            ...message,
            content: message.content + tail,
            status: message.content || tail ? "stopped" : "error",
            error:
              message.content || tail
                ? undefined
                : "The local model stopped before responding.",
          }));
        }
      } catch (error) {
        if (generation !== generationRef.current) return "stopped";
        if (controller.signal.aborted) {
          outcome = "stopped";
          markAssistant(conversation.id, assistantId, (message) => ({
            ...message,
            status: "stopped",
          }));
        } else {
          outcome = "failed";
          const message =
            error instanceof Error ? error.message : "The response failed.";
          markAssistant(conversation.id, assistantId, (current) => ({
            ...current,
            status: "error",
            error: message,
          }));
          showToast(message);
        }
      } finally {
        if (generation === generationRef.current) {
          setGenerating(false);
          abortRef.current = null;
          generationTargetRef.current = null;
        }
      }
      return completed ? "succeeded" : outcome;
    },
    [
      activeSkillInstructions,
      assets,
      customGpts,
      markAssistant,
      projects,
      showToast,
    ],
  );

  const runScheduledTask = useCallback(
    async (taskId: string, scheduledFor = Date.now()) => {
      const task = tasks.find((candidate) => candidate.id === taskId);
      if (!task) throw new Error("The scheduled task no longer exists.");
      if (generating || runningTasksRef.current.size > 0) {
        throw new Error("Wait for the current response to finish first.");
      }
      const pinnedModel = task.model
        ? models.find((candidate) => candidate.name === task.model)
        : null;
      if (task.model && !pinnedModel) {
        const error = `The scheduled model “${task.model}” is not installed in Ollama. The task was paused.`;
        addRun({
          taskId,
          scheduledFor,
          status: "failed",
          startedAt: Date.now(),
          finishedAt: Date.now(),
          error,
        });
        updateTask(taskId, { enabled: false });
        throw new Error(error);
      }
      const model = pinnedModel ?? selectedModel;
      if (!model) {
        const error =
          "No Ollama model is installed. The scheduled task was paused.";
        addRun({
          taskId,
          scheduledFor,
          status: "failed",
          startedAt: Date.now(),
          finishedAt: Date.now(),
          error,
        });
        updateTask(taskId, { enabled: false });
        throw new Error(error);
      }

      runningTasksRef.current.add(taskId);
      setRunningTaskIds([...runningTasksRef.current]);
      const userMessage = createUserMessage(task.prompt);
      const assistantMessage = createAssistantMessage();
      let conversation = appendMessage(
        createConversation(model.name, userMessage),
        assistantMessage,
      );
      conversation = {
        ...conversation,
        title: task.title,
        source: "scheduled",
        ...(task.projectId ? { projectId: task.projectId } : {}),
      };
      addConversation(conversation);
      const runId = addRun({
        taskId,
        scheduledFor,
        status: "running",
        startedAt: Date.now(),
        conversationId: conversation.id,
      });

      try {
        const outcome = await runGeneration(
          conversation,
          assistantMessage.id,
          model,
        );
        updateRun(runId, {
          status:
            outcome === "succeeded"
              ? "succeeded"
              : outcome === "failed"
                ? "failed"
                : "cancelled",
          finishedAt: Date.now(),
          ...(outcome === "failed"
            ? { error: "The local model could not complete the task." }
            : {}),
        });
        if (outcome === "failed") {
          throw new Error("The local model could not complete the task.");
        }
        return conversation.id;
      } finally {
        runningTasksRef.current.delete(taskId);
        setRunningTaskIds([...runningTasksRef.current]);
      }
    },
    [
      addConversation,
      addRun,
      generating,
      models,
      runGeneration,
      selectedModel,
      tasks,
      updateTask,
      updateRun,
    ],
  );

  useEffect(() => {
    if (!workspaceHydrated) return;
    let cancelled = false;
    const executeDueTask = async () => {
      if (cancelled || generating || runningTasksRef.current.size > 0) return;
      const due = getDueTasks(Date.now())[0];
      if (!due?.nextRunAt) return;
      await runScheduledTask(due.id, due.nextRunAt);
    };
    const runDueTask = () => {
      const pending =
        typeof navigator !== "undefined" && navigator.locks
          ? navigator.locks.request(
              "cheaplcl-scheduled-runner",
              { ifAvailable: true },
              async (lock) => {
                if (lock) await executeDueTask();
              },
            )
          : executeDueTask();
      void pending.catch((error: unknown) => {
        if (!cancelled) {
          showToast(
            error instanceof Error
              ? error.message
              : "The scheduled task could not run.",
          );
        }
      });
    };
    runDueTask();
    const timer = window.setInterval(runDueTask, 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [
    generating,
    getDueTasks,
    runScheduledTask,
    showToast,
    workspaceHydrated,
  ]);

  const submitPrompt = useCallback(() => {
    if (generating) return;
    if (loadingModels) {
      showToast("Loading local Ollama models…");
      return;
    }
    if (!selectedModel) {
      showToast(modelError || "Choose an installed Ollama model first.");
      return;
    }
    const content = prompt.trim();
    if (!content && !attachments.length) return;

    const userMessage = createUserMessage(content, attachments);
    const assistantMessage = createAssistantMessage();
    let nextConversation: Conversation;

    if (activeConversation) {
      nextConversation = appendMessage(
        appendMessage(
          { ...activeConversation, model: selectedModel.name },
          userMessage,
        ),
        assistantMessage,
      );
      addConversation(nextConversation);
    } else {
      nextConversation = appendMessage(
        createConversation(selectedModel.name, userMessage),
        assistantMessage,
      );
      nextConversation = {
        ...nextConversation,
        source: "local",
        ...(pendingProjectId ? { projectId: pendingProjectId } : {}),
        ...(pendingCustomGptId
          ? { customGptId: pendingCustomGptId }
          : {}),
      };
      addConversation(nextConversation);
      selectConversation(nextConversation.id);
    }

    setPendingProjectId(null);
    setPendingCustomGptId(null);
    setPrompt("");
    setAttachments([]);
    void runGeneration(nextConversation, assistantMessage.id, selectedModel);
  }, [
    activeConversation,
    addConversation,
    attachments,
    generating,
    loadingModels,
    modelError,
    prompt,
    pendingProjectId,
    pendingCustomGptId,
    runGeneration,
    selectConversation,
    selectedModel,
    showToast,
  ]);

  const regenerate = useCallback(() => {
    if (!activeConversation || !selectedModel || generating) return;
    const withoutAssistant = removeLastAssistantTurn(activeConversation);
    if (!withoutAssistant.messages.some((message) => message.role === "user")) {
      return;
    }
    const assistant = createAssistantMessage();
    const nextConversation = appendMessage(
      { ...withoutAssistant, model: selectedModel.name },
      assistant,
    );
    addConversation(nextConversation);
    void runGeneration(nextConversation, assistant.id, selectedModel);
  }, [
    activeConversation,
    addConversation,
    generating,
    runGeneration,
    selectedModel,
  ]);

  const addFiles = useCallback(
    async (files: File[]) => {
      const validation = validateAttachmentSelection(files, attachments.length);
      if (validation) {
        showToast(validation);
        return;
      }
      try {
        const parsed = await readTextAttachments(files);
        setAttachments((current) => [...current, ...parsed]);
      } catch (error) {
        showToast(
          error instanceof Error ? error.message : "The files could not be read.",
        );
      }
    },
    [attachments.length, showToast],
  );

  const chooseModel = useCallback(
    (model: OllamaModel) => {
      setModelOverride(model.name);
      if (activeConversationId) {
        updateConversationState(activeConversationId, (conversation) => ({
          ...conversation,
          model: model.name,
          updatedAt: Date.now(),
        }));
      }
    },
    [activeConversationId, setModelOverride, updateConversationState],
  );

  const chooseIntelligence = useCallback(
    (level: IntelligenceLevel) => {
      setIntelligenceLevel(level);
      const nextModel = resolveIntelligenceModel(models, level);
      if (activeConversationId && nextModel) {
        updateConversationState(activeConversationId, (conversation) => ({
          ...conversation,
          model: nextModel.name,
          updatedAt: Date.now(),
        }));
      }
    },
    [
      activeConversationId,
      models,
      setIntelligenceLevel,
      updateConversationState,
    ],
  );

  const setFeedback = useCallback(
    (messageId: string, feedback: MessageFeedback) => {
      if (!activeConversationId) return;
      updateConversationState(activeConversationId, (conversation) =>
        setMessageFeedback(conversation, messageId, feedback),
      );
    },
    [activeConversationId, updateConversationState],
  );

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <AppShell
        sidebarCollapsed={preferences.sidebarCollapsed}
        sidebar={
          <Sidebar
            sidebarRef={mobileSidebarRef}
            collapsed={preferences.sidebarCollapsed}
            mobileOpen={mobileSidebarOpen}
            connected={connected}
            conversations={conversations}
            activeConversationId={activeConversationId}
            onToggleCollapsed={toggleSidebar}
            onCloseMobile={closeMobileSidebar}
            onNewChat={startNewChat}
            onSelect={selectConversationSafely}
            onUpdateConversation={updateConversationState}
            onDeleteConversation={deleteConversation}
            activeView={activeView}
            onNavigate={navigateView}
          />
        }
        header={
          <Header
            mobileMenuButtonRef={mobileMenuButtonRef}
            conversation={activeView === "chat" ? activeConversation : null}
            onOpenMobile={() => setMobileSidebarOpen(true)}
            onRenameConversation={(conversationId, title) =>
              updateConversationState(conversationId, (conversation) =>
                renameConversation(conversation, title),
              )
            }
            onDeleteConversation={deleteConversation}
            onNotice={showToast}
          />
        }
      >
        {activeView === "profile" ? (
          <ProfileView
            conversations={conversations}
            onManageData={() => setDataTransferOpen(true)}
          />
        ) : activeView === "library" ? (
          <LibraryView
            key="library"
            assets={assets}
            hydrated={workspaceHydrated}
            storageError={workspaceStorageError}
            onAddAsset={addAsset}
            onUpdateAsset={updateAsset}
            onDeleteAsset={deleteAsset}
            onUseInChat={useLibraryAssetInChat}
          />
        ) : activeView === "images" ? (
          <LibraryView
            key="images"
            title="Images"
            initialFilter="image"
            lockedToInitialFilter
            assets={assets}
            hydrated={workspaceHydrated}
            storageError={workspaceStorageError}
            onAddAsset={addAsset}
            onUpdateAsset={updateAsset}
            onDeleteAsset={deleteAsset}
            onUseInChat={useLibraryAssetInChat}
          />
        ) : activeView === "projects" && activeProject ? (
          <ProjectDetailView
            key={activeProject.id}
            project={activeProject}
            conversations={activeProjectConversations}
            assets={activeProjectAssets}
            onBack={closeProject}
            onUpdate={(changes) => updateProject(activeProject.id, changes)}
            onDelete={() => {
              for (const conversation of activeProjectConversations) {
                updateConversationState(conversation.id, (current) => {
                  const next = { ...current };
                  delete next.projectId;
                  return next;
                });
              }
              deleteProject(activeProject.id);
              closeProject();
              showToast("Project deleted.");
            }}
            onNewChat={() => startProjectChat(activeProject.id)}
            onOpenConversation={selectConversationSafely}
            onAddAsset={addAsset}
            onDeleteAsset={deleteAsset}
            onNotice={showToast}
          />
        ) : activeView === "projects" ? (
          <ProjectsView
            projects={projects}
            hydrated={workspaceHydrated}
            storageError={workspaceStorageError}
            onAddProject={addProject}
            onUpdateProject={updateProject}
            onDeleteProject={(projectId) => {
              for (const conversation of conversations) {
                if (conversation.projectId !== projectId) continue;
                updateConversationState(conversation.id, (current) => {
                  const next = { ...current };
                  delete next.projectId;
                  return next;
                });
              }
              deleteProject(projectId);
              showToast("Project deleted.");
            }}
            onOpenProject={openProject}
          />
        ) : activeView === "sites" ? (
          <SitesView
            assets={assets}
            hydrated={workspaceHydrated}
            storageError={workspaceStorageError}
            onAddAsset={addAsset}
            onUpdateAsset={updateAsset}
            onDeleteAsset={deleteAsset}
          />
        ) : activeView === "scheduled" ? (
          <ScheduledView
            tasks={tasks}
            runs={runs}
            projects={projects}
            models={models.map((model) => ({
              id: model.name,
              label: model.name,
            }))}
            runningTaskIds={runningTaskIds}
            onCreateTask={addTask}
            onUpdateTask={updateTask}
            onDeleteTask={deleteTask}
            onToggleTask={toggleTask}
            onRunTaskNow={runScheduledTask}
            onOpenConversation={selectConversationSafely}
          />
        ) : activeView === "plugins" ? (
          <PluginsView
            key="plugins"
            plugins={plugins}
            onSetInstalled={(pluginId, installed) => {
              setPluginStatus(
                pluginId,
                installed ? "enabled" : "uninstalled",
              );
            }}
            onSetEnabled={(pluginId, enabled) =>
              setPluginStatus(pluginId, enabled ? "enabled" : "disabled")
            }
            onOpenPlugin={(pluginId) => {
              if (pluginId === "local-library") navigateView("library");
              else if (pluginId === "local-projects") navigateView("projects");
              else if (pluginId === "local-scheduled") navigateView("scheduled");
              else if (pluginId === "local-data-transfer") {
                setDataTransferOpen(true);
              } else if (pluginId === "local-ollama") {
                navigateView("chat");
                showToast("Choose any installed Ollama model in the composer.");
              }
            }}
          />
        ) : activeView === "gpts" ? (
          <GPTsView
            customGpts={customGpts}
            hydrated={workspaceHydrated}
            storageError={workspaceStorageError}
            onAddCustomGpt={addCustomGpt}
            onUpdateCustomGpt={updateCustomGpt}
            onDeleteCustomGpt={(customGptId) => {
              if (pendingCustomGptId === customGptId) {
                setPendingCustomGptId(null);
              }
              deleteCustomGpt(customGptId);
              showToast("GPT deleted.");
            }}
            onToggleCustomGpt={(customGptId) => {
              if (
                pendingCustomGptId === customGptId &&
                customGpts.find((item) => item.id === customGptId)?.enabled
              ) {
                setPendingCustomGptId(null);
              }
              toggleCustomGpt(customGptId);
            }}
            onUseCustomGpt={startCustomGptChat}
          />
        ) : (
          <ChatView
            conversation={activeConversation}
            prompt={prompt}
            attachments={attachments}
            models={models}
            intelligenceLevel={preferences.intelligenceLevel}
            modelOverride={preferences.modelOverride}
            selectedModel={selectedModel?.name ?? ""}
            connected={connected}
            loadingModels={loadingModels}
            modelError={modelError}
            generating={generating}
            onPromptChange={setPrompt}
            onSubmit={submitPrompt}
            onStop={haltGeneration}
            onFiles={addFiles}
            onRemoveAttachment={(attachmentId) =>
              setAttachments((current) =>
                current.filter((attachment) => attachment.id !== attachmentId),
              )
            }
            onSelectIntelligence={chooseIntelligence}
            onSelectModel={chooseModel}
            onRefreshModels={refreshModels}
            onVoiceUnavailable={() =>
              showToast("Voice input is not supported in this browser.")
            }
            onFeedback={setFeedback}
            onRegenerate={regenerate}
            onNotice={showToast}
          />
        )}
      </AppShell>
      <MobileOverlay
        open={mobileSidebarOpen}
        onClick={closeMobileSidebar}
      />
      <Toast message={toast} />
      <DataTransferDialog
        open={dataTransferOpen}
        conversations={conversations}
        workspace={workspace}
        onClose={() => setDataTransferOpen(false)}
        onImport={async (result) => {
          await runCrashSafeDataImport({
            previousConversations: {
              version: 1,
              activeConversationId,
              conversations,
              preferences,
            },
            previousWorkspace: workspace,
            applyNextWorkspace: result.importedWorkspace
              ? () => importWorkspace(result.workspace)
              : async () => undefined,
            applyNextConversations: () =>
              importConversations(result.conversations, "replace"),
            restorePreviousWorkspace: () => importWorkspace(workspace),
            restorePreviousConversations: () =>
              importConversations(
                conversations,
                "replace",
                activeConversationId,
              ),
          });
          showToast(
            result.importedWorkspace
              ? `${result.importedConversations.length} conversations and the workspace imported.`
              : `${result.importedConversations.length} conversations imported.`,
          );
        }}
      />
    </>
  );
}
