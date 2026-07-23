import { CpuIcon } from "../icons";

type ProfileRowProps = {
  collapsed?: boolean;
  connected: boolean;
};

export function ProfileRow({
  collapsed = false,
  connected,
}: ProfileRowProps) {
  return (
    <div className="profile-row" aria-label="Signed in locally">
      <span className="profile-avatar" aria-hidden="true">
        SA
      </span>
      {!collapsed && (
        <>
          <span className="profile-copy">
            <span className="profile-name">Sait Akarçeşme</span>
            <span className="profile-plan">
              {connected ? "Ollama connected" : "Ollama offline"}
            </span>
          </span>
          <CpuIcon
            className={connected ? "profile-device is-online" : "profile-device"}
            size={17}
            strokeWidth={1.8}
            aria-label={connected ? "Ollama connected" : "Ollama offline"}
          />
        </>
      )}
    </div>
  );
}
