import type { AristoPreferences } from "./types.ts";

export const ARISTO_STORAGE_KEY = "aristo.chat.v1";
export const ARISTO_STORAGE_VERSION = 1 as const;

export const DEFAULT_PREFERENCES: AristoPreferences = {
  selectedModel: "",
  sidebarCollapsed: false,
};

export const MAX_CONVERSATIONS = 100;
export const MAX_MESSAGES_PER_CONVERSATION = 500;
export const MAX_PROMPT_CHARACTERS = 120_000;
export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 1_000_000;
export const MAX_TOTAL_ATTACHMENT_CHARACTERS = 100_000;

export const ACCEPTED_TEXT_EXTENSIONS = [
  ".txt",
  ".md",
  ".markdown",
  ".csv",
  ".json",
  ".log",
  ".xml",
  ".yaml",
  ".yml",
  ".html",
  ".css",
  ".js",
  ".jsx",
  ".ts",
  ".tsx",
  ".py",
  ".rs",
  ".go",
  ".java",
  ".c",
  ".cpp",
  ".h",
] as const;

export const ACCEPTED_TEXT_FILES = ACCEPTED_TEXT_EXTENSIONS.join(",");
