import { RenameIcon, TrashIcon } from "../icons";

type ConversationMenuProps = {
  title: string;
  onRename: () => void;
  onDelete: () => void;
};

export function ConversationMenu({
  title,
  onRename,
  onDelete,
}: ConversationMenuProps) {
  return (
    <div className="conversation-menu" role="menu" aria-label={`${title} actions`}>
      <button type="button" role="menuitem" onClick={onRename}>
        <RenameIcon size={17} strokeWidth={1.8} />
        <span>Rename</span>
      </button>
      <button
        type="button"
        role="menuitem"
        className="danger-menu-item"
        onClick={onDelete}
      >
        <TrashIcon size={17} strokeWidth={1.8} />
        <span>Delete</span>
      </button>
    </div>
  );
}
