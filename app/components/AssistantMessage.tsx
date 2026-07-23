import type { ChatMessage, MessageFeedback } from "../lib/types";
import { LoadingDots } from "./LoadingDots";
import { MarkdownContent } from "./MarkdownContent";
import { MessageActions } from "./MessageActions";

type AssistantMessageProps = {
  message: ChatMessage;
  canRegenerate: boolean;
  onFeedback: (feedback: MessageFeedback) => void;
  onRegenerate: () => void;
};

export function AssistantMessage({
  message,
  canRegenerate,
  onFeedback,
  onRegenerate,
}: AssistantMessageProps) {
  return (
    <div className="assistant-turn">
      <div className="assistant-mark" aria-label="Aristo">
        A
      </div>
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
            feedback={message.feedback ?? null}
            canRegenerate={canRegenerate}
            onFeedback={onFeedback}
            onRegenerate={onRegenerate}
          />
        )}
      </div>
    </div>
  );
}
