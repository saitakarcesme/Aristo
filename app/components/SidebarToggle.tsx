import {
  ChatGPTMarkIcon,
  PanelCloseIcon,
  PanelOpenIcon,
} from "../icons";
import { IconButton } from "./IconButton";

type SidebarToggleProps = {
  collapsed: boolean;
  onClick: () => void;
};

export function SidebarToggle({ collapsed, onClick }: SidebarToggleProps) {
  const label = collapsed ? "Open sidebar" : "Close sidebar";
  return (
    <IconButton label={label} onClick={onClick} compact>
      {collapsed ? (
        <span className="sidebar-open-icon-stack" aria-hidden="true">
          <ChatGPTMarkIcon
            className="sidebar-open-brand-icon"
            size={24}
          />
          <PanelOpenIcon
            className="sidebar-open-panel-icon"
            size={20}
          />
        </span>
      ) : (
        <PanelCloseIcon size={20} />
      )}
    </IconButton>
  );
}
