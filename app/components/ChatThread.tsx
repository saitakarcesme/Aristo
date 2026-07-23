"use client";

import { useEffect, useRef } from "react";
import type { Conversation, MessageFeedback } from "../lib/types";
import { MessageTurn } from "./MessageTurn";

type ChatThreadProps = {
  conversation: Conversation;
  onFeedback: (messageId: string, feedback: MessageFeedback) => void;
  onRegenerate: () => void;
  onNotice: (message: string) => void;
};

export function ChatThread({
  conversation,
  onFeedback,
  onRegenerate,
  onNotice,
}: ChatThreadProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastMessage = conversation.messages.at(-1);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
  }, [conversation.id, lastMessage?.content, conversation.messages.length]);

  return (
    <div className="thread-scroll" ref={scrollRef}>
      <div className="thread-content">
        {conversation.messages.map((message, index) => (
          <MessageTurn
            key={message.id}
            message={message}
            conversation={conversation}
            isLast={index === conversation.messages.length - 1}
            onFeedback={onFeedback}
            onRegenerate={onRegenerate}
            onNotice={onNotice}
          />
        ))}
      </div>
    </div>
  );
}
