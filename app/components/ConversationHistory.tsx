import type { Conversation } from "../lib/types";
import { ConversationItem } from "./ConversationItem";

type ConversationHistoryProps = {
  conversations: Conversation[];
  activeConversationId: string | null;
  emptyLabel?: string;
  onSelect: (conversationId: string) => void;
  onRename: (conversation: Conversation) => void;
  onDelete: (conversation: Conversation) => void;
};

export function ConversationHistory({
  conversations,
  activeConversationId,
  emptyLabel,
  onSelect,
  onRename,
  onDelete,
}: ConversationHistoryProps) {
  if (!conversations.length && !emptyLabel) {
    return <div className="history-spacer" />;
  }

  return (
    <section className="history-section" aria-labelledby="recents-heading">
      <h2 id="recents-heading">Recents</h2>
      {emptyLabel ? (
        <p className="history-empty">{emptyLabel}</p>
      ) : (
        <div className="conversation-list">
          {conversations.map((conversation) => (
            <ConversationItem
              key={conversation.id}
              conversation={conversation}
              active={conversation.id === activeConversationId}
              onSelect={() => onSelect(conversation.id)}
              onRename={() => onRename(conversation)}
              onDelete={() => onDelete(conversation)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
