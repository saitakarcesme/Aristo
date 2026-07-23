import {
  MAX_CONVERSATIONS,
  MAX_MESSAGES_PER_CONVERSATION,
} from "./constants.ts";
import { createId } from "./id.ts";
import { titleFromPrompt } from "./title.ts";
import type {
  ChatMessage,
  Conversation,
  MessageFeedback,
  TextAttachment,
} from "./types.ts";

export function createUserMessage(
  content: string,
  attachments: TextAttachment[] = [],
): ChatMessage {
  return {
    id: createId("message"),
    role: "user",
    content,
    createdAt: Date.now(),
    status: "complete",
    ...(attachments.length ? { attachments } : {}),
  };
}

export function createAssistantMessage(): ChatMessage {
  return {
    id: createId("message"),
    role: "assistant",
    content: "",
    createdAt: Date.now(),
    status: "streaming",
    feedback: null,
  };
}

export function createConversation(
  model: string,
  firstMessage: ChatMessage,
): Conversation {
  const now = Date.now();
  return {
    id: createId("chat"),
    title: titleFromPrompt(firstMessage.content),
    model,
    createdAt: now,
    updatedAt: now,
    messages: [firstMessage],
  };
}

export function sortConversations(conversations: Conversation[]) {
  return [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function upsertConversation(
  conversations: Conversation[],
  next: Conversation,
) {
  const withoutCurrent = conversations.filter(
    (conversation) => conversation.id !== next.id,
  );
  return sortConversations([next, ...withoutCurrent]).slice(0, MAX_CONVERSATIONS);
}

export function appendMessage(
  conversation: Conversation,
  message: ChatMessage,
) {
  return {
    ...conversation,
    updatedAt: Date.now(),
    messages: [...conversation.messages, message].slice(
      -MAX_MESSAGES_PER_CONVERSATION,
    ),
  };
}

export function updateMessage(
  conversation: Conversation,
  messageId: string,
  updater: (message: ChatMessage) => ChatMessage,
) {
  return {
    ...conversation,
    updatedAt: Date.now(),
    messages: conversation.messages.map((message) =>
      message.id === messageId ? updater(message) : message,
    ),
  };
}

export function removeLastAssistantTurn(conversation: Conversation) {
  const messages = [...conversation.messages];
  if (messages.at(-1)?.role === "assistant") messages.pop();
  return {
    ...conversation,
    updatedAt: Date.now(),
    messages,
  };
}

export function renameConversation(
  conversation: Conversation,
  title: string,
) {
  const nextTitle = title.replace(/\s+/g, " ").trim();
  if (!nextTitle) return conversation;
  return {
    ...conversation,
    title: nextTitle.slice(0, 80),
    updatedAt: Date.now(),
  };
}

export function setMessageFeedback(
  conversation: Conversation,
  messageId: string,
  feedback: MessageFeedback,
) {
  return updateMessage(conversation, messageId, (message) => ({
    ...message,
    feedback: message.feedback === feedback ? null : feedback,
  }));
}
