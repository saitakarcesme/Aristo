import type {
  Conversation,
  IntelligenceLevel,
  MessageFeedback,
  OllamaModel,
  TextAttachment,
} from "../lib/types";
import { ChatThread } from "./ChatThread";
import { Composer } from "./Composer";
import { EmptyState } from "./EmptyState";

type ChatViewProps = {
  conversation: Conversation | null;
  prompt: string;
  attachments: TextAttachment[];
  models: OllamaModel[];
  intelligenceLevel: IntelligenceLevel;
  modelOverride: string;
  selectedModel: string;
  connected: boolean;
  loadingModels: boolean;
  modelError: string;
  generating: boolean;
  onPromptChange: (value: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  onFiles: (files: File[]) => void;
  onRemoveAttachment: (attachmentId: string) => void;
  onSelectIntelligence: (level: IntelligenceLevel) => void;
  onSelectModel: (model: OllamaModel) => void;
  onRefreshModels: () => void;
  onVoiceUnavailable: () => void;
  onFeedback: (messageId: string, feedback: MessageFeedback) => void;
  onRegenerate: () => void;
};

export function ChatView({
  conversation,
  prompt,
  attachments,
  models,
  intelligenceLevel,
  modelOverride,
  selectedModel,
  connected,
  loadingModels,
  modelError,
  generating,
  onPromptChange,
  onSubmit,
  onStop,
  onFiles,
  onRemoveAttachment,
  onSelectIntelligence,
  onSelectModel,
  onRefreshModels,
  onVoiceUnavailable,
  onFeedback,
  onRegenerate,
}: ChatViewProps) {
  return (
    <main id="main" className={`chat-main${conversation ? " has-chat" : " is-empty"}`}>
      {conversation ? (
        <ChatThread
          conversation={conversation}
          onFeedback={onFeedback}
          onRegenerate={onRegenerate}
        />
      ) : (
        <EmptyState />
      )}

      <div className={`composer-dock${conversation ? "" : " is-home"}`}>
        <Composer
          value={prompt}
          attachments={attachments}
          models={models}
          intelligenceLevel={intelligenceLevel}
          modelOverride={modelOverride}
          selectedModel={selectedModel}
          connected={connected}
          loadingModels={loadingModels}
          modelError={modelError}
          generating={generating}
          onChange={onPromptChange}
          onSubmit={onSubmit}
          onStop={onStop}
          onFiles={onFiles}
          onRemoveAttachment={onRemoveAttachment}
          onSelectIntelligence={onSelectIntelligence}
          onSelectModel={onSelectModel}
          onRefreshModels={onRefreshModels}
          onVoiceUnavailable={onVoiceUnavailable}
        />
        <p className="disclaimer">CheapGPT can make mistakes. Check important info.</p>
      </div>
    </main>
  );
}
