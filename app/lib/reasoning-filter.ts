const OPENING_TAG = /<(?:think|thinking)(?:\s[^>]*)?>/i;
const CLOSING_TAG = /<\/(?:think|thinking)\s*>/i;

const OPENING_PREFIXES = ["<think", "<thinking"];
const CLOSING_PREFIXES = ["</think", "</thinking"];

function partialTagIndex(value: string, prefixes: string[]) {
  const lower = value.toLowerCase();
  const start = lower.lastIndexOf("<");
  if (start < 0) return -1;
  const suffix = lower.slice(start);
  return prefixes.some((prefix) => prefix.startsWith(suffix)) ? start : -1;
}

export function stripReasoningBlocks(value: string) {
  return value
    .replace(
      /<(?:think|thinking)(?:\s[^>]*)?>[\s\S]*?<\/(?:think|thinking)\s*>/gi,
      "",
    )
    .replace(/<\/?(?:think|thinking)(?:\s[^>]*)?>/gi, "")
    .trimStart();
}

export class ReasoningStreamFilter {
  private buffer = "";
  private hidden = false;

  push(chunk: string) {
    if (!chunk) return "";
    this.buffer += chunk;
    let output = "";

    while (this.buffer) {
      if (this.hidden) {
        const closing = CLOSING_TAG.exec(this.buffer);
        if (closing) {
          this.buffer = this.buffer.slice(closing.index + closing[0].length);
          this.hidden = false;
          continue;
        }

        const partial = partialTagIndex(this.buffer, CLOSING_PREFIXES);
        this.buffer = partial >= 0 ? this.buffer.slice(partial) : "";
        break;
      }

      const opening = OPENING_TAG.exec(this.buffer);
      if (opening) {
        output += this.buffer.slice(0, opening.index);
        this.buffer = this.buffer.slice(opening.index + opening[0].length);
        this.hidden = true;
        continue;
      }

      const partial = partialTagIndex(this.buffer, OPENING_PREFIXES);
      if (partial >= 0) {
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
    const output = this.hidden ? "" : stripReasoningBlocks(this.buffer);
    this.buffer = "";
    this.hidden = false;
    return output;
  }
}
