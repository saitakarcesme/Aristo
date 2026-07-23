import {
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS,
  MAX_TOTAL_ATTACHMENT_CHARACTERS,
} from "./constants.ts";
import { createId } from "./id.ts";
import type { TextAttachment } from "./types.ts";
import type { LibraryAsset } from "./workspace-types.ts";

export type LibraryChatAttachmentResult =
  | { ok: true; attachment: TextAttachment }
  | { ok: false; error: string };

export function libraryAssetToTextAttachment(
  asset: LibraryAsset,
  existingAttachments: ReadonlyArray<Pick<TextAttachment, "content">> = [],
): LibraryChatAttachmentResult {
  if (asset.kind === "folder") {
    return { ok: false, error: "Folders cannot be attached to a chat." };
  }
  if (typeof asset.content !== "string") {
    return {
      ok: false,
      error: `${asset.name} is not a text document that this model can read.`,
    };
  }
  if (existingAttachments.length >= MAX_ATTACHMENTS) {
    return {
      ok: false,
      error: `You can attach up to ${MAX_ATTACHMENTS} files.`,
    };
  }

  const byteLength = new TextEncoder().encode(asset.content).byteLength;
  if (byteLength > MAX_ATTACHMENT_BYTES) {
    return {
      ok: false,
      error: `${asset.name} is larger than 1 MB.`,
    };
  }

  const totalCharacters =
    existingAttachments.reduce(
      (total, attachment) => total + attachment.content.length,
      0,
    ) + asset.content.length;
  if (totalCharacters > MAX_TOTAL_ATTACHMENT_CHARACTERS) {
    return {
      ok: false,
      error: "Attached files contain too much text.",
    };
  }

  return {
    ok: true,
    attachment: {
      id: createId("file"),
      name: asset.name,
      mimeType: asset.mimeType || "text/plain",
      size: byteLength,
      content: asset.content,
    },
  };
}
