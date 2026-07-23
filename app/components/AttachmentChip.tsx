import { CloseIcon, FileIcon } from "../icons";
import { formatBytes } from "../lib/format";
import type { TextAttachment } from "../lib/types";

type AttachmentChipProps = {
  attachment: TextAttachment;
  onRemove: () => void;
};

export function AttachmentChip({
  attachment,
  onRemove,
}: AttachmentChipProps) {
  return (
    <span className="attachment-chip">
      <FileIcon size={17} strokeWidth={1.8} />
      <span className="attachment-chip-copy">
        <span>{attachment.name}</span>
        <small>{formatBytes(attachment.size)}</small>
      </span>
      <button
        type="button"
        aria-label={`Remove ${attachment.name}`}
        onClick={onRemove}
      >
        <CloseIcon size={15} strokeWidth={2} />
      </button>
    </span>
  );
}
