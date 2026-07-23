import type { Conversation } from "./types";

export type ConversationSearchResult = {
  conversation: Conversation;
  snippet: string;
};

export function normalizeChatSearchValue(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function messageSnippet(
  content: string,
  normalizedQuery: string,
  role: "user" | "assistant",
) {
  const visibleContent = content.replace(/\s+/g, " ").trim();
  if (!visibleContent) return "";

  const matchIndex = normalizeChatSearchValue(visibleContent).indexOf(
    normalizedQuery,
  );
  if (matchIndex < 0) return "";

  const prefix = role === "user" ? "You: " : "CheapGPT: ";
  const radius = 54;
  const start = Math.max(0, matchIndex - radius);
  const end = Math.min(
    visibleContent.length,
    matchIndex + normalizedQuery.length + radius,
  );
  return `${prefix}${start > 0 ? "…" : ""}${visibleContent.slice(start, end)}${
    end < visibleContent.length ? "…" : ""
  }`;
}

export function searchConversations(
  conversations: Conversation[],
  query: string,
): ConversationSearchResult[] {
  const normalizedQuery = normalizeChatSearchValue(query);

  if (!normalizedQuery) {
    return conversations.map((conversation) => ({
      conversation,
      snippet: "",
    }));
  }

  return conversations.flatMap((conversation) => {
    const titleMatches = normalizeChatSearchValue(
      conversation.title,
    ).includes(normalizedQuery);
    const matchingMessage = conversation.messages.find((message) =>
      normalizeChatSearchValue(message.content).includes(normalizedQuery),
    );

    if (!titleMatches && !matchingMessage) return [];

    return [
      {
        conversation,
        snippet: matchingMessage
          ? messageSnippet(
              matchingMessage.content,
              normalizedQuery,
              matchingMessage.role,
            )
          : "",
      },
    ];
  });
}
