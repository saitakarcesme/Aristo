"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "./components/AppShell";
import { ChatView } from "./components/ChatView";
import { Header } from "./components/Header";
import { MobileOverlay } from "./components/MobileOverlay";
import { ProfileView } from "./components/ProfileView";
import { Sidebar } from "./components/Sidebar";
import { Toast } from "./components/Toast";
import { useHotkeys } from "./hooks/use-hotkeys";
import { useFocusTrap } from "./hooks/use-focus-trap";
import { useLocalConversations } from "./hooks/use-local-conversations";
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
  removeLastAssistantTurn,
  setMessageFeedback,
  updateMessage,
} from "./lib/conversation";
import { resolveIntelligenceModel } from "./lib/intelligence";
import { NdjsonFrameDecoder } from "./lib/ollama-stream";
import { ReasoningStreamFilter } from "./lib/reasoning-filter";
import type {
  ChatMessage,
  Conversation,
  IntelligenceLevel,
  MessageFeedback,
  OllamaModel,
  TextAttachment,
} from "./lib/types";

function requestMessages(conversation: Conversation) {
  return conversation.messages.flatMap((message) => {
    if (!message.content && !message.attachments?.length) return [];
    return [
      {
        role: message.role,
        content:
          message.content + attachmentsAsContext(message.attachments ?? []),
      },
    ];
  });
}

export default function CheapGPTApp() {
  const {
    conversations,
    activeConversation,
    activeConversationId,
    activeView,
    preferences,
    addConversation,
    updateConversation: updateConversationState,
    deleteConversation,
    newChat,
    openProfile,
    selectConversation,
    setIntelligenceLevel,
    setModelOverride,
    setSidebarCollapsed,
  } = useLocalConversations();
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
  const abortRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);
  const generationTargetRef = useRef<{
    conversationId: string;
    assistantId: string;
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const mobileSidebarRef = useRef<HTMLElement>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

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
    newChat();
  }, [haltGeneration, newChat]);

  const selectConversationSafely = useCallback(
    (conversationId: string) => {
      haltGeneration();
      selectConversation(conversationId);
    },
    [haltGeneration, selectConversation],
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

      try {
        const response = await fetch("/api/ollama", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: model.name,
            backendId: model.backendId,
            messages: requestMessages(conversation),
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
        if (generation !== generationRef.current) return;
        if (controller.signal.aborted) {
          markAssistant(conversation.id, assistantId, (message) => ({
            ...message,
            status: "stopped",
          }));
        } else {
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
    },
    [markAssistant, showToast],
  );

  const submitPrompt = useCallback(() => {
    if (generating || !selectedModel) {
      if (!selectedModel) showToast("Choose an installed Ollama model first.");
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
      addConversation(nextConversation);
      selectConversation(nextConversation.id);
    }

    setPrompt("");
    setAttachments([]);
    void runGeneration(nextConversation, assistantMessage.id, selectedModel);
  }, [
    activeConversation,
    addConversation,
    attachments,
    generating,
    prompt,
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
            profileActive={activeView === "profile"}
            onOpenProfile={openProfile}
            onUnavailableSurface={(surface) =>
              showToast(`${surface} is available as a local preview.`)
            }
          />
        }
        header={
          <Header
            mobileMenuButtonRef={mobileMenuButtonRef}
            onOpenMobile={() => setMobileSidebarOpen(true)}
          />
        }
      >
        {activeView === "profile" ? (
          <ProfileView conversations={conversations} />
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
          />
        )}
      </AppShell>
      <MobileOverlay
        open={mobileSidebarOpen}
        onClick={closeMobileSidebar}
      />
      <Toast message={toast} />
    </>
  );
}
