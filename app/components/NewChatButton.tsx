import { ComposeIcon } from "../icons";

type NewChatButtonProps = {
  collapsed?: boolean;
  active: boolean;
  onClick: () => void;
};

export function NewChatButton({
  collapsed = false,
  active,
  onClick,
}: NewChatButtonProps) {
  return (
    <button
      type="button"
      className={`new-chat-button${active ? " is-active" : ""}`}
      onClick={onClick}
      aria-label="New chat"
      title={collapsed ? "New chat" : undefined}
    >
      <ComposeIcon size={20} />
      {!collapsed && <span>New chat</span>}
    </button>
  );
}
