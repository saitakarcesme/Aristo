import type { OllamaModel } from "./types.ts";

export function formatBytes(bytes?: number) {
  if (!bytes || bytes < 1) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    units.length - 1,
    Math.floor(Math.log(bytes) / Math.log(1024)),
  );
  const value = bytes / 1024 ** index;
  return `${value >= 10 || index === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[index]}`;
}

export function formatModelMeta(model: OllamaModel) {
  return [
    model.details?.parameter_size,
    model.details?.quantization_level,
    formatBytes(model.size),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function formatConversationDate(timestamp: number, now = Date.now()) {
  const elapsed = Math.max(0, now - timestamp);
  const day = 86_400_000;
  if (elapsed < day) return "Today";
  if (elapsed < day * 2) return "Yesterday";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
  }).format(new Date(timestamp));
}
