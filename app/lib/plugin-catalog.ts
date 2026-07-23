import type { WorkspacePlugin } from "../components/PluginsView";
import type { BuiltinPluginStatus } from "./workspace-types";

type CatalogPlugin = Omit<WorkspacePlugin, "installed" | "enabled"> & {
  defaultInstalled: boolean;
  defaultEnabled: boolean;
  systemInstruction?: string;
};

export const PLUGIN_CATALOG: readonly CatalogPlugin[] = [
  {
    id: "local-ollama",
    name: "Ollama",
    description: "Use every model discovered from your local Ollama servers.",
    category: "Developer Tools",
    surface: "plugin",
    source: "local",
    connection: "connected",
    icon: "◎",
    free: true,
    defaultInstalled: true,
    defaultEnabled: true,
    capabilities: ["Local model discovery", "Streaming responses"],
  },
  {
    id: "local-library",
    name: "Library",
    description: "Upload, search, preview, download, and reuse local files.",
    category: "Productivity",
    surface: "plugin",
    source: "builtin",
    connection: "ready",
    icon: "▥",
    free: true,
    defaultInstalled: true,
    defaultEnabled: true,
    capabilities: ["Files", "Notes", "Images"],
  },
  {
    id: "local-projects",
    name: "Projects",
    description: "Keep chats, instructions, and reference files together.",
    category: "Productivity",
    surface: "plugin",
    source: "builtin",
    connection: "ready",
    icon: "□",
    free: true,
    defaultInstalled: true,
    defaultEnabled: true,
    capabilities: ["Project instructions", "Project files"],
  },
  {
    id: "local-scheduled",
    name: "Scheduled tasks",
    description: "Run once, daily, or weekly prompts in your chosen time zone.",
    category: "Productivity",
    surface: "plugin",
    source: "builtin",
    connection: "ready",
    icon: "◷",
    free: true,
    defaultInstalled: true,
    defaultEnabled: true,
    capabilities: ["Reminders", "Recurring prompts", "Run history"],
  },
  {
    id: "local-data-transfer",
    name: "Chat data transfer",
    description: "Import ChatGPT exports and back up all CheapGPT conversations.",
    category: "Data & Analytics",
    surface: "plugin",
    source: "builtin",
    connection: "ready",
    icon: "⇄",
    free: true,
    defaultInstalled: true,
    defaultEnabled: true,
    capabilities: ["ChatGPT import", "CheapGPT backup"],
  },
  {
    id: "skill-data-analysis",
    name: "Data analyst",
    description: "Explain tables, calculate carefully, and surface assumptions.",
    category: "Data & Analytics",
    surface: "skill",
    source: "builtin",
    connection: "ready",
    icon: "▦",
    free: true,
    defaultInstalled: true,
    defaultEnabled: false,
    capabilities: ["Analysis", "Tables", "Statistics"],
    systemInstruction:
      "When analyzing data, state assumptions, show the important calculations, and verify totals.",
  },
  {
    id: "skill-code-review",
    name: "Code review",
    description: "Review code for correctness, security, tests, and maintainability.",
    category: "Developer Tools",
    surface: "skill",
    source: "builtin",
    connection: "ready",
    icon: "</>",
    free: true,
    defaultInstalled: true,
    defaultEnabled: false,
    capabilities: ["Bug finding", "Security review", "Testing"],
    systemInstruction:
      "For code reviews, prioritize concrete correctness and security findings with file and line references.",
  },
  {
    id: "skill-research",
    name: "Research synthesis",
    description: "Structure evidence, disagreements, and unanswered questions.",
    category: "Education & Research",
    surface: "skill",
    source: "builtin",
    connection: "ready",
    icon: "⌕",
    free: true,
    defaultInstalled: true,
    defaultEnabled: false,
    capabilities: ["Synthesis", "Source comparison"],
    systemInstruction:
      "For research synthesis, separate sourced facts, inferences, disagreements, and open questions.",
  },
  {
    id: "skill-writing",
    name: "Writing and editing",
    description: "Draft and revise clear prose while preserving the author’s voice.",
    category: "Creativity",
    surface: "skill",
    source: "builtin",
    connection: "ready",
    icon: "✎",
    free: true,
    defaultInstalled: true,
    defaultEnabled: false,
    capabilities: ["Drafting", "Editing", "Tone"],
    systemInstruction:
      "When writing or editing, preserve the requested voice and remove unnecessary repetition.",
  },
];

export function resolvedPluginCatalog(
  states: Record<string, BuiltinPluginStatus>,
) {
  return PLUGIN_CATALOG.map((plugin): WorkspacePlugin => {
    const status = states[plugin.id];
    const installed =
      status === "uninstalled"
        ? false
        : status === "enabled" || status === "disabled"
          ? true
          : plugin.defaultInstalled;
    const enabled =
      installed &&
      (status === "enabled"
        ? true
        : status === "disabled"
          ? false
          : plugin.defaultEnabled);
    return { ...plugin, installed, enabled };
  });
}

export function enabledSkillInstructions(
  states: Record<string, BuiltinPluginStatus>,
) {
  return PLUGIN_CATALOG.filter(
    (plugin) =>
      plugin.systemInstruction &&
      resolvedPluginCatalog(states).some(
        (resolved) => resolved.id === plugin.id && resolved.enabled,
      ),
  ).map((plugin) => plugin.systemInstruction!);
}
