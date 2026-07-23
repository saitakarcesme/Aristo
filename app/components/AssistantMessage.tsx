import type {
  ChatMessage,
  Conversation,
  MessageFeedback,
} from "../lib/types";
import { LoadingDots } from "./LoadingDots";
import { MarkdownContent } from "./MarkdownContent";
import { MessageActions } from "./MessageActions";

type AssistantMessageProps = {
  message: ChatMessage;
  conversation: Conversation;
  canRegenerate: boolean;
  onFeedback: (feedback: MessageFeedback) => void;
  onRegenerate: () => void;
  onNotice: (message: string) => void;
};

export function AssistantMessage({
  message,
  conversation,
  canRegenerate,
  onFeedback,
  onRegenerate,
  onNotice,
}: AssistantMessageProps) {
  return (
    <div className="assistant-turn">
      <div
        className="assistant-content"
        role="status"
        aria-live="polite"
        aria-atomic="false"
      >
        {message.content ? (
          <MarkdownContent content={message.content} />
        ) : message.status === "streaming" ? (
          <LoadingDots />
        ) : null}
        {message.status === "error" && (
          <p className="message-error">{message.error || "The response failed."}</p>
        )}
        {message.status === "stopped" && (
          <span className="message-stopped">Stopped</span>
        )}
        {message.content && message.status !== "streaming" && (
          <MessageActions
            content={message.content}
            messageId={message.id}
            conversation={conversation}
            feedback={message.feedback ?? null}
            canRegenerate={canRegenerate}
            onFeedback={onFeedback}
            onRegenerate={onRegenerate}
            onNotice={onNotice}
          />
        )}
      </div>
    </div>
  );
}
