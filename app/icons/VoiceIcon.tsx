import { AudioLines } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function VoiceIcon(props: CheapGPTIconProps) {
  return <AudioLines aria-hidden="true" focusable="false" {...props} />;
}
