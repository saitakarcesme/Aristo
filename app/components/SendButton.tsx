import { SendIcon, StopIcon, VoiceIcon } from "../icons";

type SendButtonProps = {
  canSend: boolean;
  generating: boolean;
  listening: boolean;
  onStop: () => void;
  onVoice: () => void;
};

export function SendButton({
  canSend,
  generating,
  listening,
  onStop,
  onVoice,
}: SendButtonProps) {
  if (generating) {
    return (
      <button
        type="button"
        className="composer-action-button is-enabled"
        aria-label="Stop generating"
        title="Stop generating"
        onClick={onStop}
      >
        <StopIcon size={14} fill="currentColor" strokeWidth={0} />
      </button>
    );
  }

  if (canSend) {
    return (
      <button
        type="submit"
        className="composer-action-button is-enabled"
        aria-label="Send prompt"
        title="Send prompt"
      >
        <SendIcon size={20} strokeWidth={2.2} />
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`composer-action-button is-voice${listening ? " is-listening" : ""}`}
      aria-label={listening ? "Stop voice input" : "Start voice input"}
      title={listening ? "Stop voice input" : "Start voice input"}
      onClick={onVoice}
    >
      <VoiceIcon size={20} strokeWidth={2} />
    </button>
  );
}
