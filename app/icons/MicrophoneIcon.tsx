import { Mic } from "lucide-react";
import type { CheapGPTIconProps } from "./icon-types";

export function MicrophoneIcon(props: CheapGPTIconProps) {
  return <Mic aria-hidden="true" focusable="false" {...props} />;
}
