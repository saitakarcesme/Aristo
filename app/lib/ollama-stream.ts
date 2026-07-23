import type { OllamaStreamFrame } from "./types.ts";

export function isOllamaStreamFrame(value: unknown): value is OllamaStreamFrame {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.type === "content") {
    return typeof candidate.content === "string";
  }
  if (candidate.type === "error") {
    return typeof candidate.error === "string";
  }
  if (candidate.type === "done") {
    return (
      candidate.done === true &&
      typeof candidate.model === "string" &&
      isNonNegativeNumber(candidate.promptTokens) &&
      isNonNegativeNumber(candidate.outputTokens) &&
      isNonNegativeNumber(candidate.totalDuration)
    );
  }
  return false;
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export class NdjsonFrameDecoder {
  private buffer = "";

  push(chunk: string) {
    this.buffer += chunk;
    const lines = this.buffer.split(/\r?\n/);
    this.buffer = lines.pop() ?? "";
    return lines.flatMap((line) => this.parseLine(line));
  }

  flush() {
    const frames = this.parseLine(this.buffer);
    this.buffer = "";
    return frames;
  }

  private parseLine(line: string) {
    const trimmed = line.trim();
    if (!trimmed) return [] as OllamaStreamFrame[];
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return isOllamaStreamFrame(parsed) ? [parsed] : [];
    } catch {
      return [] as OllamaStreamFrame[];
    }
  }
}
