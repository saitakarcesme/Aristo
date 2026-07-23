import { Mic } from "lucide-react";
import type { AristoIconProps } from "./icon-types";

export function MicrophoneIcon(props: AristoIconProps) {
  return <Mic aria-hidden="true" focusable="false" {...props} />;
}
