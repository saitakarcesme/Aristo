import { AudioLines } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function VoiceIcon(props: AristoIconProps) {
  return <AudioLines aria-hidden="true" focusable="false" {...props} />;
}
