import type {
  ChatMessage,
  Conversation,
  MessageFeedback,
} from "../lib/types";
import { AssistantMessage } from "./AssistantMessage";
import { UserMessage } from "./UserMessage";

type MessageTurnProps = {
  message: ChatMessage;
  conversation: Conversation;
  isLast: boolean;
  onFeedback: (messageId: string, feedback: MessageFeedback) => void;
  onRegenerate: () => void;
  onNotice: (message: string) => void;
};

export function MessageTurn({
  message,
  conversation,
  isLast,
  onFeedback,
  onRegenerate,
  onNotice,
}: MessageTurnProps) {
  return (
    <article
      id={`message-${message.id}`}
      className={`message-turn ${message.role}-message`}
    >
      <h2 className="sr-only">
        {message.role === "user" ? "You said:" : "CheapLCL said:"}
      </h2>
      {message.role === "user" ? (
        <UserMessage message={message} />
      ) : (
        <AssistantMessage
          message={message}
          conversation={conversation}
          canRegenerate={isLast && conversation.messages.some((item) => item.role === "user")}
          onFeedback={(feedback) => onFeedback(message.id, feedback)}
          onRegenerate={onRegenerate}
          onNotice={onNotice}
        />
      )}
    </article>
  );
}
