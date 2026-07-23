import {
  ACCEPTED_TEXT_EXTENSIONS,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  MAX_TOTAL_ATTACHMENT_CHARACTERS,
} from "./constants.ts";
import { createId } from "./id.ts";
import type { TextAttachment } from "./types.ts";

export function extensionOf(name: string) {
  const index = name.lastIndexOf(".");
  return index >= 0 ? name.slice(index).toLowerCase() : "";
}

export function isAcceptedTextFile(file: Pick<File, "name" | "type">) {
  return (
    file.type.startsWith("text/") ||
    file.type === "application/json" ||
    ACCEPTED_TEXT_EXTENSIONS.includes(
      extensionOf(file.name) as (typeof ACCEPTED_TEXT_EXTENSIONS)[number],
    )
  );
}

export function validateAttachmentSelection(
  files: Array<Pick<File, "name" | "size" | "type">>,
  existingCount = 0,
) {
  if (existingCount + files.length > MAX_ATTACHMENTS) {
    return `You can attach up to ${MAX_ATTACHMENTS} files.`;
  }
  const tooLarge = files.find((file) => file.size > MAX_ATTACHMENT_BYTES);
  if (tooLarge) return `${tooLarge.name} is larger than 1 MB.`;
  const unsupported = files.find((file) => !isAcceptedTextFile(file));
  if (unsupported) return `${unsupported.name} is not a supported text file.`;
  return null;
}

export async function readTextAttachments(
  files: File[],
): Promise<TextAttachment[]> {
  const attachments: TextAttachment[] = [];
  let totalCharacters = 0;

  for (const file of files) {
    const content = await file.text();
    totalCharacters += content.length;
    if (totalCharacters > MAX_TOTAL_ATTACHMENT_CHARACTERS) {
      throw new Error("Attached files contain too much text.");
    }
    attachments.push({
      id: createId("file"),
      name: file.name,
      mimeType: file.type || "text/plain",
      size: file.size,
      content,
    });
  }

  return attachments;
}

export function attachmentsAsContext(attachments: TextAttachment[]) {
  if (!attachments.length) return "";
  return attachments
    .map(
      (attachment) =>
        `\n\n--- Attached file: ${attachment.name} ---\n${attachment.content}`,
    )
    .join("");
}
