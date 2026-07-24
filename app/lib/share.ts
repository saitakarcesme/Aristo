export type ShareOutcome = "shared" | "copied" | "cancelled";

type ShareLocalContentOptions = {
  title: string;
  text?: string;
  url: string;
};

function isAbortError(error: unknown) {
  return (
    error instanceof DOMException
      ? error.name === "AbortError"
      : error instanceof Error && error.name === "AbortError"
  );
}

export function conversationUrl(
  origin: string,
  conversationId: string,
  messageId?: string,
) {
  const url = new URL(
    `/c/${encodeURIComponent(conversationId)}`,
    origin,
  );
  if (messageId) url.hash = `message-${messageId}`;
  return url.toString();
}

export function sharedClipboardText(text: string | undefined, url: string) {
  const cleanText = text?.trim() ?? "";
  return cleanText ? `${cleanText}\n\n${url}` : url;
}

export function markdownFilename(title: string) {
  const stem = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72)
    .toLowerCase();
  return `${stem || "cheaplcl-response"}.md`;
}

export async function writeClipboardText(value: string) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Fall through to the selection-based local clipboard path.
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.append(textarea);
  textarea.select();
  const copied = document.execCommand("copy");
  textarea.remove();
  if (!copied) throw new Error("Clipboard access is unavailable.");
}

export async function shareLocalContent({
  title,
  text,
  url,
}: ShareLocalContentOptions): Promise<ShareOutcome> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({
        title,
        ...(text?.trim() ? { text: text.trim() } : {}),
        url,
      });
      return "shared";
    } catch (error) {
      if (isAbortError(error)) return "cancelled";
    }
  }

  await writeClipboardText(sharedClipboardText(text, url));
  return "copied";
}

export function downloadMarkdown(title: string, content: string) {
  const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = markdownFilename(title);
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}
