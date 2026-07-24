import type { ReactNode } from "react";

type AppShellProps = {
  sidebar: ReactNode;
  header: ReactNode;
  children: ReactNode;
  sidebarCollapsed: boolean;
};

export function AppShell({
  sidebar,
  header,
  children,
  sidebarCollapsed,
}: AppShellProps) {
  return (
    <div
      className={`cheaplcl-shell${sidebarCollapsed ? " is-sidebar-collapsed" : ""}`}
    >
      {sidebar}
      <div className="app-column">
        {header}
        {children}
      </div>
    </div>
  );
}
