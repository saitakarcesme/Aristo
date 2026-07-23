const REASONING_TAGS = [
  "think",
  "thinking",
  "analysis",
  "reasoning",
  "reflection",
  "scratchpad",
] as const;

const TAG_PATTERN = new RegExp(
  `<(/?)(${REASONING_TAGS.join("|")})(?:\\s[^>]*)?>`,
  "i",
);
const TAG_PREFIXES = REASONING_TAGS.flatMap((tag) => [
  `<${tag}`,
  `</${tag}`,
]);

function partialTagIndex(value: string) {
  const lower = value.toLowerCase();
  const start = lower.lastIndexOf("<");
  if (start < 0) return -1;
  const suffix = lower.slice(start);
  return TAG_PREFIXES.some((prefix) => prefix.startsWith(suffix)) ? start : -1;
}

export class ReasoningStreamFilter {
  private buffer = "";
  private hiddenDepth = 0;

  push(chunk: string) {
    if (!chunk) return "";
    this.buffer += chunk;
    let output = "";

    while (this.buffer) {
      const tag = TAG_PATTERN.exec(this.buffer);
      if (tag) {
        if (this.hiddenDepth === 0) {
          output += this.buffer.slice(0, tag.index);
        }
        this.buffer = this.buffer.slice(tag.index + tag[0].length);
        if (tag[1]) {
          this.hiddenDepth = Math.max(0, this.hiddenDepth - 1);
        } else {
          this.hiddenDepth += 1;
        }
        continue;
      }

      const partial = partialTagIndex(this.buffer);
      if (this.hiddenDepth > 0) {
        this.buffer = partial >= 0 ? this.buffer.slice(partial) : "";
      } else if (partial >= 0) {
        output += this.buffer.slice(0, partial);
        this.buffer = this.buffer.slice(partial);
      } else {
        output += this.buffer;
        this.buffer = "";
      }
      break;
    }

    return output;
  }

  flush() {
    this.buffer = "";
    this.hiddenDepth = 0;
    return "";
  }
}

export function stripReasoningBlocks(value: string) {
  const filter = new ReasoningStreamFilter();
  return (filter.push(value) + filter.flush()).trimStart();
}
