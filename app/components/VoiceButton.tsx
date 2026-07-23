import { MicrophoneIcon } from "../icons";
import { IconButton } from "./IconButton";

type VoiceButtonProps = {
  supported: boolean;
  listening: boolean;
  onClick: () => void;
};

export function VoiceButton({
  supported,
  listening,
  onClick,
}: VoiceButtonProps) {
  const label = listening
    ? "Stop dictation"
    : supported
      ? "Start dictation"
      : "Voice input unavailable";
  return (
    <IconButton
      label={label}
      compact
      className={listening ? "is-listening" : ""}
      disabled={!supported}
      onClick={onClick}
    >
      <MicrophoneIcon size={20} strokeWidth={1.9} />
    </IconButton>
  );
}
