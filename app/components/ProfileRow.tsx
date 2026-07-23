import { SidebarDownloadAppsIcon } from "../icons";

type ProfileRowProps = {
  collapsed?: boolean;
  connected: boolean;
  active?: boolean;
  onOpenProfile?: () => void;
};

export function ProfileRow({
  collapsed = false,
  connected,
  active = false,
  onOpenProfile,
}: ProfileRowProps) {
  return (
    <div className="profile-footer">
      <button
        type="button"
        className={`profile-row${active ? " is-active" : ""}`}
        aria-label={`Open profile, ${connected ? "Ollama connected" : "Ollama offline"}`}
        aria-current={active ? "page" : undefined}
        title={collapsed ? "Sait Akarçeşme" : undefined}
        onClick={onOpenProfile}
      >
        <span className="profile-avatar" aria-hidden="true">
          SA
        </span>
        {!collapsed && (
          <>
            <span className="profile-copy">
              <span className="profile-name">Sait Akarçeşme</span>
              <span className="profile-plan">Pro</span>
            </span>
            <SidebarDownloadAppsIcon className="profile-device" size={20} />
          </>
        )}
      </button>
    </div>
  );
}
