import type { Conversation } from "../lib/types";
import { ConversationItem } from "./ConversationItem";

type ConversationHistoryProps = {
  conversations: Conversation[];
  activeConversationId: string | null;
  onSelect: (conversationId: string) => void;
  onRename: (conversation: Conversation) => void;
  onDelete: (conversation: Conversation) => void;
};

export function ConversationHistory({
  conversations,
  activeConversationId,
  onSelect,
  onRename,
  onDelete,
}: ConversationHistoryProps) {
  if (!conversations.length) return <div className="history-spacer" />;

  return (
    <section className="history-section" aria-labelledby="recents-heading">
      <h2 id="recents-heading">Recents</h2>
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
    </section>
  );
}
