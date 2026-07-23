import { PanelCloseIcon, PanelOpenIcon } from "../icons";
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
        <PanelOpenIcon size={20} strokeWidth={1.8} />
      ) : (
        <PanelCloseIcon size={20} strokeWidth={1.8} />
      )}
    </IconButton>
  );
}
