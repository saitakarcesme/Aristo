import { MenuIcon } from "../icons";
import { SidebarToggle } from "./SidebarToggle";

type HeaderProps = {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenMobile: () => void;
};

export function Header({
  sidebarCollapsed,
  onToggleSidebar,
  onOpenMobile,
}: HeaderProps) {
  return (
    <header className="app-header">
      <button
        type="button"
        className="mobile-menu-button"
        aria-label="Open sidebar"
        onClick={onOpenMobile}
      >
        <MenuIcon size={22} strokeWidth={1.8} />
      </button>
      {sidebarCollapsed && (
        <div className="collapsed-sidebar-toggle">
          <SidebarToggle collapsed onClick={onToggleSidebar} />
        </div>
      )}
      <span className="header-brand-mobile" aria-hidden="true">
        Aristo
      </span>
    </header>
  );
}
