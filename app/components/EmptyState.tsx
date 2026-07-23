import { GlobeIcon, ImageIcon, RenameIcon } from "../icons";

type EmptyStateProps = {
  showStarterActions: boolean;
  onStarterSelect: (prompt: string) => void;
};

const STARTERS = [
  {
    label: "Create an image",
    prompt: "Create a detailed image-generation prompt for: ",
    icon: ImageIcon,
  },
  {
    label: "Write or edit",
    prompt: "Help me write or edit: ",
    icon: RenameIcon,
  },
  {
    label: "Look something up",
    prompt: "Look something up and explain it clearly: ",
    icon: GlobeIcon,
  },
] as const;

export function EmptyState({
  showStarterActions,
  onStarterSelect,
}: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div className="empty-state-inner">
        <h1>Where should we begin?</h1>
        {showStarterActions && (
          <div className="starter-actions" aria-label="Start a conversation">
            {STARTERS.map((starter) => {
              const StarterIcon = starter.icon;
              return (
                <button
                  key={starter.label}
                  type="button"
                  onClick={() => onStarterSelect(starter.prompt)}
                >
                  <StarterIcon size={18} strokeWidth={1.7} />
                  <span>{starter.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
